import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { and, eq, inArray, like, ne, or, sql } from 'drizzle-orm';
import { pointInPolygon } from '../common/geo';
import { DB, Database } from '../db/db.module';
import { categories, items, modules, settings, stores, users, zones } from '../db/schema';
import { LAUNCH_OWNER_EMAIL, LAUNCH_STORES, LAUNCH_VERSION } from './launch.catalog';
import { ITEM_PHOTOS, STORE_COVERS } from './launch.photos';
import { DemoService } from '../demo/demo.service';

const DONE_KEY = `launch_catalog.${LAUNCH_VERSION}`;
const RETIRED_KEY = 'sample_catalog.retired';
const rs = (rupees: number) => Math.round(rupees * 100);

/**
 * Puts the real launch stores live. They belong to the owner's account; if it does not exist
 * yet, the platform admin holds them and they move to the owner once the account is made.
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

  /** Adds the stores now, then hands them to the owner's account as soon as it exists. */
  async startOrWait() {
    const r = await this.ensure();
    await this.fillPhotos().catch((e) => this.log.warn(`Photos not added: ${e}`));
    if ((await this.handOver()) === 'waiting' && !this.timer) {
      this.timer = setInterval(() => { this.handOver().then((x) => { if (x !== 'waiting' && this.timer) { clearInterval(this.timer); this.timer = undefined; } }).catch(() => undefined); }, 5 * 60_000);
      this.timer.unref?.();
    }
    return r;
  }

  /** Adds photos to launch stores and items that have none. Never replaces an existing photo. */
  async fillPhotos() {
    let n = 0;
    for (const d of LAUNCH_STORES) {
      const list = await this.db.select({ id: stores.id, coverUrl: stores.coverUrl }).from(stores).where(like(stores.slug, `${d.key}-%`));
      for (const st of list) {
        const cover = STORE_COVERS[d.key];
        if (cover && !st.coverUrl) { await this.db.update(stores).set({ coverUrl: cover }).where(eq(stores.id, st.id)); n++; }
        const its = await this.db.select({ id: items.id, name: items.name, imageUrl: items.imageUrl, images: items.images }).from(items).where(eq(items.storeId, st.id));
        for (const it of its) {
          const pics = ITEM_PHOTOS[it.name];
          if (!pics?.length) continue;
          const set: { imageUrl?: string; images?: string[] } = {};
          if (!it.imageUrl) set.imageUrl = pics[0];
          if (!it.images?.length && pics.length > 1) set.images = pics.slice(1);
          if (Object.keys(set).length) { await this.db.update(items).set(set).where(eq(items.id, it.id)); n++; }
        }
      }
    }
    if (n) this.log.log(`Launch photos added: ${n}`);
    return n;
  }

  private slugs() { return LAUNCH_STORES.filter((d) => (d.owner ?? 'brand') === 'brand').map((d) => `${d.key}-%`); }

  /** Moves the launch stores from the admin to the owner's account once it exists. */
  async handOver(): Promise<'done' | 'waiting' | 'moved'> {
    const [owner] = await this.db.select().from(users).where(sql`lower(${users.email}) = ${LAUNCH_OWNER_EMAIL}`);
    if (!owner) return 'waiting';
    const moved = await this.db.update(stores).set({ ownerId: owner.id })
      .where(and(
        ne(stores.ownerId, owner.id), eq(stores.isDemo, false),
        or(...this.slugs().map((p) => like(stores.slug, p)))!,
        inArray(stores.ownerId, this.db.select({ id: users.id }).from(users).where(eq(users.role, 'admin'))),
      ))
      .returning({ id: stores.id });
    if (owner.role === 'customer') await this.db.update(users).set({ role: 'vendor' }).where(eq(users.id, owner.id));
    if (moved.length) this.log.log(`Launch stores handed to ${LAUNCH_OWNER_EMAIL}: ${moved.length}`);
    return moved.length ? 'moved' : 'done';
  }

  async ensure(): Promise<{ status: 'done' | 'created' | 'waiting'; stores?: number }> {
    // Runs on every start: stores that already exist are skipped, so new cities and new stores fill in.
    const [admin] = await this.db.select().from(users).where(eq(users.role, 'admin')).orderBy(users.id).limit(1);
    const [brand] = await this.db.select().from(users).where(sql`lower(${users.email}) = ${LAUNCH_OWNER_EMAIL}`);
    // The brand's account if it exists; until then the platform admin holds the stores.
    const owner = brand ?? admin;
    if (!owner || !admin) {
      this.log.warn('No owner or admin account yet; launch stores wait');
      return { status: 'waiting' };
    }
    const made = await this.db.transaction(async (tx) => {
      if (brand && brand.role === 'customer') await tx.update(users).set({ role: 'vendor' }).where(eq(users.id, brand.id));
      const mods = await tx.select().from(modules);
      const allZones = await tx.select().from(zones).where(eq(zones.active, true));
      let n = 0;
      for (const zone of allZones) {
        const cLng = zone.polygon.reduce((s, p) => s + p[0], 0) / zone.polygon.length;
        const cLat = zone.polygon.reduce((s, p) => s + p[1], 0) / zone.polygon.length;
        for (const [k, d] of LAUNCH_STORES.entries()) {
          const mod = mods.find((m) => m.slug === d.module);
          if (!mod || (d.city && d.city !== zone.city)) continue;
          const slug = `${d.key}-${zone.id}`;
          const [exists] = await tx.select({ id: stores.id }).from(stores).where(eq(stores.slug, slug));
          if (exists) continue;
          let lat = d.lat ?? cLat + 0.002 * (k + 1);
          let lng = d.lng ?? cLng + 0.002 * (k + 1);
          if (!pointInPolygon(lat, lng, zone.polygon)) { lat = cLat; lng = cLng; }
          const [store] = await tx.insert(stores).values({
            ownerId: (d.owner ?? 'brand') === 'admin' ? admin.id : owner.id, moduleId: mod.id, zoneId: zone.id, isDemo: false,
            name: d.name, slug, address: d.address ?? zone.city, phone: d.phone ?? null, lat, lng, status: 'approved', isOpen: true,
            minOrder: 0, prepMinutes: d.prepMinutes, packagingFee: 0, selfDelivery: mod.kind === 'booking',
          }).returning();
          for (const [ci, group] of d.menu.entries()) {
            const [cat] = await tx.insert(categories).values({ storeId: store.id, name: group.category, sortOrder: ci }).returning();
            await tx.insert(items).values(group.items.map((it) => ({
              storeId: store.id, categoryId: cat.id, name: it.name, description: it.description, imageUrl: it.image ?? null, images: [],
              price: rs(it.price), discountPrice: null, variations: [], addons: [], details: it.details ?? {}, stock: null, isVeg: null, available: true,
            })));
          }
          n++;
        }
      }
      if (n) await tx.insert(settings).values({ key: DONE_KEY, value: { at: new Date().toISOString(), ownerId: owner.id } }).onConflictDoNothing();
      return n;
    });
    if (made) this.log.log(`Launch stores added: ${made}`);
    return made ? { status: 'created', stores: made } : { status: 'done' };
  }
}
