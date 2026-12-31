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
  home: HomeLayout;
};

export const SECTION_KINDS = ['hero', 'modules', 'flash', 'offers', 'stores', 'products', 'strip', 'tiles', 'trust', 'categories', 'ranked'] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];
/** endsAt: Flash Sale end time; without one the sale runs to midnight Nepal time every day. */
export type HomeSection = { id: string; kind: SectionKind; title: string; subtitle?: string; module?: string; limit?: number; endsAt?: string; active: boolean };
export type HomeLayout = {
  announcement: { active: boolean; text: string; linkUrl: string };
  sections: HomeSection[];
  /** Set when an admin saves the layout; layouts saved before version 2 get the newer sections added. */
  version?: number;
};
export const HOME_LAYOUT_VERSION = 2;

/** The home page as it ships. Owners reorder, rename, hide or add sections in admin. */
export const DEFAULT_HOME: HomeLayout = {
  announcement: { active: true, text: 'Now delivering in 10 cities across Bagmati, Koshi and Lumbini. Pay with eSewa, Khalti or cash on delivery.', linkUrl: '' },
  sections: [
    { id: 'hero', kind: 'hero', title: 'Featured', active: true },
    { id: 'trust', kind: 'trust', title: 'Why Xaritoo', active: true },
    { id: 'modules', kind: 'modules', title: 'Shop by service', active: true },
    { id: 'flash', kind: 'flash', title: 'Flash Sale', active: true, limit: 12 },
    { id: 'categories', kind: 'categories', title: 'Shop by category', subtitle: 'Everything nearby, sorted for you', active: true, limit: 16 },
    { id: 'offers', kind: 'offers', title: "Today's offers", subtitle: 'Prices cut by stores in your city', active: true, limit: 6 },
    { id: 'ranked', kind: 'ranked', title: 'Loved nearby', active: true },
    { id: 'stores', kind: 'stores', title: 'Popular stores', active: true, limit: 8 },
    { id: 'strip', kind: 'strip', title: 'Promotions', active: true },
    { id: 'products', kind: 'products', title: 'Just for you', active: true, limit: 18 },
    { id: 'tiles', kind: 'tiles', title: 'Parcel and selling', active: true },
  ],
};
export type SettingsGroup = keyof SettingsShape;

/**
 * Sections added after a site may have saved its own layout. If a saved layout has never had
 * one, it is slotted in after the section it follows by default. Admins hide them with the
 * on/off switch, which keeps them in the list so they are not added again.
 */
const ADDED_LATER = ['trust', 'categories', 'ranked'];
function withNewSections(saved: HomeLayout['sections']) {
  const out = [...saved];
  for (const id of ADDED_LATER) {
    if (out.some((s) => s.id === id || s.kind === id)) continue;
    const at = DEFAULT_HOME.sections.findIndex((s) => s.id === id);
    const def = DEFAULT_HOME.sections[at];
    const prev = DEFAULT_HOME.sections.slice(0, at).reverse().find((p) => out.some((s) => s.id === p.id));
    const pos = prev ? out.findIndex((s) => s.id === prev.id) + 1 : 0;
    out.splice(pos, 0, { ...def });
  }
  return out;
}
export const GROUPS: SettingsGroup[] = ['business', 'payments', 'sms', 'app', 'home'];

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
    home: JSON.parse(JSON.stringify(DEFAULT_HOME)),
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
    if ((value.home.version ?? 0) < HOME_LAYOUT_VERSION) value.home = { ...value.home, sections: withNewSections(value.home.sections) };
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

  /** Saves a whole group as given (no merge), for structured content such as the home layout. */
  async replace<K extends SettingsGroup>(group: K, value: SettingsShape[K]) {
    await this.db.insert(settings).values({ key: group, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
    this.cache = undefined;
  }

  async smsReady() {
    const s = await this.get('sms');
    return s.provider === 'sparrow' && !!s.token;
  }

  /**
   * True when customers may pay with this gateway. On the live server a gateway in test mode is
   * treated as off, because test wallets would let anyone take real goods for free.
   */
  async gatewayOn(g: 'esewa' | 'khalti') {
    const p = (await this.all()).payments;
    const cfg = p[g];
    if (!cfg.enabled) return false;
    if (g === 'khalti' && !p.khalti.secretKey) return false;
    return cfg.live || process.env.NODE_ENV !== 'production' || process.env.ALLOW_TEST_PAYMENTS === 'true';
  }

  /** What the website and apps may see without logging in. */
  async publicView() {
    const s = await this.all();
    const paymentMethods: string[] = (['cod', 'wallet'] as const).filter((m) => s.payments[m].enabled);
    for (const g of ['esewa', 'khalti'] as const) if (await this.gatewayOn(g)) paymentMethods.push(g);
    return { business: s.business, paymentMethods };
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
