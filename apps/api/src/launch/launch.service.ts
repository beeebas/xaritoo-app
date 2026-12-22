import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { pointInPolygon } from '../common/geo';
import { DB, Database } from '../db/db.module';
import { categories, items, modules, settings, stores, users, zones } from '../db/schema';
import { LAUNCH_OWNER_EMAIL, LAUNCH_STORES, LAUNCH_VERSION } from './launch.catalog';
import { DemoService } from '../demo/demo.service';

const DONE_KEY = `launch_catalog.${LAUNCH_VERSION}`;
const RETIRED_KEY = 'sample_catalog.retired';
const rs = (rupees: number) => Math.round(rupees * 100);

/**
 * Puts the real launch stores live. Stores are attached only to an account that already exists
 * with the owner's email, so nobody can claim them by signing up first; until that account
 * exists it tries again every ten minutes.
 */
@Injectable()
export class LaunchService implements OnModuleDestroy {
  private readonly log = new Logger('Launch');
  private timer?: NodeJS.Timeout;

  constructor(@Inject(DB) private readonly db: Database, private readonly demo: DemoService) {}

  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** Removes the sample stores once, for good. Admins can still load them again from the panel. */
  async retireSamples() {
    const [flag] = await this.db.select().from(settings).where(eq(settings.key, RETIRED_KEY));
    if (flag) return null;
    const r = await this.demo.remove();
    await this.db.insert(settings).values({ key: RETIRED_KEY, value: true }).onConflictDoNothing();
    this.log.log(`Sample stores removed: ${r.removed} deleted, ${r.hidden} hidden`);
    return r;
  }

  async startOrWait() {
    const r = await this.ensure();
    if (r.status === 'waiting' && !this.timer) {
      this.timer = setInterval(() => { this.ensure().then((x) => { if (x.status !== 'waiting' && this.timer) { clearInterval(this.timer); this.timer = undefined; } }).catch(() => undefined); }, 10 * 60_000);
      this.timer.unref?.();
    }
    return r;
  }

  async ensure(): Promise<{ status: 'done' | 'created' | 'waiting'; stores?: number }> {
    const [done] = await this.db.select().from(settings).where(eq(settings.key, DONE_KEY));
    if (done) return { status: 'done' };
    const [owner] = await this.db.select().from(users).where(sql`lower(${users.email}) = ${LAUNCH_OWNER_EMAIL}`);
    if (!owner) {
      this.log.warn(`Waiting for an account with ${LAUNCH_OWNER_EMAIL} to exist before adding the launch stores`);
      return { status: 'waiting' };
    }
    const made = await this.db.transaction(async (tx) => {
      if (owner.role === 'customer') await tx.update(users).set({ role: 'vendor' }).where(eq(users.id, owner.id));
      const mods = await tx.select().from(modules);
      const allZones = await tx.select().from(zones).where(eq(zones.active, true));
      let n = 0;
      for (const zone of allZones) {
        const cLng = zone.polygon.reduce((s, p) => s + p[0], 0) / zone.polygon.length;
        const cLat = zone.polygon.reduce((s, p) => s + p[1], 0) / zone.polygon.length;
        for (const [k, d] of LAUNCH_STORES.entries()) {
          const mod = mods.find((m) => m.slug === d.module);
          if (!mod) continue;
          const slug = `${d.key}-${zone.id}`;
          const [exists] = await tx.select({ id: stores.id }).from(stores).where(eq(stores.slug, slug));
          if (exists) continue;
          let lat = cLat + 0.002 * (k + 1);
          let lng = cLng + 0.002 * (k + 1);
          if (!pointInPolygon(lat, lng, zone.polygon)) { lat = cLat; lng = cLng; }
          const [store] = await tx.insert(stores).values({
            ownerId: owner.id, moduleId: mod.id, zoneId: zone.id, isDemo: false,
            name: d.name, slug, address: zone.city, lat, lng, status: 'approved', isOpen: true,
            minOrder: 0, prepMinutes: d.prepMinutes, packagingFee: 0, selfDelivery: mod.kind === 'booking',
          }).returning();
          for (const [ci, group] of d.menu.entries()) {
            const [cat] = await tx.insert(categories).values({ storeId: store.id, name: group.category, sortOrder: ci }).returning();
            await tx.insert(items).values(group.items.map((it) => ({
              storeId: store.id, categoryId: cat.id, name: it.name, description: it.description, imageUrl: null,
              price: rs(it.price), discountPrice: null, variations: [], addons: [], details: it.details ?? {}, stock: null, isVeg: null, available: true,
            })));
          }
          n++;
        }
      }
      await tx.insert(settings).values({ key: DONE_KEY, value: { at: new Date().toISOString(), ownerId: owner.id } }).onConflictDoNothing();
      return n;
    });
    this.log.log(`Launch stores added: ${made}`);
    return { status: 'created', stores: made };
  }
}
