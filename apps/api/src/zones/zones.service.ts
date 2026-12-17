import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DB, Database, Tx } from '../db/db.module';
import { countries, modules, zoneModules, zones } from '../db/schema';
import { pointInPolygon } from '../common/geo';

export type Zone = typeof zones.$inferSelect;

@Injectable()
export class ZonesService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Finds the active zone that contains a point, or null. */
  async findZone(lat: number, lng: number, tx: Tx = this.db): Promise<Zone | null> {
    const all = await tx.select().from(zones).where(eq(zones.active, true));
    return all.find((z) => pointInPolygon(lat, lng, z.polygon)) ?? null;
  }

  async requireZone(lat: number, lng: number, tx: Tx = this.db): Promise<Zone> {
    const z = await this.findZone(lat, lng, tx);
    if (!z) throw new BadRequestException('We do not serve this location yet');
    return z;
  }

  async resolve(lat: number, lng: number) {
    const zone = await this.findZone(lat, lng);
    if (!zone) return { zone: null, modules: [] };
    const [country] = await this.db.select().from(countries).where(eq(countries.id, zone.countryId));
    const enabled = await this.db
      .select({ id: modules.id, slug: modules.slug, name: modules.name, kind: modules.kind })
      .from(zoneModules)
      .innerJoin(modules, eq(zoneModules.moduleId, modules.id))
      .where(and(eq(zoneModules.zoneId, zone.id), eq(zoneModules.active, true), eq(modules.active, true)))
      .orderBy(asc(modules.sortOrder));
    const { polygon: _p, ...zoneInfo } = zone;
    return { zone: zoneInfo, country, modules: enabled };
  }

  async moduleEnabled(zoneId: number, moduleId: number, tx: Tx = this.db) {
    const [row] = await tx
      .select()
      .from(zoneModules)
      .where(and(eq(zoneModules.zoneId, zoneId), eq(zoneModules.moduleId, moduleId), eq(zoneModules.active, true)));
    return !!row;
  }

  /** Delivery fee in paisa: base fee for the first km, then per km, rounded up to a whole rupee. */
  deliveryFee(zone: Zone, km: number): number {
    if (km > zone.maxDeliveryKm) {
      throw new BadRequestException(`Too far for delivery (${km} km, max ${zone.maxDeliveryKm} km)`);
    }
    const extraKm = Math.max(0, km - zone.deliveryBaseKm);
    const fee = zone.deliveryBaseFee + extraKm * zone.deliveryPerKmFee;
    return Math.ceil(fee / 100) * 100;
  }
}
