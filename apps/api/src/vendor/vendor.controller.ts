import { PartialType } from '@nestjs/swagger';
import {
  BadRequestException, Body, Controller, Delete, ExecutionContext, Get, Inject, createParamDecorator, NotFoundException, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsInt, IsLatitude, IsLongitude, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { categories, items, modules, orderItems, orders, orderStatus, stores, zones as zonesTable } from '../db/schema';
import { ZonesService } from '../zones/zones.service';

/** Which of the owner's stores a request is for: ?store= (an id or "all"), else the X-Store-Id header. */
const StoreChoice = createParamDecorator((_: unknown, ctx: ExecutionContext): string | undefined => {
  const req = ctx.switchToHttp().getRequest<{ query: Record<string, unknown>; headers: Record<string, unknown> }>();
  const v = req.query?.store ?? req.headers?.['x-store-id'];
  return typeof v === 'string' && v ? v : undefined;
});
import { OrdersService } from '../orders/orders.service';
import { OtpDto, ReasonDto } from '../orders/orders.dto';

class ApplyStoreDto {
  @IsString() @MaxLength(40) module: string;
  @IsString() @MaxLength(120) name: string;
  @IsString() @MaxLength(250) address: string;
  @IsLatitude() lat: number;
  @IsLongitude() lng: number;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsString() @MaxLength(20) panVat?: string;
}

class UpdateStoreDto {
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsBoolean() isOpen?: boolean;
  @IsOptional() @IsInt() @Min(0) minOrder?: number;
  @IsOptional() @IsInt() @Min(0) @Max(180) prepMinutes?: number;
  @IsOptional() @IsInt() @Min(0) packagingFee?: number;
  @IsOptional() @Matches(/^(\/uploads\/[\w.-]+|https:\/\/[^\s()'"]+)$/, { message: 'Upload the picture again' }) logoUrl?: string;
  @IsOptional() @Matches(/^(\/uploads\/[\w.-]+|https:\/\/[^\s()'"]+)$/, { message: 'Upload the picture again' }) coverUrl?: string;
}

class CategoryDto {
  @IsString() @MaxLength(80) name: string;
  @IsOptional() @IsInt() sortOrder?: number;
}

class PricedOptionDto {
  @IsString() @MaxLength(60) name: string;
  @IsInt() @Min(0) price: number;
}

class SpecDto {
  @IsString() @MaxLength(40) label: string;
  @IsString() @MaxLength(120) value: string;
}

class DetailsDto {
  @IsOptional() @IsString() @MaxLength(80) brand?: string;
  @IsOptional() @IsString() @MaxLength(80) unit?: string;
  @IsOptional() @IsString() @MaxLength(80) origin?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(8) @IsString({ each: true }) @MaxLength(120, { each: true }) highlights?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => SpecDto) specs?: SpecDto[];
  @IsOptional() @IsBoolean() rx?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(999) minQty?: number;
  @IsOptional() @IsInt() @Min(10) @Max(1440) durationMin?: number;
}

class ItemDto {
  @IsString() @MaxLength(120) name: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsInt() categoryId?: number;
  @IsOptional() @Matches(/^(\/uploads\/[\w.-]+|https:\/\/[^\s()'"]+)$/, { message: 'Upload the picture again' }) imageUrl?: string;
  /** Up to 7 more photos for the product page gallery. */
  @IsOptional() @IsArray() @ArrayMaxSize(7) @Matches(/^(\/uploads\/[\w.-]+|https:\/\/[^\s()'"]+)$/, { each: true, message: 'Upload the extra pictures again' }) images?: string[];
  @IsInt() @Min(0) price: number;
  @IsOptional() @IsInt() @Min(0) discountPrice?: number | null;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PricedOptionDto) variations?: PricedOptionDto[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PricedOptionDto) addons?: PricedOptionDto[];
  @IsOptional() @IsInt() @Min(0) stock?: number | null;
  @IsOptional() @IsBoolean() isVeg?: boolean;
  @IsOptional() @IsBoolean() available?: boolean;
  @IsOptional() @ValidateNested() @Type(() => DetailsDto) details?: DetailsDto;
}

/** Same rules as ItemDto with every field optional, so edits are validated and unknown fields are dropped. */
class UpdateItemDto extends PartialType(ItemDto) {}

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80) || 'store';

@Controller('vendor')
export class VendorController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly zones: ZonesService,
    private readonly orders: OrdersService,
  ) {}

  /** Any logged-in user can apply to open a store. Admin approval turns them into a vendor. */
  @Post('apply')
  async apply(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined, @Body() dto: ApplyStoreDto) {
    const [module] = await this.db.select().from(modules).where(eq(modules.slug, dto.module));
    if (!module || (module.kind !== 'goods' && module.kind !== 'booking')) throw new BadRequestException('Unknown store type');
    const zone = await this.zones.requireZone(dto.lat, dto.lng);
    const [existing] = await this.db.select().from(stores).where(eq(stores.ownerId, u.id));
    if (existing) throw new BadRequestException('You already have a store');
    const slug = `${slugify(dto.name)}-${Date.now().toString(36)}`;
    const [store] = await this.db.insert(stores).values({
      ownerId: u.id, moduleId: module.id, zoneId: zone.id, name: dto.name, slug, address: dto.address,
      lat: dto.lat, lng: dto.lng, phone: dto.phone ?? null, panVat: dto.panVat ?? null,
      // Service providers do the visit themselves; no rider is sent.
      selfDelivery: module.kind === 'booking',
    }).returning();
    return store;
  }

  @Get('store')
  async store(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined) {
    return this.myStore(u.id, sid);
  }

  /** Every store this owner runs, for the store switcher. */
  @Get('stores')
  async myStores(@CurrentUser() u: AuthUser) {
    return this.db.select({ id: stores.id, name: stores.name, address: stores.address, status: stores.status, isOpen: stores.isOpen, city: zonesTable.city, moduleId: stores.moduleId, selfDelivery: stores.selfDelivery })
      .from(stores).innerJoin(zonesTable, eq(zonesTable.id, stores.zoneId)).where(eq(stores.ownerId, u.id)).orderBy(zonesTable.city, stores.name);
  }

  @Roles('vendor')
  @Patch('store')
  async updateStore(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined, @Body() dto: UpdateStoreDto) {
    const s = await this.myStore(u.id, sid);
    const [store] = await this.db.update(stores).set(dto).where(eq(stores.id, s.id)).returning();
    return store;
  }

  @Roles('vendor')
  @Get('categories')
  async categories(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined) {
    const s = await this.myStore(u.id, sid);
    return this.db.select().from(categories).where(eq(categories.storeId, s.id));
  }

  @Roles('vendor')
  @Post('categories')
  async addCategory(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined, @Body() dto: CategoryDto) {
    const s = await this.myStore(u.id, sid);
    const [c] = await this.db.insert(categories).values({ ...dto, storeId: s.id }).returning();
    return c;
  }

  @Roles('vendor')
  @Get('items')
  async items(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined) {
    const s = await this.myStore(u.id, sid);
    return this.db.select().from(items).where(eq(items.storeId, s.id)).orderBy(desc(items.id));
  }

  @Roles('vendor')
  @Post('items')
  async addItem(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined, @Body() dto: ItemDto) {
    const s = await this.myStore(u.id, sid);
    await this.checkCategory(s.id, dto.categoryId);
    const [i] = await this.db.insert(items).values({ ...dto, storeId: s.id }).returning();
    return i;
  }

  @Roles('vendor')
  @Patch('items/:id')
  async updateItem(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateItemDto) {
    const s = await this.myStore(u.id, sid);
    await this.checkCategory(s.id, dto.categoryId);
    const [i] = await this.db.update(items).set(dto).where(and(eq(items.id, id), eq(items.storeId, s.id))).returning();
    if (!i) throw new NotFoundException('Item not found');
    return i;
  }

  @Roles('vendor')
  @Delete('items/:id')
  async hideItem(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined, @Param('id', ParseIntPipe) id: number) {
    // Items are hidden, not deleted, so old orders keep their history.
    const s = await this.myStore(u.id, sid);
    await this.db.update(items).set({ available: false }).where(and(eq(items.id, id), eq(items.storeId, s.id)));
    return { ok: true };
  }

  @Roles('vendor')
  @Get('orders')
  async orders_(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined, @Query('status') status?: string) {
    const ids = await this.scope(u.id, sid);
    const known = orderStatus.enumValues as readonly string[];
    const asked = status ? status.split(',').filter((x) => known.includes(x)) : undefined;
    if (asked && !asked.length) return [];
    const statuses = asked as (typeof orders.$inferSelect)['status'][] | undefined;
    const rows = await this.db
      .select()
      .from(orders)
      .where(and(inArray(orders.storeId, ids), statuses ? inArray(orders.status, statuses) : undefined))
      .orderBy(desc(orders.id))
      .limit(100);
    const orderIds = rows.map((r) => r.id);
    const lines = orderIds.length ? await this.db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)) : [];
    const names = new Map((await this.db.select({ id: stores.id, name: stores.name, city: zonesTable.city, selfDelivery: stores.selfDelivery }).from(stores).innerJoin(zonesTable, eq(zonesTable.id, stores.zoneId)).where(inArray(stores.id, ids))).map((x) => [x.id, x]));
    return rows.map(({ deliveryOtp: _d, pickupOtp: _p, ...o }) => ({ ...o, store: names.get(o.storeId!) ?? null, items: lines.filter((l) => l.orderId === o.id) }));
  }

  /**
   * Today's numbers (Nepal time) and the last 7 days of sales for the store dashboard.
   * Sales are item totals of delivered orders, before commission.
   */
  @Roles('vendor')
  @Get('summary')
  async summary(@CurrentUser() u: AuthUser, @StoreChoice() sid: string | undefined) {
    const ids = await this.scope(u.id, sid);
    const balance = (await this.db.select({ b: sql<number>`coalesce(sum(${stores.balance}), 0)::bigint` }).from(stores).where(inArray(stores.id, ids)))[0].b;
    const NPT = 345 * 60_000;
    const now = Date.now();
    const dayStart = (offset: number) => {
      const local = new Date(now + NPT);
      local.setUTCHours(0, 0, 0, 0);
      return new Date(local.getTime() - NPT - offset * 86_400_000);
    };
    const since = dayStart(6);
    const rows = await this.db.select({ status: orders.status, subtotal: orders.subtotal, createdAt: orders.createdAt })
      .from(orders).where(and(inArray(orders.storeId, ids), gte(orders.createdAt, since)));
    const today = dayStart(0).getTime();
    const todayRows = rows.filter((r) => r.createdAt.getTime() >= today);
    const sales = (list: typeof rows) => list.filter((r) => r.status === 'delivered').reduce((t, r) => t + r.subtotal, 0);
    const days = Array.from({ length: 7 }, (_, i) => {
      const from = dayStart(6 - i).getTime();
      const to = from + 86_400_000;
      const list = rows.filter((r) => r.createdAt.getTime() >= from && r.createdAt.getTime() < to);
      return { date: new Date(from + NPT).toISOString().slice(0, 10), orders: list.length, sales: sales(list) };
    });
    const top = await this.db.select({ name: orderItems.name, qty: sql<number>`sum(${orderItems.quantity})::int` })
      .from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(inArray(orders.storeId, ids), eq(orders.status, 'delivered'), gte(orders.createdAt, since)))
      .groupBy(orderItems.name).orderBy(desc(sql`sum(${orderItems.quantity})`)).limit(5);
    return {
      today: {
        orders: todayRows.length,
        delivered: todayRows.filter((r) => r.status === 'delivered').length,
        cancelled: todayRows.filter((r) => r.status === 'cancelled' || r.status === 'rejected').length,
        sales: sales(todayRows),
      },
      week: { orders: rows.length, sales: sales(rows) },
      days,
      topItems: top,
      balance: Number(balance),
    };
  }

  @Roles('vendor')
  @Post('orders/:id/deliver')
  deliver(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: OtpDto) {
    return this.orders.vendorDeliver(u.id, id, dto.otp);
  }

  @Roles('vendor')
  @Post('orders/:id/:action')
  act(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('action') action: 'accept' | 'reject' | 'preparing' | 'ready',
    @Body() dto: ReasonDto,
  ) {
    if (!['accept', 'reject', 'preparing', 'ready'].includes(action)) throw new NotFoundException();
    return this.orders.vendorAction(u.id, id, action, dto.reason);
  }

  /** The store the request is for: the one named in the X-Store-Id header, else the owner's first store. */
  private async myStore(userId: number, sid?: string) {
    const id = sid && /^\d+$/.test(sid) ? Number(sid) : null;
    const [s] = await this.db.select().from(stores)
      .where(id ? and(eq(stores.ownerId, userId), eq(stores.id, id)) : eq(stores.ownerId, userId))
      .orderBy(stores.id).limit(1);
    if (!s) throw new NotFoundException(id ? 'That store is not yours' : 'You have no store yet');
    return s;
  }

  /** Store ids a request covers: every store the owner has when the header says "all". */
  private async scope(userId: number, sid?: string): Promise<number[]> {
    if (sid === 'all') {
      const mine = await this.db.select({ id: stores.id }).from(stores).where(eq(stores.ownerId, userId));
      if (!mine.length) throw new NotFoundException('You have no store yet');
      return mine.map((m) => m.id);
    }
    return [(await this.myStore(userId, sid)).id];
  }

  private async checkCategory(storeId: number, categoryId?: number) {
    if (!categoryId) return;
    const [c] = await this.db.select().from(categories).where(and(eq(categories.id, categoryId), eq(categories.storeId, storeId)));
    if (!c) throw new BadRequestException('Category not found');
  }
}
