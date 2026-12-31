import { BadRequestException, ConflictException, HttpException, Inject, Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes, createHash } from 'crypto';
import { and, count, desc, eq, gt, isNull, notInArray } from 'drizzle-orm';
import { DB, Database } from '../db/db.module';
import { addresses, favorites, orders, otps, passwordResets, refreshTokens, riders, stores, userPasswords, users } from '../db/schema';
import { randomDigits } from '../common/money';
import { SmsService } from './sms.service';
import { SettingsService } from '../settings/settings.service';
import { MailerService } from '../outreach/mailer.service';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const REFRESH_TTL_MS = 30 * 24 * 3600 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

/** Normalises Nepal numbers to +977XXXXXXXXXX; keeps other +country numbers as given. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  if (/^\+\d{8,15}$/.test(digits)) return digits;
  if (/^9[78]\d{8}$/.test(digits)) return `+977${digits}`;
  if (/^977\d{10}$/.test(digits)) return `+${digits}`;
  throw new BadRequestException('Invalid phone number');
}

export const normalizeEmail = (raw: string) => raw.trim().toLowerCase();

/** Used when no account matches, so a wrong email takes as long as a wrong password. */
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly jwt: JwtService,
    private readonly sms: SmsService,
    private readonly settings: SettingsService,
    private readonly mailer: MailerService,
  ) {}

  async requestOtp(rawPhone: string) {
    const phone = normalizePhone(rawPhone);
    const [{ recent }] = await this.db
      .select({ recent: count() })
      .from(otps)
      .where(and(eq(otps.phone, phone), gt(otps.createdAt, new Date(Date.now() - 15 * 60_000))));
    if (recent >= 5) throw new HttpException('Too many codes requested, try again in 15 minutes', 429);
    const code = process.env.OTP_FIXED_CODE || randomDigits(6);
    await this.db.insert(otps).values({
      phone,
      codeHash: await bcrypt.hash(code, 8),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });
    await this.sms.send(phone, `Your login code is ${code}. It expires in 5 minutes.`);
    const echo = (await this.settings.get('app')).otpDevEcho;
    return { phone, expiresInSeconds: OTP_TTL_MS / 1000, ...(echo ? { devCode: code } : {}) };
  }

  async verifyOtp(rawPhone: string, code: string, name?: string) {
    const phone = normalizePhone(rawPhone);
    const [otp] = await this.db
      .select()
      .from(otps)
      .where(and(eq(otps.phone, phone), isNull(otps.usedAt), gt(otps.expiresAt, new Date())))
      .orderBy(desc(otps.id))
      .limit(1);
    if (!otp) throw new UnauthorizedException('Code expired, request a new one');
    if (otp.attempts >= OTP_MAX_ATTEMPTS) throw new UnauthorizedException('Too many attempts');
    if (!(await bcrypt.compare(code, otp.codeHash))) {
      await this.db.update(otps).set({ attempts: otp.attempts + 1 }).where(eq(otps.id, otp.id));
      throw new UnauthorizedException('Wrong code');
    }
    await this.db.update(otps).set({ usedAt: new Date() }).where(eq(otps.id, otp.id));

    let [user] = await this.db.select().from(users).where(eq(users.phone, phone));
    const isNew = !user;
    if (!user) {
      [user] = await this.db.insert(users).values({ phone, name: name ?? null }).returning();
    }
    if (user.blocked) throw new UnauthorizedException('Account blocked, contact support');
    return { ...(await this.issueTokens(user.id, user.role, user.phone)), isNew, user };
  }

  /** Which ways of signing in work right now, so the website only offers those. */
  async config() {
    return {
      googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      phone: (await this.settings.smsReady()) || (await this.settings.get('app')).otpDevEcho,
      passwordReset: this.mailer.ready,
    };
  }

  /**
   * Emails a one-time link for a new password. The answer is the same whether or not the account
   * exists. A phone account that only typed this email is skipped: the link would hand the phone
   * owner's account to whoever owns the inbox, and that person can log in with a mobile code.
   */
  async forgotPassword(rawEmail: string) {
    if (!this.mailer.ready) throw new ServiceUnavailableException('Password reset by email is not set up yet. Contact support.');
    const email = normalizeEmail(rawEmail);
    const [user] = await this.db.select().from(users).where(eq(users.email, email));
    if (user && !user.blocked && (user.emailVerified || !user.phone)) {
      const [{ recent }] = await this.db.select({ recent: count() }).from(passwordResets)
        .where(and(eq(passwordResets.userId, user.id), gt(passwordResets.createdAt, new Date(Date.now() - 60 * 60_000))));
      if (recent < 3) {
        const token = randomBytes(32).toString('hex');
        await this.db.insert(passwordResets).values({ userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) });
        const base = (process.env.PUBLIC_WEB_URL ?? 'http://localhost:3000').replace(/\/$/, '');
        const text = `Namaste${user.name ? ` ${user.name}` : ''},\n\nUse this link to set a new Xaritoo password. It works once, for one hour.\n\n${base}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email. Your password stays the same.\n\nXaritoo`;
        // Not awaited, so the reply takes the same time for known and unknown emails.
        void this.mailer.send(email, 'Set a new Xaritoo password', text).catch((e) => this.log.error(`Reset email failed: ${(e as Error).message}`));
      }
    }
    return { ok: true };
  }

  /** Sets a new password from an emailed link and signs out every other device. */
  async resetPassword(token: string, password: string) {
    const hash = await bcrypt.hash(password, 10);
    const user = await this.db.transaction(async (tx) => {
      const [row] = await tx.update(passwordResets).set({ usedAt: new Date() })
        .where(and(eq(passwordResets.tokenHash, sha256(token)), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date())))
        .returning();
      if (!row) throw new BadRequestException('This link has expired or was already used. Ask for a new one.');
      const [u] = await tx.select().from(users).where(eq(users.id, row.userId));
      if (!u || u.blocked) throw new UnauthorizedException('Account blocked, contact support');
      await tx.insert(userPasswords).values({ userId: u.id, hash })
        .onConflictDoUpdate({ target: userPasswords.userId, set: { hash, updatedAt: new Date() } });
      await tx.update(passwordResets).set({ usedAt: new Date() }).where(and(eq(passwordResets.userId, u.id), isNull(passwordResets.usedAt)));
      await tx.update(refreshTokens).set({ revokedAt: new Date() }).where(and(eq(refreshTokens.userId, u.id), isNull(refreshTokens.revokedAt)));
      return u;
    });
    return { ...(await this.issueTokens(user.id, user.role, user.phone)), isNew: false, user };
  }

  /**
   * Closes a customer account: personal details are erased and it can never log in again.
   * Past orders stay, without a name on the account, because the accounts need them.
   */
  async deleteAccount(userId: number) {
    await this.db.transaction(async (tx) => {
      const [u] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
      if (!u || u.blocked) throw new UnauthorizedException('Login again');
      if (u.role === 'admin') throw new BadRequestException('Admin accounts cannot be deleted here');
      const [store] = await tx.select({ id: stores.id }).from(stores).where(eq(stores.ownerId, userId)).limit(1);
      const [rider] = await tx.select({ id: riders.id }).from(riders).where(eq(riders.userId, userId)).limit(1);
      if (store || rider) throw new BadRequestException('Your account has a store or rider profile. Contact support to settle payouts and close it.');
      const [open] = await tx.select({ id: orders.id }).from(orders)
        .where(and(eq(orders.customerId, userId), notInArray(orders.status, ['delivered', 'cancelled', 'rejected']))).limit(1);
      if (open) throw new BadRequestException('You have an order in progress. Delete your account once it is finished or cancelled.');
      if (u.walletBalance !== 0) throw new BadRequestException('Your wallet still has money in it. Spend it or contact support to withdraw it first.');
      await tx.delete(addresses).where(eq(addresses.userId, userId));
      await tx.delete(favorites).where(eq(favorites.userId, userId));
      await tx.delete(userPasswords).where(eq(userPasswords.userId, userId));
      await tx.delete(passwordResets).where(eq(passwordResets.userId, userId));
      await tx.delete(refreshTokens).where(eq(refreshTokens.userId, userId));
      if (u.phone) await tx.delete(otps).where(eq(otps.phone, u.phone));
      await tx.update(users).set({ name: 'Deleted account', email: null, emailVerified: false, phone: null, googleSub: null, blocked: true }).where(eq(users.id, userId));
    });
    return { ok: true };
  }

  async register(name: string, rawEmail: string, password: string) {
    const email = normalizeEmail(rawEmail);
    const [taken] = await this.db.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (taken) throw new ConflictException('An account with this email already exists. Log in instead.');
    const hash = await bcrypt.hash(password, 10);
    const user = await this.db.transaction(async (tx) => {
      const [u] = await tx.insert(users).values({ name: name.trim(), email }).returning();
      await tx.insert(userPasswords).values({ userId: u.id, hash });
      return u;
    }).catch((e: { code?: string }) => {
      if (e?.code === '23505') throw new ConflictException('An account with this email already exists. Log in instead.');
      throw e;
    });
    return { ...(await this.issueTokens(user.id, user.role, user.phone)), isNew: true, user };
  }

  async loginEmail(rawEmail: string, password: string) {
    const email = normalizeEmail(rawEmail);
    const [row] = await this.db
      .select({ user: users, hash: userPasswords.hash })
      .from(users)
      .leftJoin(userPasswords, eq(userPasswords.userId, users.id))
      .where(eq(users.email, email));
    const ok = await bcrypt.compare(password, row?.hash ?? DUMMY_HASH);
    if (!row || !row.hash || !ok) {
      if (row && !row.hash && row.user.googleSub) throw new UnauthorizedException('This account uses Google. Tap Continue with Google.');
      throw new UnauthorizedException('Wrong email or password');
    }
    if (row.user.blocked) throw new UnauthorizedException('Account blocked, contact support');
    return { ...(await this.issueTokens(row.user.id, row.user.role, row.user.phone)), isNew: false, user: row.user };
  }

  /**
   * Signs in with a Google ID token from the web button.
   * Links to an existing account only where that cannot hand someone else's account over:
   * same Google ID, or the same email already proved. An email-only account that never proved
   * its email is taken over by the Google owner (its password and sessions are cancelled).
   * A phone account that merely typed this email keeps its phone login and loses the email.
   */
  async google(credential: string) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) throw new ServiceUnavailableException('Google sign-in is not set up yet');
    let p: { sub: string; email?: string; email_verified?: boolean; name?: string } | undefined;
    try {
      const ticket = await new OAuth2Client(clientId).verifyIdToken({ idToken: credential, audience: clientId });
      p = ticket.getPayload() as typeof p;
    } catch {
      throw new UnauthorizedException('Google sign-in failed, try again');
    }
    if (!p?.sub || !p.email || !p.email_verified) throw new UnauthorizedException('Your Google account has no verified email');
    const email = normalizeEmail(p.email);
    const sub = p.sub;
    const gName = p.name?.slice(0, 80) ?? null;

    const user = await this.db.transaction(async (tx) => {
      const [bySub] = await tx.select().from(users).where(eq(users.googleSub, sub));
      if (bySub) return bySub;
      const [byEmail] = await tx.select().from(users).where(eq(users.email, email));
      if (byEmail && (byEmail.emailVerified || !byEmail.phone)) {
        if (!byEmail.emailVerified) {
          await tx.delete(userPasswords).where(eq(userPasswords.userId, byEmail.id));
          await tx.update(refreshTokens).set({ revokedAt: new Date() }).where(and(eq(refreshTokens.userId, byEmail.id), isNull(refreshTokens.revokedAt)));
        }
        const [u] = await tx.update(users)
          .set({ googleSub: sub, emailVerified: true, name: byEmail.name ?? gName })
          .where(eq(users.id, byEmail.id)).returning();
        return u;
      }
      if (byEmail) await tx.update(users).set({ email: null }).where(eq(users.id, byEmail.id));
      const [u] = await tx.insert(users).values({ name: gName, email, emailVerified: true, googleSub: sub }).returning();
      return u;
    });
    if (user.blocked) throw new UnauthorizedException('Account blocked, contact support');
    const isNew = Date.now() - new Date(user.createdAt).getTime() < 10_000;
    return { ...(await this.issueTokens(user.id, user.role, user.phone)), isNew, user };
  }

  /** Adds or changes the password on the signed-in account. Needs the current one if there is one. */
  async setPassword(userId: number, password: string, current?: string) {
    const [u] = await this.db.select({ email: users.email }).from(users).where(eq(users.id, userId));
    if (!u?.email) throw new BadRequestException('Add your email first, then set a password');
    const [row] = await this.db.select().from(userPasswords).where(eq(userPasswords.userId, userId));
    if (row && !(current && (await bcrypt.compare(current, row.hash)))) throw new UnauthorizedException('Current password is wrong');
    const hash = await bcrypt.hash(password, 10);
    await this.db.insert(userPasswords).values({ userId, hash })
      .onConflictDoUpdate({ target: userPasswords.userId, set: { hash, updatedAt: new Date() } });
    return { ok: true };
  }

  async hasPassword(userId: number) {
    const [row] = await this.db.select({ id: userPasswords.userId }).from(userPasswords).where(eq(userPasswords.userId, userId));
    return !!row;
  }

  async refresh(refreshToken: string) {
    const [row] = await this.db
      .select()
      .from(refreshTokens)
      .where(and(eq(refreshTokens.tokenHash, sha256(refreshToken)), isNull(refreshTokens.revokedAt)));
    if (!row || row.expiresAt < new Date()) throw new UnauthorizedException('Login again');
    await this.db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.id, row.id));
    const [user] = await this.db.select().from(users).where(eq(users.id, row.userId));
    if (!user || user.blocked) throw new UnauthorizedException('Login again');
    return this.issueTokens(user.id, user.role, user.phone);
  }

  async logout(refreshToken: string) {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.tokenHash, sha256(refreshToken)));
    return { ok: true };
  }

  /** Re-issues tokens after a role change (for example vendor approval). */
  async issueTokens(userId: number, role: string, phone: string | null) {
    const accessToken = this.jwt.sign({ sub: userId, role, phone });
    const refreshToken = randomBytes(32).toString('hex');
    await this.db.insert(refreshTokens).values({
      userId,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    });
    return { accessToken, refreshToken, role };
  }
}
