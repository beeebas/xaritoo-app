import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, inArray } from 'drizzle-orm';
import { pointInPolygon } from '../common/geo';
import { DB, Database } from '../db/db.module';
import { categories, items, modules, orders, settings, stores, users, zones } from '../db/schema';
import { CATALOG_VERSION, DEMO_STORES } from './catalog';

const DEMO_OWNER_PHONE = '+977-SAMPLE';
const REMOVED_KEY = 'sample_catalog.removed';
const VERSION_KEY = 'sample_catalog.version';
const rs = (rupees: number) => Math.round(rupees * 100);

/** Loads and removes the sample catalog. Sample stores carry is_demo = true and refuse orders. */
@Injectable()
export class DemoService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async status() {
    const [s] = await this.db.select({ n: count() }).from(stores).where(eq(stores.isDemo, true));
    const demoIds = (await this.db.select({ id: stores.id }).from(stores).where(eq(stores.isDemo, true))).map((r) => r.id);
    const [i] = demoIds.length
      ? await this.db.select({ n: count() }).from(items).where(inArray(items.storeId, demoIds))
      : [{ n: 0 }];
    return { stores: Number(s.n), items: Number(i.n) };
  }

  /** Loads the catalog at startup when SAMPLE_CATALOG=on, unless an admin has removed it before. */
  async loadOnStartIfWanted() {
    if (process.env.SAMPLE_CATALOG !== 'on') return null;
    const [flag] = await this.db.select().from(settings).where(eq(settings.key, REMOVED_KEY));
    if (flag?.value === true) return null;
    const [ver] = await this.db.select().from(settings).where(eq(settings.key, VERSION_KEY));
    if ((await this.status()).stores > 0 && ver?.value !== CATALOG_VERSION) await this.purge();
    return this.load();
  }

  async load() {
    await this.db.delete(settings).where(eq(settings.key, REMOVED_KEY));
    const [live] = await this.db.select({ n: count() }).from(stores).where(and(eq(stores.isDemo, true), eq(stores.status, 'approved')));
    if (Number(live.n) > 0) return { ...(await this.status()), created: false };
    return this.db.transaction(async (tx) => {
      let [owner] = await tx.select().from(users).where(eq(users.phone, DEMO_OWNER_PHONE));
      if (!owner) {
        [owner] = await tx.insert(users).values({ phone: DEMO_OWNER_PHONE, name: 'Sample catalog', role: 'vendor', blocked: true }).returning();
      }
      const mods = await tx.select().from(modules);
      const modId = new Map(mods.map((m) => [m.slug, m.id]));
      const bookingMods = new Set(mods.filter((m) => m.kind === 'booking').map((m) => m.id));
      const allZones = await tx.select().from(zones).where(eq(zones.active, true));

      for (const zone of allZones) {
        const poly = zone.polygon;
        const cLng = poly.reduce((s, p) => s + p[0], 0) / poly.length;
        const cLat = poly.reduce((s, p) => s + p[1], 0) / poly.length;
        const isCapital = /kathmandu/i.test(zone.name);
        const list = DEMO_STORES.filter((d) => isCapital || d.everywhere);

        for (const [n, d] of list.entries()) {
          const moduleId = modId.get(d.module);
          if (!moduleId) continue;
          // place stores on a small spiral around the zone centre, falling back to the centre if outside the polygon
          const angle = n * 2.399;
          const r = 0.004 + 0.0015 * n;
          let lat = cLat + r * Math.sin(angle);
          let lng = cLng + r * Math.cos(angle);
          if (!pointInPolygon(lat, lng, poly)) { lat = cLat; lng = cLng; }

          const [store] = await tx.insert(stores).values({
            ownerId: owner.id, moduleId, zoneId: zone.id, isDemo: true,
            name: d.name, slug: `${d.key}-${zone.id}-sample-v${CATALOG_VERSION}`,
            address: isCapital ? `${d.area}, ${zone.city}` : zone.city,
            lat, lng, coverUrl: d.cover, status: 'approved', isOpen: true,
            minOrder: rs(d.minOrder), prepMinutes: d.prepMinutes, packagingFee: rs(d.packagingFee),
            selfDelivery: bookingMods.has(moduleId),
          }).returning();

          for (const [ci, group] of d.menu.entries()) {
            const [cat] = await tx.insert(categories).values({ storeId: store.id, name: group.category, sortOrder: ci }).returning();
            await tx.insert(items).values(group.items.map((it) => ({
              storeId: store.id, categoryId: cat.id, name: it.name, description: it.description, imageUrl: it.image ?? null,
              price: rs(it.price), discountPrice: it.discount ? rs(it.discount) : null,
              variations: (it.variations ?? []).map((v) => ({ name: v.name, price: rs(v.price) })),
              addons: (it.addons ?? []).map((a) => ({ name: a.name, price: rs(a.price) })),
              details: it.details ?? {}, stock: it.stock ?? null, isVeg: it.isVeg ?? null, available: true,
            })));
          }
        }
      }
      await tx.insert(settings).values({ key: VERSION_KEY, value: CATALOG_VERSION }).onConflictDoUpdate({ target: settings.key, set: { value: CATALOG_VERSION } });
      const [s] = await tx.select({ n: count() }).from(stores).where(eq(stores.isDemo, true));
      return { stores: Number(s.n), created: true };
    });
  }

  /** Clears an older sample catalog before loading the current one. Stores with orders are hidden, not deleted. */
  private async purge() {
    await this.remove();
    await this.db.delete(settings).where(eq(settings.key, REMOVED_KEY));
  }

  /** Deletes every sample store with its menu. A sample store that somehow has orders is hidden instead. */
  async remove() {
    return this.db.transaction(async (tx) => {
      const demo = await tx.select({ id: stores.id }).from(stores).where(eq(stores.isDemo, true));
      if (!demo.length) {
        await tx.insert(settings).values({ key: REMOVED_KEY, value: true }).onConflictDoUpdate({ target: settings.key, set: { value: true } });
        return { removed: 0, hidden: 0 };
      }
      const ids = demo.map((d) => d.id);
      const withOrders = new Set<number>(
        (await tx.selectDistinct({ id: orders.storeId }).from(orders).where(inArray(orders.storeId, ids))).map((r) => r.id).filter((x): x is number => x !== null),
      );
      const deletable = ids.filter((id) => !withOrders.has(id));
      if (deletable.length) {
        await tx.delete(items).where(inArray(items.storeId, deletable));
        await tx.delete(categories).where(inArray(categories.storeId, deletable));
        await tx.delete(stores).where(inArray(stores.id, deletable));
      }
      if (withOrders.size) {
        await tx.update(stores).set({ status: 'suspended' }).where(and(eq(stores.isDemo, true), inArray(stores.id, [...withOrders])));
      }
      await tx.insert(settings).values({ key: REMOVED_KEY, value: true })
        .onConflictDoUpdate({ target: settings.key, set: { value: true } });
      return { removed: deletable.length, hidden: withOrders.size };
    });
  }
}
