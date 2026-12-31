import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, Inject, NotFoundException, Param, ParseIntPipe, Patch, Post, Put, Query,
} from '@nestjs/common';
import { AuthService, normalizeEmail } from '../auth/auth.service';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsLatitude, IsLongitude, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { AuthUser, CurrentUser } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { addresses, favorites, items, ledgerEntries, stores, users } from '../db/schema';
import { publicStore } from '../catalog/catalog.controller';

class UpdateMeDto {
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) @IsEmail({}, { message: 'Enter a valid email' }) email?: string;
  @IsOptional() @IsIn(['en', 'ne']) language?: string;
}

class PasswordDto {
  @IsString() @MinLength(8, { message: 'Password needs at least 8 characters' }) @MaxLength(72) password: string;
  @IsOptional() @IsString() @MaxLength(72) current?: string;
}

class AddressDto {
  @IsOptional() @IsString() @MaxLength(30) label?: string;
  @IsString() @MaxLength(250) line: string;
  @IsLatitude() lat: number;
  @IsLongitude() lng: number;
  @IsOptional() @IsString() contactName?: string;
  @IsOptional() @IsString() contactPhone?: string;
}

@Controller('me')
export class UsersController {
  constructor(@Inject(DB) private readonly db: Database, private readonly auth: AuthService) {}

  private async view(user: typeof users.$inferSelect) {
    const { googleSub, ...rest } = user;
    return { ...rest, google: !!googleSub, hasPassword: await this.auth.hasPassword(user.id) };
  }

  @Get()
  async me(@CurrentUser() u: AuthUser) {
    const [user] = await this.db.select().from(users).where(eq(users.id, u.id));
    if (!user) throw new NotFoundException();
    return this.view(user);
  }

  /** A changed email is unproved until Google confirms it, and must not belong to another account. */
  @Patch()
  async update(@CurrentUser() u: AuthUser, @Body() dto: UpdateMeDto) {
    const set: Partial<typeof users.$inferInsert> = { name: dto.name, language: dto.language };
    if (dto.email !== undefined) {
      const email = normalizeEmail(dto.email);
      const [cur] = await this.db.select({ email: users.email }).from(users).where(eq(users.id, u.id));
      if (cur?.email !== email) {
        const [taken] = await this.db.select({ id: users.id }).from(users).where(and(eq(users.email, email), ne(users.id, u.id)));
        if (taken) throw new ConflictException('That email is already used by another account');
        set.email = email;
        set.emailVerified = false;
      }
    }
    const [user] = await this.db.update(users).set(set).where(eq(users.id, u.id)).returning();
    return this.view(user);
  }

  /** Deletes the signed-in account. Google Play and the App Store both require this inside the app. */
  @Delete()
  removeMe(@CurrentUser() u: AuthUser) {
    return this.auth.deleteAccount(u.id);
  }

  /** Just the saved ids, so every heart on a page can show its state from one request. */
  @Get('favorites/ids')
  async favoriteIds(@CurrentUser() u: AuthUser) {
    const rows = await this.db.select({ kind: favorites.kind, refId: favorites.refId }).from(favorites).where(eq(favorites.userId, u.id));
    return { stores: rows.filter((r) => r.kind === 'store').map((r) => r.refId), items: rows.filter((r) => r.kind === 'item').map((r) => r.refId) };
  }

  /** Saved stores and items, newest first. Closed-down stores and removed items are left out. */
  @Get('favorites')
  async favoritesList(@CurrentUser() u: AuthUser) {
    const rows = await this.db.select().from(favorites).where(eq(favorites.userId, u.id)).orderBy(desc(favorites.id));
    const storeIds = rows.filter((r) => r.kind === 'store').map((r) => r.refId);
    const itemIds = rows.filter((r) => r.kind === 'item').map((r) => r.refId);
    const savedStores = storeIds.length
      ? await this.db.select(publicStore).from(stores).where(and(inArray(stores.id, storeIds), eq(stores.status, 'approved')))
      : [];
    const savedItems = itemIds.length
      ? await this.db.select({ item: items, storeName: stores.name, storeOpen: stores.isOpen }).from(items)
        .innerJoin(stores, eq(stores.id, items.storeId))
        .where(and(inArray(items.id, itemIds), eq(items.available, true), eq(stores.status, 'approved')))
      : [];
    const order = (ids: number[]) => (a: { id: number }, b: { id: number }) => ids.indexOf(a.id) - ids.indexOf(b.id);
    return {
      stores: savedStores
        .map(({ ratingSum, ratingCount, ...s }) => ({ ...s, rating: ratingCount ? Math.round((ratingSum / ratingCount) * 10) / 10 : null }))
        .sort(order(storeIds)),
      items: savedItems.map(({ item, storeName, storeOpen }) => ({ ...item, storeName, storeOpen })).sort(order(itemIds)),
    };
  }

  @Put('favorites/:kind/:id')
  async addFavorite(@CurrentUser() u: AuthUser, @Param('kind') kind: string, @Param('id', ParseIntPipe) id: number) {
    if (kind !== 'store' && kind !== 'item') throw new NotFoundException();
    const [exists] = kind === 'store'
      ? await this.db.select({ id: stores.id }).from(stores).where(and(eq(stores.id, id), eq(stores.status, 'approved')))
      : await this.db.select({ id: items.id }).from(items).where(eq(items.id, id));
    if (!exists) throw new NotFoundException(kind === 'store' ? 'Store not found' : 'Item not found');
    const [{ n }] = await this.db.select({ n: sql<number>`count(*)::int` }).from(favorites).where(eq(favorites.userId, u.id));
    if (n >= 500) throw new BadRequestException('You can save up to 500 stores and items. Remove some first.');
    await this.db.insert(favorites).values({ userId: u.id, kind, refId: id }).onConflictDoNothing();
    return { ok: true };
  }

  @Delete('favorites/:kind/:id')
  async removeFavorite(@CurrentUser() u: AuthUser, @Param('kind') kind: string, @Param('id', ParseIntPipe) id: number) {
    await this.db.delete(favorites).where(and(eq(favorites.userId, u.id), eq(favorites.kind, kind), eq(favorites.refId, id)));
    return { ok: true };
  }

  @Post('password')
  password(@CurrentUser() u: AuthUser, @Body() dto: PasswordDto) {
    return this.auth.setPassword(u.id, dto.password, dto.current);
  }

  @Get('addresses')
  list(@CurrentUser() u: AuthUser) {
    return this.db.select().from(addresses).where(eq(addresses.userId, u.id)).orderBy(desc(addresses.id));
  }

  @Post('addresses')
  async add(@CurrentUser() u: AuthUser, @Body() dto: AddressDto) {
    const [a] = await this.db.insert(addresses).values({ ...dto, userId: u.id }).returning();
    return a;
  }

  @Delete('addresses/:id')
  async remove(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    await this.db.delete(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, u.id)));
    return { ok: true };
  }

  /** Wallet balance plus the latest movements. */
  @Get('wallet')
  async wallet(@CurrentUser() u: AuthUser, @Query('limit') limit = '30') {
    const [user] = await this.db.select({ balance: users.walletBalance }).from(users).where(eq(users.id, u.id));
    const history = await this.db
      .select()
      .from(ledgerEntries)
      .where(eq(ledgerEntries.account, `wallet:${u.id}`))
      .orderBy(desc(ledgerEntries.id))
      .limit(Math.min(Number(limit) || 30, 100));
    return { balance: user?.balance ?? 0, history };
  }
}
