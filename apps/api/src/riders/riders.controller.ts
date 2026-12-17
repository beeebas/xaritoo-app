import { BadRequestException, Body, Controller, Get, Inject, NotFoundException, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { IsBoolean, IsIn, IsLatitude, IsLongitude, IsOptional, IsString, MaxLength } from 'class-validator';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { orders, riders } from '../db/schema';
import { ZonesService } from '../zones/zones.service';
import { OrdersService } from '../orders/orders.service';
import { RealtimeService } from '../realtime/realtime.gateway';

class ApplyRiderDto {
  @IsIn(['bike', 'scooter', 'car', 'ev_bike', 'ev_car']) vehicleType: string;
  @IsString() @MaxLength(30) vehicleNumber: string;
  @IsString() @MaxLength(40) licenseNumber: string;
  @IsLatitude() lat: number;
  @IsLongitude() lng: number;
}
class OnlineDto {
  @IsBoolean() online: boolean;
}
class LocationDto {
  @IsLatitude() lat: number;
  @IsLongitude() lng: number;
}
class PickupDto {
  @IsOptional() @IsString() @MaxLength(6) otp?: string;
}
class DeliverDto {
  @IsString() @MaxLength(6) otp: string;
}

@Controller('rider')
export class RidersController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly zones: ZonesService,
    private readonly orders: OrdersService,
    private readonly realtime: RealtimeService,
  ) {}

  /** Any user can apply; admin approval turns them into a rider. */
  @Post('apply')
  async apply(@CurrentUser() u: AuthUser, @Body() dto: ApplyRiderDto) {
    const zone = await this.zones.requireZone(dto.lat, dto.lng);
    const [existing] = await this.db.select().from(riders).where(eq(riders.userId, u.id));
    if (existing) throw new BadRequestException('You have already applied');
    const [r] = await this.db.insert(riders).values({
      userId: u.id, zoneId: zone.id, vehicleType: dto.vehicleType, vehicleNumber: dto.vehicleNumber,
      licenseNumber: dto.licenseNumber, cashLimit: zone.codLimit > 0 ? zone.codLimit * 3 : 1_500_000,
    }).returning();
    return r;
  }

  @Get('me')
  async me(@CurrentUser() u: AuthUser) {
    const [r] = await this.db.select().from(riders).where(eq(riders.userId, u.id));
    if (!r) throw new NotFoundException('No rider profile');
    return r;
  }

  @Roles('rider')
  @Post('online')
  async online(@CurrentUser() u: AuthUser, @Body() dto: OnlineDto) {
    const [r] = await this.db.update(riders).set({ online: dto.online }).where(eq(riders.userId, u.id)).returning();
    return { online: r.online, zoneId: r.zoneId };
  }

  /** Apps call this every 5 seconds while online. Customers tracking an order see it live. */
  @Roles('rider')
  @Post('location')
  async location(@CurrentUser() u: AuthUser, @Body() dto: LocationDto) {
    const [r] = await this.db
      .update(riders)
      .set({ lat: dto.lat, lng: dto.lng, locationAt: new Date() })
      .where(eq(riders.userId, u.id))
      .returning();
    const active = await this.db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.riderId, r.id), inArray(orders.status, ['accepted', 'preparing', 'ready', 'picked_up'])));
    this.realtime.riderLocation(active.map((o) => o.id), { riderId: r.id, lat: dto.lat, lng: dto.lng });
    return { ok: true };
  }

  @Roles('rider')
  @Get('offers')
  offers(@CurrentUser() u: AuthUser, @Query('radiusKm') radius?: string) {
    return this.orders.offersFor(u.id, Math.min(Number(radius) || 5, 20));
  }

  @Roles('rider')
  @Post('orders/:id/accept')
  accept(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.orders.riderAccept(u.id, id);
  }

  @Roles('rider')
  @Post('orders/:id/pickup')
  pickup(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: PickupDto) {
    return this.orders.riderPickup(u.id, id, dto.otp);
  }

  @Roles('rider')
  @Post('orders/:id/deliver')
  deliver(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: DeliverDto) {
    return this.orders.riderDeliver(u.id, id, dto.otp);
  }

  @Roles('rider')
  @Get('orders')
  async myOrders(@CurrentUser() u: AuthUser) {
    const [r] = await this.db.select().from(riders).where(eq(riders.userId, u.id));
    if (!r) throw new NotFoundException('No rider profile');
    const rows = await this.db.select().from(orders).where(eq(orders.riderId, r.id)).orderBy(desc(orders.id)).limit(50);
    return rows.map(({ deliveryOtp: _d, pickupOtp: _p, ...o }) => o);
  }
}
