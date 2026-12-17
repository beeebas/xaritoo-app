import {
  Body, Controller, Delete, Get, Inject, NotFoundException, Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { IsEmail, IsIn, IsLatitude, IsLongitude, IsOptional, IsString, MaxLength } from 'class-validator';
import { and, desc, eq } from 'drizzle-orm';
import { AuthUser, CurrentUser } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { addresses, ledgerEntries, users } from '../db/schema';

class UpdateMeDto {
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsIn(['en', 'ne']) language?: string;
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
  constructor(@Inject(DB) private readonly db: Database) {}

  @Get()
  async me(@CurrentUser() u: AuthUser) {
    const [user] = await this.db.select().from(users).where(eq(users.id, u.id));
    if (!user) throw new NotFoundException();
    return user;
  }

  @Patch()
  async update(@CurrentUser() u: AuthUser, @Body() dto: UpdateMeDto) {
    const [user] = await this.db.update(users).set(dto).where(eq(users.id, u.id)).returning();
    return user;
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
