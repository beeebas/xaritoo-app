import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DB, Database } from '../db/db.module';
import { settings } from '../db/schema';

/**
 * Platform settings the super admin edits in the admin panel.
 * Values saved here override environment variables, so keys can change without a redeploy.
 */
export type SettingsShape = {
  business: { name: string; logoUrl: string; supportPhone: string; supportEmail: string; address: string; primaryColor: string };
  payments: {
    cod: { enabled: boolean };
    wallet: { enabled: boolean };
    esewa: { enabled: boolean; live: boolean; productCode: string; secret: string };
    khalti: { enabled: boolean; live: boolean; secretKey: string };
  };
  sms: { provider: 'sparrow' | 'log'; token: string; from: string };
  app: { otpDevEcho: boolean; storeAcceptTimeoutMin: number; referralBonus: number };
};
export type SettingsGroup = keyof SettingsShape;
export const GROUPS: SettingsGroup[] = ['business', 'payments', 'sms', 'app'];

/** Fields that are secrets: masked when read, kept when the admin saves the masked value back. */
const SECRET_PATHS = ['payments.esewa.secret', 'payments.khalti.secretKey', 'sms.token'];
const MASK = '••••••';

function defaults(): SettingsShape {
  const env = process.env;
  return {
    business: {
      name: env.BUSINESS_NAME ?? 'Xaritoo', logoUrl: '', supportPhone: '', supportEmail: '', address: 'Kathmandu, Nepal',
      primaryColor: '#FA812F',
    },
    payments: {
      cod: { enabled: true },
      wallet: { enabled: true },
      esewa: {
        enabled: true, live: (env.ESEWA_FORM_URL ?? '').includes('://epay.'),
        productCode: env.ESEWA_PRODUCT_CODE ?? 'EPAYTEST', secret: env.ESEWA_SECRET ?? '8gBm/:&EnhH.1/q',
      },
      khalti: {
        enabled: !!env.KHALTI_SECRET_KEY, live: (env.KHALTI_BASE_URL ?? '').startsWith('https://khalti.com'),
        secretKey: env.KHALTI_SECRET_KEY ?? '',
      },
    },
    sms: { provider: env.SPARROW_SMS_TOKEN ? 'sparrow' : 'log', token: env.SPARROW_SMS_TOKEN ?? '', from: env.SPARROW_SMS_FROM ?? 'InfoSMS' },
    app: {
      otpDevEcho: env.OTP_DEV_ECHO === 'true', storeAcceptTimeoutMin: Number(env.STORE_ACCEPT_TIMEOUT_MIN ?? 8),
      referralBonus: 0,
    },
  };
}

function deepMerge<T>(base: T, over: unknown): T {
  if (!over || typeof over !== 'object' || Array.isArray(over)) return (over as T) ?? base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    const b = (base as Record<string, unknown>)?.[k];
    out[k] = b && typeof b === 'object' && !Array.isArray(b) ? deepMerge(b, v) : v;
  }
  return out as T;
}

const getPath = (o: Record<string, any>, path: string[]) => path.reduce((a, k) => a?.[k], o);
const setPath = (o: Record<string, any>, path: string[], v: unknown) => {
  let cur = o;
  for (const k of path.slice(0, -1)) cur = cur[k] ??= {};
  cur[path[path.length - 1]] = v;
};

@Injectable()
export class SettingsService {
  private cache?: { at: number; value: SettingsShape };

  constructor(@Inject(DB) private readonly db: Database) {}

  async all(): Promise<SettingsShape> {
    if (this.cache && Date.now() - this.cache.at < 15_000) return this.cache.value;
    const rows = await this.db.select().from(settings);
    let value = defaults();
    for (const r of rows) {
      if (GROUPS.includes(r.key as SettingsGroup)) {
        value = { ...value, [r.key]: deepMerge(value[r.key as SettingsGroup], r.value) };
      }
    }
    this.cache = { at: Date.now(), value };
    return value;
  }

  async get<K extends SettingsGroup>(group: K): Promise<SettingsShape[K]> {
    return (await this.all())[group];
  }

  /** For the admin panel: secrets are masked. */
  async masked() {
    const copy = JSON.parse(JSON.stringify(await this.all()));
    for (const p of SECRET_PATHS) {
      const path = p.split('.');
      const v = getPath(copy, path);
      if (v) setPath(copy, path, `${MASK}${String(v).slice(-4)}`);
    }
    return copy as SettingsShape;
  }

  async save<K extends SettingsGroup>(group: K, value: Partial<SettingsShape[K]>) {
    const current = await this.get(group);
    const next = deepMerge(current, value) as Record<string, any>;
    for (const p of SECRET_PATHS) {
      const [g, ...rest] = p.split('.');
      if (g !== group) continue;
      const v: unknown = getPath(next, rest);
      if (typeof v === 'string' && (v as string).startsWith(MASK)) setPath(next, rest, getPath(current as Record<string, any>, rest));
    }
    await this.db
      .insert(settings)
      .values({ key: group, value: next })
      .onConflictDoUpdate({ target: settings.key, set: { value: next } });
    this.cache = undefined;
    return (await this.masked())[group];
  }

  /** What the website and apps may see without logging in. */
  async publicView() {
    const s = await this.all();
    return {
      business: s.business,
      paymentMethods: (['cod', 'wallet', 'esewa', 'khalti'] as const).filter((m) => s.payments[m].enabled),
    };
  }

  async esewa() {
    const e = (await this.all()).payments.esewa;
    const host = e.live ? 'https://epay.esewa.com.np' : 'https://rc-epay.esewa.com.np';
    const statusHost = e.live ? 'https://epay.esewa.com.np' : 'https://rc.esewa.com.np';
    return {
      productCode: e.productCode,
      secret: e.secret,
      formUrl: process.env.ESEWA_FORM_URL && !e.live ? process.env.ESEWA_FORM_URL : `${host}/api/epay/main/v2/form`,
      statusUrl: `${statusHost}/api/epay/transaction/status/`,
    };
  }

  async khalti() {
    const k = (await this.all()).payments.khalti;
    return { secret: k.secretKey, baseUrl: k.live ? 'https://khalti.com/api/v2' : 'https://dev.khalti.com/api/v2' };
  }
}
