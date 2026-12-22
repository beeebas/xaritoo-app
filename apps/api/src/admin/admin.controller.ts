import { PartialType } from '@nestjs/swagger';
import {
  BadRequestException, Body, Controller, Get, Inject, NotFoundException, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Length, Max, MaxLength, Min,
  Matches,
} from 'class-validator';
import { and, count, desc, eq, gte, inArray, sql, sum } from 'drizzle-orm';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { DB, Database } from '../db/db.module';
import {
  countries, coupons, items, ledgerEntries, modules, orders, parcelCategories, riders, stores, users, zoneModules, zones,
} from '../db/schema';
import { ZonesService } from '../zones/zones.service';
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
  @IsOptional() @IsBoolean() showPublic?: boolean;
  @IsOptional() @IsString() @MaxLength(80) title?: string;
}

class AmountDto {
  @IsInt() @Min(1) amount: number;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}

class ReasonDto {
  @IsString() @MaxLength(200) reason: string;
}

class ModuleDto {
  @IsOptional() @IsString() @MaxLength(60) name?: string;
  @IsOptional() @IsInt() @Min(0) @Max(10000) defaultCommissionBp?: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsString() @MaxLength(140) tagline?: string;
  @IsOptional() @IsIn(['bowl', 'basket', 'bag', 'box', 'pill', 'tool', 'building', 'tag', 'store', 'bike']) icon?: string;
  @IsOptional() @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'Colours look like #FFE8D6' }) color?: string;
  @IsOptional() @IsBoolean() comingSoon?: boolean;
}

class ParcelCategoryUpdateDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsInt() @Min(0) baseFee?: number;
  @IsOptional() @IsInt() @Min(0) perKmFee?: number;
  @IsOptional() @IsNumber() @Min(0.1) maxWeightKg?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

class AdminStoreDto {
  @IsString() @MaxLength(20) ownerPhone: string;
  @IsOptional() @IsString() @MaxLength(80) ownerName?: string;
  @IsString() module: string;
  @IsString() @MaxLength(120) name: string;
  @IsString() @MaxLength(250) address: string;
  @IsNumber() lat: number;
  @IsNumber() lng: number;
  @IsOptional() @IsInt() @Min(0) @Max(10000) commissionBp?: number;
  @IsOptional() @IsBoolean() selfDelivery?: boolean;
}

class UserUpdateDto {
  @IsOptional() @IsIn(['customer', 'vendor', 'rider', 'admin']) role?: 'customer' | 'vendor' | 'rider' | 'admin';
  @IsOptional() @IsBoolean() blocked?: boolean;
}

class CouponUpdateDto {
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @Type(() => Date) endsAt?: Date;
  @IsOptional() @IsBoolean() showPublic?: boolean;
  @IsOptional() @IsString() @MaxLength(80) title?: string;
}

/** Zone edits run through the same checks as creating a zone. */
class UpdateZoneDto extends PartialType(ZoneDto) {}

@Roles('admin')
@Controller('admin')
export class AdminController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly ledger: LedgerService,
    private readonly orders: OrdersService,
    private readonly zoneSvc: ZonesService,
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

    // last 14 days of delivered orders, one row per day (Nepal time), zero-filled
    const daily = await this.db.execute(sql`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
             COALESCE(COUNT(o.id), 0)::int AS orders,
             COALESCE(SUM(o.total), 0)::bigint AS gmv
      FROM generate_series((now() AT TIME ZONE 'Asia/Kathmandu')::date - 13, (now() AT TIME ZONE 'Asia/Kathmandu')::date, '1 day') AS d(day)
      LEFT JOIN orders o ON o.status = 'delivered' AND (o.created_at AT TIME ZONE 'Asia/Kathmandu')::date = d.day
      GROUP BY d.day ORDER BY d.day`);
    const [customers] = await this.db.select({ n: count() }).from(users).where(eq(users.role, 'customer'));
    const [liveStores] = await this.db.select({ n: count() }).from(stores).where(and(eq(stores.status, 'approved'), eq(stores.isDemo, false)));
    const [sampleStores] = await this.db.select({ n: count() }).from(stores).where(eq(stores.isDemo, true));
    const [approvedRiders] = await this.db.select({ n: count() }).from(riders).where(eq(riders.status, 'approved'));
    return {
      deliveredToday: today.orders, gmvToday: Number(today.gmv ?? 0), platformIncome: Number(platform.total ?? 0),
      ordersByStatus: byStatus, pendingStores: pendingStores.n, pendingRiders: pendingRiders.n, onlineRiders: onlineRiders.n,
      customers: customers.n, liveStores: liveStores.n, sampleStores: sampleStores.n, approvedRiders: approvedRiders.n,
      daily: (daily.rows as { day: string; orders: number; gmv: string | number }[]).map((r) => ({ day: r.day, orders: Number(r.orders), gmv: Number(r.gmv) })),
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
  async updateZone(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateZoneDto) {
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

  @Get('modules') modulesList() { return this.db.select().from(modules).orderBy(modules.sortOrder); }

  @Patch('modules/:id')
  async updateModule(@Param('id', ParseIntPipe) id: number, @Body() dto: ModuleDto) {
    const [m] = await this.db.update(modules).set(dto).where(eq(modules.id, id)).returning();
    if (!m) throw new NotFoundException();
    return m;
  }

  /** Every module with whether it is switched on in this zone. */
  @Get('zones/:id/modules')
  async zoneModulesList(@Param('id', ParseIntPipe) id: number) {
    const all = await this.db.select().from(modules).orderBy(modules.sortOrder);
    const on = await this.db.select().from(zoneModules).where(eq(zoneModules.zoneId, id));
    return all.map((m) => ({ ...m, enabledInZone: on.some((z) => z.moduleId === m.id && z.active) }));
  }

  @Get('parcel-categories')
  parcelCategoriesList(@Query('zoneId') zoneId?: string) {
    return this.db.select().from(parcelCategories).where(zoneId ? eq(parcelCategories.zoneId, Number(zoneId)) : undefined).orderBy(parcelCategories.id);
  }

  @Patch('parcel-categories/:id')
  async updateParcelCategory(@Param('id', ParseIntPipe) id: number, @Body() dto: ParcelCategoryUpdateDto) {
    const [c] = await this.db.update(parcelCategories).set(dto).where(eq(parcelCategories.id, id)).returning();
    if (!c) throw new NotFoundException();
    return c;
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

  /** Super admin opens a store directly for a vendor's phone number; it is approved straight away. */
  @Post('stores')
  async createStore(@Body() dto: AdminStoreDto) {
    const { normalizePhone } = await import('../auth/auth.service');
    const phone = normalizePhone(dto.ownerPhone);
    const [m] = await this.db.select().from(modules).where(eq(modules.slug, dto.module));
    if (!m || m.kind !== 'goods') throw new BadRequestException('Unknown store type');
    const zone = await this.zoneSvc.requireZone(dto.lat, dto.lng);
    return this.db.transaction(async (tx) => {
      let [owner] = await tx.select().from(users).where(eq(users.phone, phone));
      if (!owner) [owner] = await tx.insert(users).values({ phone, name: dto.ownerName ?? null, role: 'vendor' }).returning();
      else if (owner.role === 'customer') await tx.update(users).set({ role: 'vendor' }).where(eq(users.id, owner.id));
      const [existing] = await tx.select().from(stores).where(eq(stores.ownerId, owner.id));
      if (existing) throw new BadRequestException('This phone already owns a store');
      const slug = `${dto.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80)}-${Date.now().toString(36)}`;
      const [s] = await tx.insert(stores).values({
        ownerId: owner.id, moduleId: m.id, zoneId: zone.id, name: dto.name, slug, address: dto.address, lat: dto.lat, lng: dto.lng,
        status: 'approved', commissionBp: dto.commissionBp ?? null, selfDelivery: dto.selfDelivery ?? false,
      }).returning();
      return s;
    });
  }

  @Get('stores/:id')
  async storeDetail(@Param('id', ParseIntPipe) id: number) {
    const [s] = await this.db.select().from(stores).where(eq(stores.id, id));
    if (!s) throw new NotFoundException();
    const [owner] = await this.db.select().from(users).where(eq(users.id, s.ownerId));
    const its = await this.db.select().from(items).where(eq(items.storeId, id));
    return { ...s, owner, items: its };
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
      .where(q ? sql`${users.phone} ILIKE ${'%' + q + '%'} OR ${users.name} ILIKE ${'%' + q + '%'} OR ${users.email} ILIKE ${'%' + q + '%'}` : undefined)
      .orderBy(desc(users.id))
      .limit(100);
  }

  @Patch('users/:id')
  async updateUser(@CurrentUser() me: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UserUpdateDto) {
    if (id === me.id && (dto.blocked || (dto.role && dto.role !== 'admin'))) {
      throw new BadRequestException('You cannot block or demote yourself');
    }
    const [u] = await this.db.update(users).set(dto).where(eq(users.id, id)).returning();
    if (!u) throw new NotFoundException();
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

  @Patch('coupons/:id')
  async updateCoupon(@Param('id', ParseIntPipe) id: number, @Body() dto: CouponUpdateDto) {
    const [c] = await this.db.update(coupons).set(dto).where(eq(coupons.id, id)).returning();
    if (!c) throw new NotFoundException();
    return c;
  }

  @Get('orders/:id')
  orderDetail(@CurrentUser() admin: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.orders.detail(admin, id);
  }

  @Get('ledger')
  ledgerFor(@Query('account') account: string) {
    if (!account) throw new BadRequestException('account is required');
    return this.db.select().from(ledgerEntries).where(eq(ledgerEntries.account, account)).orderBy(desc(ledgerEntries.id)).limit(200);
  }
}
