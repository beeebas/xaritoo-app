/**
 * Base data: Nepal, the Phase 1 modules, launch city zones, parcel prices and the first admin.
 * Safe to run more than once.
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import { and, eq } from 'drizzle-orm';
import { Pool } from 'pg';
import * as schema from './schema';
import { countries, modules, parcelCategories, users, zoneModules, zones } from './schema';

const rect = (south: number, west: number, north: number, east: number): [number, number][] => [
  [west, south], [east, south], [east, north], [west, north],
];

/** Rough city boxes to start with. Redraw exact shapes in the admin panel. */
export const LAUNCH_ZONES = [
  { name: 'Kathmandu Valley', city: 'Kathmandu', polygon: rect(27.62, 85.24, 27.78, 85.47) },
  { name: 'Biratnagar', city: 'Biratnagar', polygon: rect(26.42, 87.22, 26.53, 87.33) },
  { name: 'Itahari', city: 'Itahari', polygon: rect(26.63, 87.24, 26.7, 87.32) },
  { name: 'Dharan', city: 'Dharan', polygon: rect(26.78, 87.25, 26.84, 87.31) },
  { name: 'Damak', city: 'Damak', polygon: rect(26.64, 87.67, 26.69, 87.73) },
  { name: 'Birtamod', city: 'Birtamod', polygon: rect(26.62, 87.96, 26.67, 88.01) },
  { name: 'Biratchowk', city: 'Biratchowk', polygon: rect(26.64, 87.34, 26.7, 87.42) },
  { name: 'Butwal', city: 'Butwal', polygon: rect(27.66, 83.42, 27.73, 83.5) },
  { name: 'Bhairahawa', city: 'Siddharthanagar', polygon: rect(27.48, 83.42, 27.53, 83.48) },
];

const MODULES = [
  { slug: 'food', name: 'Food', kind: 'goods', defaultCommissionBp: 1800, sortOrder: 1, active: true, icon: 'bowl', color: '#FFE8D6', tagline: 'Momo, khaja and meals from restaurants near you' },
  { slug: 'grocery', name: 'Grocery and Mart', kind: 'goods', defaultCommissionBp: 1000, sortOrder: 2, active: true, icon: 'basket', color: '#DDF3E4', tagline: 'Rice, dal, vegetables and daily needs' },
  { slug: 'ecommerce', name: 'Shop', kind: 'goods', defaultCommissionBp: 1200, sortOrder: 3, active: true, icon: 'bag', color: '#E3ECFB', tagline: 'Shoes, clothes, gadgets and gifts' },
  { slug: 'parcel', name: 'Parcel', kind: 'parcel', defaultCommissionBp: 0, sortOrder: 4, active: true, icon: 'box', color: '#F3E5F7', tagline: 'Send anything across town' },
  { slug: 'pharmacy', name: 'Pharmacy', kind: 'goods', defaultCommissionBp: 1000, sortOrder: 5, active: true, icon: 'pill', color: '#E0F2F1', tagline: 'Medicines and health products from licensed pharmacies', comingSoon: true },
  { slug: 'services', name: 'Services', kind: 'booking', defaultCommissionBp: 1500, sortOrder: 6, active: true, icon: 'tool', color: '#FFF4CC', tagline: 'Plumbers, electricians, cleaners and tutors', comingSoon: true },
  { slug: 'wholesale', name: 'Wholesale', kind: 'goods', defaultCommissionBp: 800, sortOrder: 7, active: true, icon: 'building', color: '#ECEFF3', tagline: 'Buy in bulk for your shop or salon', comingSoon: true },
  { slug: 'stays', name: 'Hotels', kind: 'booking', defaultCommissionBp: 1000, sortOrder: 8, active: true, icon: 'building', color: '#E4ECF7', tagline: 'Rooms and event halls from local hotels' },
];

/** Every module is switched on per city; the module's own Live switch in admin decides whether customers see it. */
const PHASE1_ZONE_MODULES = ['food', 'grocery', 'ecommerce', 'parcel', 'pharmacy', 'services', 'wholesale', 'stays'];

const PARCEL_CATEGORIES = [
  { name: 'Documents', baseFee: 6000, perKmFee: 1200, maxWeightKg: 2 },
  { name: 'Small box', baseFee: 8000, perKmFee: 1500, maxWeightKg: 10 },
  { name: 'Fragile', baseFee: 12000, perKmFee: 2000, maxWeightKg: 10 },
];

export async function seed(url = process.env.DATABASE_URL) {
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool, { schema });
  try {
    await db.insert(countries).values({
      code: 'NP', name: 'Nepal', currency: 'NPR', phonePrefix: '+977', vatRateBp: 1300, timezone: 'Asia/Kathmandu',
    }).onConflictDoNothing();
    const [np] = await db.select().from(countries).where(eq(countries.code, 'NP'));

    for (const m of MODULES) await db.insert(modules).values(m).onConflictDoNothing();
    const allModules = await db.select().from(modules);

    for (const z of LAUNCH_ZONES) {
      let [zone] = await db.select().from(zones).where(and(eq(zones.name, z.name), eq(zones.countryId, np.id)));
      if (!zone) {
        [zone] = await db.insert(zones).values({
          countryId: np.id, ...z,
          deliveryBaseFee: 6000, deliveryBaseKm: 3, deliveryPerKmFee: 1500, maxDeliveryKm: 10,
          riderShareBp: 8000, codLimit: 1_000_000,
        }).returning();
        for (const c of PARCEL_CATEGORIES) await db.insert(parcelCategories).values({ ...c, zoneId: zone.id });
      }
      for (const m of allModules.filter((x) => PHASE1_ZONE_MODULES.includes(x.slug))) {
        await db.insert(zoneModules).values({ zoneId: zone.id, moduleId: m.id }).onConflictDoNothing();
      }
    }

    const adminPhone = process.env.ADMIN_PHONE;
    if (adminPhone) {
      await db.insert(users).values({ phone: adminPhone, name: 'Admin', role: 'admin' })
        .onConflictDoUpdate({ target: users.phone, set: { role: 'admin' } });
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  seed().then(() => console.log('Seed done')).catch((e) => { console.error(e); process.exit(1); });
}
