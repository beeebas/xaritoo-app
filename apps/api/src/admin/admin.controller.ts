import {
  BadRequestException, Body, Controller, Get, Inject, NotFoundException, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Length, Max, MaxLength, Min,
} from 'class-validator';
import { and, count, desc, eq, gte, inArray, sql, sum } from 'drizzle-orm';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { DB, Database } from '../db/db.module';
import {
  countries, coupons, ledgerEntries, modules, orders, parcelCategories, riders, stores, users, zoneModules, zones,
} from '../db/schema';
import { LedgerService } from '../wallet/ledger.service';
import { OrdersService } from '../orders/orders.service';

class CountryDto {
  @IsString() @Length(2, 2) code: string;
  @IsString() name: string;
  @IsString() @Length(3, 3) currency: string;
  @IsString() phonePrefix: string;
  @IsInt() @Min(0) @Max(5000) vatRateBp: number;
  @IsString() timezone: string;
}

class ZoneDto {
  @IsInt() countryId: number;
  @IsString() @MaxLength(80) name: string;
  @IsString() @MaxLength(80) city: string;
  @IsArray() @ArrayMinSize(3) polygon: [number, number][];
  @IsInt() @Min(0) deliveryBaseFee: number;
  @IsNumber() @Min(0) deliveryBaseKm: number;
  @IsInt() @Min(0) deliveryPerKmFee: number;
  @IsNumber() @Min(1) maxDeliveryKm: number;
  @IsInt() @Min(0) @Max(10000) riderShareBp: number;
  @IsInt() @Min(0) codLimit: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

class ZoneModuleDto {
  @IsString() module: string;
  @IsBoolean() active: boolean;
}

class ParcelCategoryDto {
  @IsInt() zoneId: number;
  @IsString() name: string;
  @IsInt() @Min(0) baseFee: number;
  @IsInt() @Min(0) perKmFee: number;
  @IsNumber() @Min(0.1) maxWeightKg: number;
}

class StatusDto {
  @IsIn(['approved', 'rejected', 'suspended', 'pending']) status: 'approved' | 'rejected' | 'suspended' | 'pending';
  @IsOptional() @IsInt() @Min(0) @Max(10000) commissionBp?: number;
}

class CouponDto {
  @IsString() @MaxLength(40) code: string;
  @IsIn(['percent', 'flat']) type: 'percent' | 'flat';
  @IsInt() @Min(1) value: number;
  @IsOptional() @IsInt() maxDiscount?: number;
  @IsOptional() @IsInt() @Min(0) minOrder?: number;
  @IsOptional() @IsInt() @Min(1) perUserLimit?: number;
  @IsOptional() @IsBoolean() firstOrderOnly?: boolean;
  @IsOptional() @IsString() module?: string;
  @IsOptional() @IsInt() storeId?: number;
  @IsOptional() @Type(() => Date) startsAt?: Date;
  @IsOptional() @Type(() => Date) endsAt?: Date;
}

class AmountDto {
  @IsInt() @Min(1) amount: number;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}

class ReasonDto {
  @IsString() @MaxLength(200) reason: string;
}

@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly ledger: LedgerService,
    private readonly orders: OrdersService,
  ) {}

  /** Today's numbers for the admin home screen. */
  @Get('dashboard')
  async dashboard() {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    const [today] = await this.db
      .select({ orders: count(), gmv: sum(orders.total) })
      .from(orders)
      .where(and(gte(orders.createdAt, since), eq(orders.status, 'delivered')));
    const byStatus = await this.db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status);
    const [platform] = await this.db.select({ total: sum(ledgerEntries.amount) }).from(ledgerEntries).where(eq(ledgerEntries.account, 'platform'));
    const [pendingStores] = await this.db.select({ n: count() }).from(stores).where(eq(stores.status, 'pending'));
    const [pendingRiders] = await this.db.select({ n: count() }).from(riders).where(eq(riders.status, 'pending'));
    const [onlineRiders] = await this.db.select({ n: count() }).from(riders).where(eq(riders.online, true));
    return {
      deliveredToday: today.orders, gmvToday: Number(today.gmv ?? 0), platformIncome: Number(platform.total ?? 0),
      ordersByStatus: byStatus, pendingStores: pendingStores.n, pendingRiders: pendingRiders.n, onlineRiders: onlineRiders.n,
    };
  }

  // ----- Countries, zones, modules -----

  @Get('countries') countries() { return this.db.select().from(countries); }

  @Post('countries')
  async addCountry(@Body() dto: CountryDto) {
    const [c] = await this.db.insert(countries).values({ ...dto, code: dto.code.toUpperCase() }).returning();
    return c;
  }

  @Get('zones') zones() { return this.db.select().from(zones).orderBy(zones.id); }

  @Post('zones')
  async addZone(@Body() dto: ZoneDto) {
    const [z] = await this.db.insert(zones).values(dto).returning();
    return z;
  }

  @Patch('zones/:id')
  async updateZone(@Param('id', ParseIntPipe) id: number, @Body() dto: Partial<ZoneDto>) {
    const [z] = await this.db.update(zones).set(dto).where(eq(zones.id, id)).returning();
    if (!z) throw new NotFoundException();
    return z;
  }

  /** Switches a module on or off for one zone, for example Pharmacy in Lalitpur. */
  @Post('zones/:id/modules')
  async setZoneModule(@Param('id', ParseIntPipe) id: number, @Body() dto: ZoneModuleDto) {
    const [m] = await this.db.select().from(modules).where(eq(modules.slug, dto.module));
    if (!m) throw new BadRequestException('Unknown module');
    const [row] = await this.db
      .insert(zoneModules)
      .values({ zoneId: id, moduleId: m.id, active: dto.active })
      .onConflictDoUpdate({ target: [zoneModules.zoneId, zoneModules.moduleId], set: { active: dto.active } })
      .returning();
    return row;
  }

  @Post('parcel-categories')
  async addParcelCategory(@Body() dto: ParcelCategoryDto) {
    const [c] = await this.db.insert(parcelCategories).values(dto).returning();
    return c;
  }

  // ----- Stores and riders -----

  @Get('stores')
  storesList(@Query('status') status?: 'pending' | 'approved' | 'rejected' | 'suspended') {
    return this.db.select().from(stores).where(status ? eq(stores.status, status) : undefined).orderBy(desc(stores.id)).limit(200);
  }

  /** Approving a store makes its owner a vendor. */
  @Patch('stores/:id')
  async setStoreStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: StatusDto) {
    return this.db.transaction(async (tx) => {
      const [s] = await tx
        .update(stores)
        .set({ status: dto.status, ...(dto.commissionBp !== undefined ? { commissionBp: dto.commissionBp } : {}) })
        .where(eq(stores.id, id))
        .returning();
      if (!s) throw new NotFoundException();
      if (dto.status === 'approved') {
        await tx.update(users).set({ role: 'vendor' }).where(and(eq(users.id, s.ownerId), eq(users.role, 'customer')));
      }
      return s;
    });
  }

  @Get('riders')
  ridersList(@Query('status') status?: 'pending' | 'approved' | 'rejected' | 'suspended') {
    return this.db
      .select({ rider: riders, name: users.name, phone: users.phone })
      .from(riders)
      .innerJoin(users, eq(riders.userId, users.id))
      .where(status ? eq(riders.status, status) : undefined)
      .orderBy(desc(riders.id))
      .limit(200);
  }

  @Patch('riders/:id')
  async setRiderStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: StatusDto) {
    return this.db.transaction(async (tx) => {
      const [r] = await tx.update(riders).set({ status: dto.status, ...(dto.status !== 'approved' ? { online: false } : {}) }).where(eq(riders.id, id)).returning();
      if (!r) throw new NotFoundException();
      if (dto.status === 'approved') {
        await tx.update(users).set({ role: 'rider' }).where(and(eq(users.id, r.userId), eq(users.role, 'customer')));
      }
      return r;
    });
  }

  /** Rider hands cash collected from COD orders to the office. */
  @Post('riders/:id/cash-deposit')
  async riderCashDeposit(@Param('id', ParseIntPipe) id: number, @Body() dto: AmountDto, @CurrentUser() admin: AuthUser) {
    const [r] = await this.db.select().from(riders).where(eq(riders.id, id));
    if (!r) throw new NotFoundException();
    if (dto.amount > r.cashInHand) throw new BadRequestException('More than the rider holds');
    await this.db.transaction((tx) =>
      this.ledger.post(tx, `Cash deposit by rider ${id} (admin ${admin.id}) ${dto.note ?? ''}`.trim(), [
        { account: `rider_cash:${id}`, amount: dto.amount },
        { account: 'external:cash_office', amount: -dto.amount },
      ]),
    );
    const [after] = await this.db.select().from(riders).where(eq(riders.id, id));
    return after;
  }

  /** Records a payout to a store's bank account. */
  @Post('stores/:id/payouts')
  async storePayout(@Param('id', ParseIntPipe) id: number, @Body() dto: AmountDto) {
    const [s] = await this.db.select().from(stores).where(eq(stores.id, id));
    if (!s) throw new NotFoundException();
    if (dto.amount > s.balance) throw new BadRequestException('More than the store balance');
    await this.db.transaction((tx) =>
      this.ledger.post(tx, `Payout to store ${id} ${dto.note ?? ''}`.trim(), [
        { account: `store:${id}`, amount: -dto.amount },
        { account: 'external:bank', amount: dto.amount },
      ]),
    );
    return { ok: true };
  }

  @Post('riders/:id/payouts')
  async riderPayout(@Param('id', ParseIntPipe) id: number, @Body() dto: AmountDto) {
    const [r] = await this.db.select().from(riders).where(eq(riders.id, id));
    if (!r) throw new NotFoundException();
    if (dto.amount > r.earnings) throw new BadRequestException('More than the rider earnings');
    await this.db.transaction((tx) =>
      this.ledger.post(tx, `Payout to rider ${id} ${dto.note ?? ''}`.trim(), [
        { account: `rider:${id}`, amount: -dto.amount },
        { account: 'external:bank', amount: dto.amount },
      ]),
    );
    return { ok: true };
  }

  // ----- Orders, users, coupons -----

  @Get('orders')
  ordersList(@Query('status') status?: string, @Query('zoneId') zoneId?: string) {
    const statuses = status ? (status.split(',') as (typeof orders.$inferSelect)['status'][]) : undefined;
    return this.db
      .select()
      .from(orders)
      .where(and(statuses ? inArray(orders.status, statuses) : undefined, zoneId ? eq(orders.zoneId, Number(zoneId)) : undefined))
      .orderBy(desc(orders.id))
      .limit(200);
  }

  @Post('orders/:id/cancel')
  cancelOrder(@CurrentUser() admin: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ReasonDto) {
    return this.orders.adminCancel(admin.id, id, dto.reason);
  }

  @Get('users')
  usersList(@Query('q') q?: string) {
    return this.db
      .select()
      .from(users)
      .where(q ? sql`${users.phone} ILIKE ${'%' + q + '%'} OR ${users.name} ILIKE ${'%' + q + '%'}` : undefined)
      .orderBy(desc(users.id))
      .limit(100);
  }

  @Patch('users/:id/block')
  async block(@Param('id', ParseIntPipe) id: number, @Body() dto: { blocked: boolean }) {
    const [u] = await this.db.update(users).set({ blocked: !!dto.blocked }).where(eq(users.id, id)).returning();
    return u;
  }

  @Get('coupons') couponsList() { return this.db.select().from(coupons).orderBy(desc(coupons.id)); }

  @Post('coupons')
  async addCoupon(@Body() dto: CouponDto) {
    let moduleId: number | null = null;
    if (dto.module) {
      const [m] = await this.db.select().from(modules).where(eq(modules.slug, dto.module));
      if (!m) throw new BadRequestException('Unknown module');
      moduleId = m.id;
    }
    if (dto.type === 'percent' && dto.value > 10000) throw new BadRequestException('Percent is in basis points, max 10000');
    const { module: _m, ...rest } = dto;
    const [c] = await this.db.insert(coupons).values({ ...rest, code: dto.code.toUpperCase(), moduleId }).returning();
    return c;
  }

  @Get('ledger')
  ledgerFor(@Query('account') account: string) {
    if (!account) throw new BadRequestException('account is required');
    return this.db.select().from(ledgerEntries).where(eq(ledgerEntries.account, account)).orderBy(desc(ledgerEntries.id)).limit(200);
  }
}
