import { Controller, Get, Inject, NotFoundException, Param, ParseIntPipe, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsLatitude, IsLongitude, IsOptional, IsString, MaxLength } from 'class-validator';
import { and, asc, eq, gt, ilike, inArray, isNull, lte, ne, or } from 'drizzle-orm';
import { Public } from '../common/auth';
import { roadKm } from '../common/geo';
import { DB, Database } from '../db/db.module';
import { categories, items, modules, promotions, stores } from '../db/schema';
import { ZonesService } from '../zones/zones.service';

class StoreQuery {
  @Type(() => Number) @IsLatitude() lat: number;
  @Type(() => Number) @IsLongitude() lng: number;
  @IsOptional() @IsString() @MaxLength(40) module?: string;
  @IsOptional() @IsString() @MaxLength(60) q?: string;
}

export const publicStore = {
  id: stores.id, name: stores.name, slug: stores.slug, moduleId: stores.moduleId, zoneId: stores.zoneId,
  address: stores.address, lat: stores.lat, lng: stores.lng, logoUrl: stores.logoUrl, coverUrl: stores.coverUrl,
  isOpen: stores.isOpen, minOrder: stores.minOrder, prepMinutes: stores.prepMinutes,
  packagingFee: stores.packagingFee, ratingSum: stores.ratingSum, ratingCount: stores.ratingCount, isDemo: stores.isDemo,
};

@Public()
@Controller()
export class CatalogController {
  constructor(@Inject(DB) private readonly db: Database, private readonly zones: ZonesService) {}

  /** Stores only show while their module is switched on. */
  private async liveModuleIds() {
    return (await this.db.select({ id: modules.id }).from(modules).where(eq(modules.active, true))).map((m) => m.id);
  }

  /** Store ids with a running paid placement, for this module or for all modules. */
  private async sponsoredStoreIds(moduleId?: number) {
    const now = new Date();
    const rows = await this.db.select({ storeId: promotions.storeId, sortOrder: promotions.sortOrder }).from(promotions).where(and(
      eq(promotions.placement, 'store'), eq(promotions.active, true),
      or(isNull(promotions.startsAt), lte(promotions.startsAt, now)), or(isNull(promotions.endsAt), gt(promotions.endsAt, now)),
      moduleId ? or(isNull(promotions.moduleId), eq(promotions.moduleId, moduleId)) : undefined,
    ));
    return new Map(rows.filter((r) => r.storeId).map((r) => [r.storeId!, r.sortOrder]));
  }

  /** Approved stores in the customer's zone, nearest first, with delivery fee and time estimate. */
  @Get('stores')
  async list(@Query() q: StoreQuery) {
    const zone = await this.zones.requireZone(q.lat, q.lng);
    const live = await this.liveModuleIds();
    if (!live.length) return [];
    const conds = [eq(stores.zoneId, zone.id), eq(stores.status, 'approved'), inArray(stores.moduleId, live)];
    let moduleId: number | undefined;
    if (q.module) {
      const [m] = await this.db.select().from(modules).where(eq(modules.slug, q.module));
      if (!m || !m.active) return [];
      moduleId = m.id;
      conds.push(eq(stores.moduleId, m.id));
    }
    const sponsored = await this.sponsoredStoreIds(moduleId);
    if (q.q) conds.push(ilike(stores.name, `%${q.q}%`));
    const rows = await this.db.select(publicStore).from(stores).where(and(...conds));
    return rows
      .map((s) => {
        const km = roadKm(q.lat, q.lng, s.lat, s.lng);
        let deliveryFee: number | null = null;
        try { deliveryFee = this.zones.deliveryFee(zone, km); } catch { deliveryFee = null; }
        return {
          ...s,
          distanceKm: km,
          deliveryFee,
          deliverable: deliveryFee !== null,
          etaMinutes: s.prepMinutes + Math.ceil(km * 4) + 5,
          rating: s.ratingCount ? Math.round((s.ratingSum / s.ratingCount) * 10) / 10 : null,
          sponsored: sponsored.has(s.id) && s.isOpen,
        };
      })
      .filter((s) => s.deliverable)
      .sort((a, b) =>
        Number(b.sponsored) - Number(a.sponsored)
        || (a.sponsored && b.sponsored ? sponsored.get(a.id)! - sponsored.get(b.id)! : 0)
        || Number(b.isOpen) - Number(a.isOpen) || a.distanceKm - b.distanceKm);
  }

  @Get('stores/:id')
  async detail(@Param('id', ParseIntPipe) id: number) {
    const [store] = await this.db
      .select(publicStore)
      .from(stores)
      .where(and(eq(stores.id, id), eq(stores.status, 'approved')));
    if (!store) throw new NotFoundException('Store not found');
    const cats = await this.db.select().from(categories).where(eq(categories.storeId, id)).orderBy(asc(categories.sortOrder));
    const its = await this.db
      .select()
      .from(items)
      .where(and(eq(items.storeId, id), eq(items.available, true)))
      .orderBy(asc(items.id));
    const [mod] = await this.db.select({ slug: modules.slug, name: modules.name, kind: modules.kind }).from(modules).where(eq(modules.id, store.moduleId));
    return { ...store, module: mod ?? null, categories: cats, items: its };
  }

  /** One product with its store, section and other items from the same store, for the product page. */
  @Get('items/:id')
  async item(@Param('id', ParseIntPipe) id: number) {
    const [item] = await this.db.select().from(items).where(and(eq(items.id, id), eq(items.available, true)));
    if (!item) throw new NotFoundException('Item not found');
    const [store] = await this.db.select(publicStore).from(stores).where(and(eq(stores.id, item.storeId), eq(stores.status, 'approved')));
    if (!store) throw new NotFoundException('Item not found');
    const [mod] = await this.db.select({ slug: modules.slug, name: modules.name, kind: modules.kind }).from(modules).where(eq(modules.id, store.moduleId));
    const [cat] = item.categoryId ? await this.db.select({ id: categories.id, name: categories.name }).from(categories).where(eq(categories.id, item.categoryId)) : [];
    const more = await this.db.select().from(items)
      .where(and(eq(items.storeId, store.id), eq(items.available, true), ne(items.id, id)))
      .orderBy(asc(items.id)).limit(12);
    const sameSection = more.filter((m) => m.categoryId === item.categoryId);
    const related = [...sameSection, ...more.filter((m) => m.categoryId !== item.categoryId)].slice(0, 8)
      .map((m) => ({ ...m, storeName: store.name, storeOpen: store.isOpen }));
    return {
      ...item,
      store: { ...store, rating: store.ratingCount ? Math.round((store.ratingSum / store.ratingCount) * 10) / 10 : null },
      module: mod ?? null,
      category: cat ?? null,
      related,
    };
  }

  /** Every approved store and available item, for sitemap.xml. */
  @Get('seo/sitemap')
  async sitemap() {
    const st = await this.db.select({ id: stores.id, name: stores.name, createdAt: stores.createdAt }).from(stores).where(and(eq(stores.status, 'approved'), eq(stores.isDemo, false)));
    if (!st.length) return { stores: [], items: [] };
    const it = await this.db.select({ id: items.id, name: items.name, createdAt: items.createdAt }).from(items)
      .where(and(inArray(items.storeId, st.map((s) => s.id)), eq(items.available, true))).limit(45000);
    return { stores: st, items: it };
  }

  /** One search box across all modules in the zone: matching stores and items, grouped by module. */
  @Get('search')
  async search(@Query() q: StoreQuery) {
    const zone = await this.zones.requireZone(q.lat, q.lng);
    const term = `%${(q.q ?? '').trim()}%`;
    const live = await this.liveModuleIds();
    if (!live.length) return { stores: [], items: [] };
    const zoneStores = await this.db
      .select(publicStore)
      .from(stores)
      .where(and(eq(stores.zoneId, zone.id), eq(stores.status, 'approved'), inArray(stores.moduleId, live)));
    if (!zoneStores.length) return { stores: [], items: [] };
    const ids = zoneStores.map((s) => s.id);
    const matchedItems = await this.db
      .select()
      .from(items)
      .where(and(inArray(items.storeId, ids), eq(items.available, true), or(ilike(items.name, term), ilike(items.description, term))))
      .limit(50);
    const needle = (q.q ?? '').toLowerCase();
    const byId = new Map(zoneStores.map((s) => [s.id, s]));
    return {
      stores: zoneStores.filter((s) => s.name.toLowerCase().includes(needle)),
      items: matchedItems.map((i) => ({ ...i, storeName: byId.get(i.storeId)?.name ?? '', storeOpen: byId.get(i.storeId)?.isOpen ?? false })),
    };
  }
}
