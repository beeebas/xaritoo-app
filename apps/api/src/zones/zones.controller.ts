import { Controller, Get, Inject, Query } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { Type } from 'class-transformer';
import { IsLatitude, IsLongitude } from 'class-validator';
import { Public } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { modules, parcelCategories } from '../db/schema';
import { ZonesService } from './zones.service';

class PointQuery {
  @Type(() => Number) @IsLatitude() lat: number;
  @Type(() => Number) @IsLongitude() lng: number;
}

@Public()
@Controller()
export class ZonesController {
  constructor(private readonly zones: ZonesService, @Inject(DB) private readonly db: Database) {}

  /** Tells the app which zone the user is in and which modules to show on the home screen. */
  @Get('zones/resolve')
  resolve(@Query() q: PointQuery) {
    return this.zones.resolve(q.lat, q.lng);
  }

  @Get('modules')
  modules() {
    return this.db.select().from(modules).where(eq(modules.active, true)).orderBy(asc(modules.sortOrder));
  }

  @Get('parcel/categories')
  async parcelCategories(@Query() q: PointQuery) {
    const zone = await this.zones.requireZone(q.lat, q.lng);
    return this.db.select().from(parcelCategories).where(eq(parcelCategories.zoneId, zone.id));
  }
}
