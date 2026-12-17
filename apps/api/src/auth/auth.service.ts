import { BadRequestException, HttpException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes, createHash } from 'crypto';
import { and, count, desc, eq, gt, isNull } from 'drizzle-orm';
import { DB, Database } from '../db/db.module';
import { otps, refreshTokens, users } from '../db/schema';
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
  async issueTokens(userId: number, role: string, phone: string) {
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
