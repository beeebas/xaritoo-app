import { BadRequestException, ConflictException, HttpException, Inject, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes, createHash } from 'crypto';
import { and, count, desc, eq, gt, isNull } from 'drizzle-orm';
import { DB, Database } from '../db/db.module';
import { otps, refreshTokens, userPasswords, users } from '../db/schema';
import { randomDigits } from '../common/money';
import { SmsService } from './sms.service';
import { SettingsService } from '../settings/settings.service';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const REFRESH_TTL_MS = 30 * 24 * 3600 * 1000;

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
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly jwt: JwtService,
    private readonly sms: SmsService,
    private readonly settings: SettingsService,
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

  /** Google client ID for the web button, or null when Google sign-in is not set up. */
  config() {
    return { googleClientId: process.env.GOOGLE_CLIENT_ID || null };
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
