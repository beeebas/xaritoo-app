import {
  BadRequestException, Body, Controller, Delete, Get, Inject, NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsISO8601, IsLatitude, IsLongitude, IsOptional, IsString, Matches, Max, MaxLength,
  Min, MinLength, IsEmail, ValidateNested,
} from 'class-validator';
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { Public, Roles } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { adRequests, coupons, itemReviews, items, modules, promotions, stores, users, zones } from '../db/schema';
import { HOME_LAYOUT_VERSION, HomeLayout, SECTION_KINDS, SectionKind, SettingsService } from '../settings/settings.service';
import { ZonesService } from '../zones/zones.service';

export const PLACEMENTS = ['hero', 'side', 'strip', 'module', 'store'] as const;
const COLOR = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
/** Links are site paths or https addresses; no javascript: or data: links can be saved. */
const LINK = /^(\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;
const IMAGE = /^(\/uploads\/[\w.-]+|https:\/\/[^\s]+)$/;

class PromotionDto {
  @IsIn(PLACEMENTS) placement: (typeof PLACEMENTS)[number];
  @IsString() @MaxLength(90) title: string;
  @IsOptional() @IsString() @MaxLength(200) subtitle?: string;
  @IsOptional() @IsString() @MaxLength(30) ctaLabel?: string;
  @IsOptional() @Matches(LINK, { message: 'Link must start with / or https://' }) @MaxLength(500) linkUrl?: string;
  @IsOptional() @Matches(IMAGE, { message: 'Image must be an uploaded file or an https:// address' }) @MaxLength(500) imageUrl?: string;
  @IsOptional() @Matches(COLOR, { message: 'Colours look like #FA812F' }) bgColor?: string;
  @IsOptional() @Matches(COLOR, { message: 'Colours look like #FA812F' }) textColor?: string;
  @IsOptional() @IsString() @MaxLength(80) sponsor?: string;
  @IsOptional() @IsString() @MaxLength(40) module?: string;
  @IsOptional() @IsInt() storeId?: number;
  @IsOptional() @Type(() => Date) startsAt?: Date;
  @IsOptional() @Type(() => Date) endsAt?: Date;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsInt() sortOrder?: number;
}
class PromotionUpdateDto extends PartialType(PromotionDto) {}

export const AD_PRODUCTS = ['home-banner', 'side-tiles', 'sponsored-store', 'service-spotlight', 'wide-strip'] as const;
class AdRequestDto {
  @IsString() @MinLength(2) @MaxLength(120) company: string;
  @IsString() @MinLength(2) @MaxLength(80) contactName: string;
  @Matches(/^\+?[0-9 -]{7,16}$/, { message: 'Enter a phone number like 98XXXXXXXX' }) phone: string;
  @IsOptional() @IsEmail({}, { message: 'Enter a valid email' }) @MaxLength(120) email?: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
  @IsArray() @ArrayMaxSize(5) @IsIn(AD_PRODUCTS, { each: true }) placements: string[];
  @IsOptional() @IsString() @MaxLength(40) budget?: string;
  @IsOptional() @IsString() @MaxLength(1000) message?: string;
  /** Hidden field; people leave it empty, bots fill it. */
  @IsOptional() @IsString() @MaxLength(200) site?: string;
}
class AdRequestUpdateDto {
  @IsOptional() @IsIn(['new', 'contacted', 'won', 'lost']) status?: string;
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

class SectionDto {
  @IsString() @Matches(/^[a-z0-9-]{1,30}$/) id: string;
  @IsIn(SECTION_KINDS) kind: SectionKind;
  @IsString() @MaxLength(60) title: string;
  @IsOptional() @IsString() @MaxLength(140) subtitle?: string;
  @IsOptional() @IsString() @MaxLength(40) module?: string;
  @IsOptional() @IsInt() @Min(1) @Max(48) limit?: number;
  @IsOptional() @IsISO8601() endsAt?: string;
  @IsBoolean() active: boolean;
}
class AnnouncementDto {
  @IsBoolean() active: boolean;
  @IsString() @MaxLength(200) text: string;
  @IsString() @MaxLength(500) linkUrl: string;
}
class HomeDto {
  @ValidateNested() @Type(() => AnnouncementDto) announcement: AnnouncementDto;
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => SectionDto) sections: SectionDto[];
}
class HideDto {
  @IsBoolean() hidden: boolean;
}
class ViewsDto {
  @IsArray() @ArrayMaxSize(30) @IsInt({ each: true }) ids: number[];
}
class GeoQuery {
  @Type(() => Number) @IsLatitude() lat: number;
  @Type(() => Number) @IsLongitude() lng: number;
}

const publicModule = {
  id: modules.id, slug: modules.slug, name: modules.name, kind: modules.kind, active: modules.active,
  comingSoon: modules.comingSoon, tagline: modules.tagline, icon: modules.icon, color: modules.color, sortOrder: modules.sortOrder,
};

@Controller()
export class ContentController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly settings: SettingsService,
    private readonly zones: ZonesService,
  ) {}

  private running() {
    const now = new Date();
    return and(
      eq(promotions.active, true),
      or(isNull(promotions.startsAt), lte(promotions.startsAt, now)),
      or(isNull(promotions.endsAt), gt(promotions.endsAt, now)),
    );
  }

  /** Modules customers can see: live ones, and switched-off ones the owner marked as coming soon. */
  @Public()
  @Get('modules')
  publicModules() {
    return this.db.select(publicModule).from(modules)
      .where(or(eq(modules.active, true), eq(modules.comingSoon, true)))
      .orderBy(asc(modules.sortOrder));
  }

  /**
   * Everything the home page (or a module page with ?module=) needs to draw itself:
   * section order, announcement, modules, and the banners and ads running now.
   */
  @Public()
  @Get('home')
  async home(@Query('module') moduleSlug?: string) {
    const [home, business, mods] = await Promise.all([
      this.settings.get('home'), this.settings.get('business'), this.publicModules(),
    ]);
    const cols = {
      id: promotions.id, placement: promotions.placement, title: promotions.title, subtitle: promotions.subtitle,
      ctaLabel: promotions.ctaLabel, linkUrl: promotions.linkUrl, imageUrl: promotions.imageUrl, bgColor: promotions.bgColor,
      textColor: promotions.textColor, sponsored: sql<boolean>`${promotions.sponsor} IS NOT NULL AND ${promotions.sponsor} <> ''`,
      storeId: promotions.storeId,
    };
    let promos;
    let module = null as (typeof mods)[number] | null;
    if (moduleSlug) {
      module = mods.find((m) => m.slug === moduleSlug) ?? null;
      if (!module) throw new NotFoundException('Unknown service');
      promos = await this.db.select(cols).from(promotions)
        .where(and(this.running(), eq(promotions.placement, 'module'), eq(promotions.moduleId, module.id)))
        .orderBy(asc(promotions.sortOrder), desc(promotions.id)).limit(10);
    } else {
      promos = await this.db.select(cols).from(promotions)
        .where(and(this.running(), inArray(promotions.placement, ['hero', 'side', 'strip'])))
        .orderBy(asc(promotions.sortOrder), desc(promotions.id)).limit(30);
    }
    const group = (p: string) => promos.filter((x) => x.placement === p);
    return {
      business: { name: business.name, logoUrl: business.logoUrl },
      announcement: home.announcement,
      sections: moduleSlug ? [] : home.sections.filter((s) => s.active),
      modules: mods,
      module,
      promotions: { hero: group('hero'), side: group('side'), strip: group('strip'), module: group('module') },
    };
  }

  /** Counts banner views. The page sends the ids it actually showed, once per visit. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('promotions/views')
  async views(@Body() dto: ViewsDto) {
    const ids = [...new Set(dto.ids)];
    if (ids.length) await this.db.update(promotions).set({ views: sql`${promotions.views} + 1` }).where(and(inArray(promotions.id, ids), this.running()));
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('promotions/:id/click')
  async click(@Param('id', ParseIntPipe) id: number) {
    await this.db.update(promotions).set({ clicks: sql`${promotions.clicks} + 1` }).where(and(eq(promotions.id, id), this.running()));
    return { ok: true };
  }

  /** Discounted items from open-for-business stores in the customer's zone, biggest saving first, plus public coupons. */
  @Public()
  @Get('deals')
  async deals(@Query() q: GeoQuery) {
    const zone = await this.zones.requireZone(q.lat, q.lng);
    const live = await this.db.select({ id: modules.id }).from(modules).where(eq(modules.active, true));
    const zoneStores = live.length
      ? await this.db.select({ id: stores.id, name: stores.name, isOpen: stores.isOpen }).from(stores)
        .where(and(eq(stores.zoneId, zone.id), eq(stores.status, 'approved'), inArray(stores.moduleId, live.map((m) => m.id))))
      : [];
    const byId = new Map(zoneStores.map((s) => [s.id, s]));
    const rows = zoneStores.length
      ? await this.db.select().from(items).where(and(
        inArray(items.storeId, [...byId.keys()]), eq(items.available, true), isNotNull(items.discountPrice),
        lt(items.discountPrice, items.price), gt(items.price, 0),
      )).limit(400)
      : [];
    const deals = rows
      .map((i) => ({ ...i, storeName: byId.get(i.storeId)!.name, storeOpen: byId.get(i.storeId)!.isOpen, percentOff: Math.round((1 - i.discountPrice! / i.price) * 100) }))
      .sort((a, b) => b.percentOff - a.percentOff)
      .slice(0, 60);
    const now = new Date();
    const codes = await this.db.select({
      code: coupons.code, title: coupons.title, type: coupons.type, value: coupons.value, maxDiscount: coupons.maxDiscount,
      minOrder: coupons.minOrder, firstOrderOnly: coupons.firstOrderOnly, endsAt: coupons.endsAt, module: modules.name,
    }).from(coupons).leftJoin(modules, eq(modules.id, coupons.moduleId)).where(and(
      eq(coupons.active, true), eq(coupons.showPublic, true), isNull(coupons.storeId),
      or(isNull(coupons.startsAt), lte(coupons.startsAt, now)), or(isNull(coupons.endsAt), gt(coupons.endsAt, now)),
    )).orderBy(desc(coupons.id)).limit(20);
    return { items: deals, coupons: codes };
  }

  // ---------- Admin ----------

  /** Latest product reviews for moderation. */
  @Roles('admin')
  @Get('admin/reviews')
  async adminReviews(@Query('hidden') hidden?: string) {
    return this.db.select({
      id: itemReviews.id, rating: itemReviews.rating, comment: itemReviews.comment, hidden: itemReviews.hidden, createdAt: itemReviews.createdAt,
      item: items.name, itemId: items.id, store: stores.name, customer: users.name, orderId: itemReviews.orderId,
    }).from(itemReviews).innerJoin(items, eq(items.id, itemReviews.itemId)).innerJoin(stores, eq(stores.id, items.storeId))
      .innerJoin(users, eq(users.id, itemReviews.userId))
      .where(hidden === 'true' ? eq(itemReviews.hidden, true) : hidden === 'false' ? eq(itemReviews.hidden, false) : undefined)
      .orderBy(desc(itemReviews.id)).limit(200);
  }

  /** Hiding a review takes it off the product page and out of the product's rating; showing it puts it back. */
  @Roles('admin')
  @Patch('admin/reviews/:id')
  async moderate(@Param('id', ParseIntPipe) id: number, @Body() dto: HideDto) {
    return this.db.transaction(async (tx) => {
      const [r] = await tx.select().from(itemReviews).where(eq(itemReviews.id, id));
      if (!r) throw new NotFoundException();
      if (r.hidden === dto.hidden) return r;
      const sign = dto.hidden ? -1 : 1;
      await tx.update(items).set({
        ratingSum: sql`${items.ratingSum} + ${sign * r.rating}`, ratingCount: sql`${items.ratingCount} + ${sign}`,
      }).where(eq(items.id, r.itemId));
      const [u] = await tx.update(itemReviews).set({ hidden: dto.hidden }).where(eq(itemReviews.id, id)).returning();
      return u;
    });
  }

  @Roles('admin')
  @Get('admin/home')
  adminHome() {
    return this.settings.get('home');
  }

  @Roles('admin')
  @Put('admin/home')
  async saveHome(@Body() dto: HomeDto) {
    const ids = dto.sections.map((s) => s.id);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Each section needs its own id');
    if (dto.announcement.linkUrl && !LINK.test(dto.announcement.linkUrl)) throw new BadRequestException('Link must start with / or https://');
    const slugs = new Set((await this.db.select({ slug: modules.slug }).from(modules)).map((m) => m.slug));
    for (const s of dto.sections) if (s.module && !slugs.has(s.module)) throw new BadRequestException(`Unknown service "${s.module}"`);
    const value: HomeLayout = { announcement: { ...dto.announcement }, sections: dto.sections.map((s) => ({ ...s })), version: HOME_LAYOUT_VERSION };
    await this.settings.replace('home', value);
    return this.settings.get('home');
  }

  @Roles('admin')
  @Get('admin/promotions')
  async adminPromotions() {
    const rows = await this.db.select({ p: promotions, module: modules.slug, store: stores.name }).from(promotions)
      .leftJoin(modules, eq(modules.id, promotions.moduleId)).leftJoin(stores, eq(stores.id, promotions.storeId))
      .orderBy(asc(promotions.placement), asc(promotions.sortOrder), desc(promotions.id));
    const now = Date.now();
    return rows.map(({ p, module, store }) => ({
      ...p, module, store,
      state: !p.active ? 'off' : p.startsAt && p.startsAt.getTime() > now ? 'scheduled' : p.endsAt && p.endsAt.getTime() <= now ? 'ended' : 'running',
      ctr: p.views ? Math.round((p.clicks / p.views) * 1000) / 10 : null,
    }));
  }

  private async resolve(dto: Partial<PromotionDto>) {
    const { module, ...rest } = dto;
    const out: Partial<typeof promotions.$inferInsert> = { ...rest };
    if (module !== undefined) {
      if (!module) out.moduleId = null;
      else {
        const [m] = await this.db.select().from(modules).where(eq(modules.slug, module));
        if (!m) throw new BadRequestException('Unknown service');
        out.moduleId = m.id;
      }
    }
    if (dto.storeId) {
      const [s] = await this.db.select({ id: stores.id }).from(stores).where(eq(stores.id, dto.storeId));
      if (!s) throw new BadRequestException('Unknown store');
    }
    if (dto.startsAt && dto.endsAt && dto.endsAt <= dto.startsAt) throw new BadRequestException('End must be after start');
    return out;
  }

  @Roles('admin')
  @Post('admin/promotions')
  async createPromotion(@Body() dto: PromotionDto) {
    const values = await this.resolve(dto);
    if (dto.placement === 'module' && !values.moduleId) throw new BadRequestException('Choose which service page this banner is for');
    if (dto.placement === 'store' && !dto.storeId) throw new BadRequestException('Choose the store to promote');
    const [p] = await this.db.insert(promotions).values(values as typeof promotions.$inferInsert).returning();
    return p;
  }

  @Roles('admin')
  @Patch('admin/promotions/:id')
  async updatePromotion(@Param('id', ParseIntPipe) id: number, @Body() dto: PromotionUpdateDto) {
    const [cur] = await this.db.select().from(promotions).where(eq(promotions.id, id));
    if (!cur) throw new NotFoundException();
    const values = await this.resolve(dto);
    const next = { ...cur, ...values };
    if (next.placement === 'module' && !next.moduleId) throw new BadRequestException('Choose which service page this banner is for');
    if (next.placement === 'store' && !next.storeId) throw new BadRequestException('Choose the store to promote');
    if (next.startsAt && next.endsAt && next.endsAt <= next.startsAt) throw new BadRequestException('End must be after start');
    const [p] = await this.db.update(promotions).set(values).where(eq(promotions.id, id)).returning();
    return p;
  }

  @Roles('admin')
  @Delete('admin/promotions/:id')
  async deletePromotion(@Param('id', ParseIntPipe) id: number) {
    const [p] = await this.db.delete(promotions).where(eq(promotions.id, id)).returning({ id: promotions.id });
    if (!p) throw new NotFoundException();
    return { ok: true };
  }

  /** Public: a business asks to advertise. */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('ad-requests')
  async requestAds(@Body() dto: AdRequestDto) {
    if (dto.site) return { ok: true }; // filled by a bot
    const { site: _s, ...rest } = dto;
    await this.db.insert(adRequests).values({ ...rest, email: rest.email || null, website: rest.website || null });
    return { ok: true };
  }

  /** Public: real numbers for the Advertise page. */
  @Public()
  @Get('advertise/reach')
  async reach() {
    const [{ storesN }] = await this.db.select({ storesN: sql<number>`count(*)::int` }).from(stores).where(and(eq(stores.status, 'approved'), eq(stores.isDemo, false)));
    const [{ citiesN }] = await this.db.select({ citiesN: sql<number>`count(*)::int` }).from(zones).where(eq(zones.active, true));
    const [{ servicesN }] = await this.db.select({ servicesN: sql<number>`count(*)::int` }).from(modules).where(eq(modules.active, true));
    return { stores: storesN, cities: citiesN, services: servicesN };
  }

  @Roles('admin')
  @Get('admin/ad-requests')
  listAdRequests() {
    return this.db.select().from(adRequests).orderBy(desc(adRequests.id)).limit(300);
  }

  @Roles('admin')
  @Patch('admin/ad-requests/:id')
  async updateAdRequest(@Param('id', ParseIntPipe) id: number, @Body() dto: AdRequestUpdateDto) {
    const [row] = await this.db.update(adRequests).set(dto).where(eq(adRequests.id, id)).returning();
    if (!row) throw new NotFoundException('Request not found');
    return row;
  }
}
