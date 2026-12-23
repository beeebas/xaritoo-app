import { BadRequestException, Body, Controller, Delete, Get, Inject, NotFoundException, OnModuleInit, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { PartialType } from '@nestjs/swagger';
import { IsDateString, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { and, asc, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { outreachLog, outreachTemplates, prospects, settings } from '../db/schema';
import { MailerService } from './mailer.service';
import { SEED_PROSPECTS, SEED_TEMPLATES } from './outreach.seed';

const STATUSES = ['new', 'contacted', 'replied', 'meeting', 'won', 'lost', 'do_not_contact'] as const;
/** Cold outreach stays personal: at most this many emails a day across the team. */
const DAILY_EMAIL_LIMIT = Number(process.env.OUTREACH_DAILY_LIMIT ?? 40);
const FOOTER = '\n\n--\nXaritoo, Nepal | xaritoo.com\nIf you would rather not hear from us, reply "stop" and we will not email you again.';

class ProspectDto {
  @IsString() @MinLength(2) @MaxLength(120) company: string;
  @IsOptional() @IsString() @MaxLength(80) sector?: string;
  @IsOptional() @IsString() @MaxLength(80) contactName?: string;
  @IsOptional() @IsEmail({}, { message: 'Enter a valid email' }) email?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsString() @MaxLength(200) website?: string;
  @IsOptional() @IsString() @MaxLength(60) placement?: string;
  @IsOptional() @IsIn(['High', 'Medium', 'Low']) priority?: string;
  @IsOptional() @IsIn(STATUSES) status?: string;
  @IsOptional() @IsString() @MaxLength(200) nextStep?: string;
  @IsOptional() @IsDateString() nextDate?: string | null;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
class ProspectUpdateDto extends PartialType(ProspectDto) {}
class EmailDto {
  @IsString() @MinLength(3) @MaxLength(200) subject: string;
  @IsString() @MinLength(10) @MaxLength(5000) body: string;
}
class LogDto {
  @IsIn(['whatsapp', 'call', 'note', 'email']) channel: string;
  @IsOptional() @IsString() @MaxLength(5000) body?: string;
}
class TemplateDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @IsIn(['email', 'whatsapp']) channel: string;
  @IsOptional() @IsString() @MaxLength(200) subject?: string;
  @IsString() @MinLength(5) @MaxLength(5000) body: string;
}

@Roles('admin')
@Controller('admin/outreach')
export class OutreachController implements OnModuleInit {
  constructor(@Inject(DB) private readonly db: Database, private readonly mailer: MailerService) {}

  /** Loads the starting list and templates once. */
  async onModuleInit() {
    try {
      const [done] = await this.db.select().from(settings).where(eq(settings.key, 'outreach.seeded'));
      if (done) return;
      await this.db.insert(prospects).values(SEED_PROSPECTS.map((p) => ({ ...p, website: p.website ?? null, phone: p.phone ?? null, notes: p.notes ?? null })));
      await this.db.insert(outreachTemplates).values(SEED_TEMPLATES.map((t, i) => ({ ...t, subject: t.subject ?? null, sortOrder: i })));
      await this.db.insert(settings).values({ key: 'outreach.seeded', value: true }).onConflictDoNothing();
    } catch { /* tables not migrated yet (tests create them later) */ }
  }

  @Get('config')
  async config() {
    const [{ n }] = await this.db.select({ n: sql<number>`count(*)::int` }).from(outreachLog)
      .where(and(eq(outreachLog.channel, 'email'), eq(outreachLog.result, 'sent'), gte(outreachLog.createdAt, sql`now() - interval '1 day'`)));
    return { emailReady: this.mailer.ready, from: this.mailer.from, sentToday: n, dailyLimit: DAILY_EMAIL_LIMIT };
  }

  @Get()
  async list(@Query('q') q?: string, @Query('view') view?: string) {
    const today = new Date().toISOString().slice(0, 10);
    const conds = [];
    if (q) conds.push(or(ilike(prospects.company, `%${q}%`), ilike(prospects.sector, `%${q}%`), ilike(prospects.contactName, `%${q}%`)));
    if (view === 'due') conds.push(lte(prospects.nextDate, today), sql`${prospects.status} not in ('won','lost','do_not_contact')`);
    else if (view === 'open') conds.push(sql`${prospects.status} not in ('won','lost','do_not_contact')`);
    else if (view && (STATUSES as readonly string[]).includes(view)) conds.push(eq(prospects.status, view));
    const rows = await this.db.select().from(prospects).where(conds.length ? and(...conds) : undefined)
      .orderBy(sql`case ${prospects.priority} when 'High' then 0 when 'Medium' then 1 else 2 end`, asc(prospects.nextDate), desc(prospects.id)).limit(500);
    const last = await this.db.execute<{ prospect_id: number; at: string; channel: string }>(sql`select distinct on (prospect_id) prospect_id, created_at as at, channel from outreach_log order by prospect_id, id desc`);
    const byId = new Map((last.rows ?? last as unknown as { prospect_id: number; at: string; channel: string }[]).map((r) => [r.prospect_id, r]));
    return rows.map((p) => ({ ...p, lastContact: byId.get(p.id) ?? null }));
  }

  @Post()
  async create(@Body() dto: ProspectDto) {
    const [row] = await this.db.insert(prospects).values({ ...dto, nextDate: dto.nextDate ?? null }).returning();
    return row;
  }

  @Patch(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: ProspectUpdateDto) {
    const [row] = await this.db.update(prospects).set({ ...dto, updatedAt: new Date() }).where(eq(prospects.id, id)).returning();
    if (!row) throw new NotFoundException('Prospect not found');
    return row;
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.db.delete(prospects).where(eq(prospects.id, id));
    return { ok: true };
  }

  @Get(':id/log')
  history(@Param('id', ParseIntPipe) id: number) {
    return this.db.select().from(outreachLog).where(eq(outreachLog.prospectId, id)).orderBy(desc(outreachLog.id)).limit(100);
  }

  /** Sends one email to one prospect, written and checked by the admin. */
  @Post(':id/email')
  async email(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: EmailDto) {
    const [p] = await this.db.select().from(prospects).where(eq(prospects.id, id));
    if (!p) throw new NotFoundException('Prospect not found');
    if (p.status === 'do_not_contact') throw new BadRequestException(`${p.company} asked not to be contacted`);
    if (!p.email) throw new BadRequestException('Add an email address for this company first');
    if (!this.mailer.ready) throw new BadRequestException('Email is not set up yet. Use WhatsApp, a call or your own mail app, or add SMTP settings in Coolify.');
    const { sentToday } = await this.config();
    if (sentToday >= DAILY_EMAIL_LIMIT) throw new BadRequestException(`Today's limit of ${DAILY_EMAIL_LIMIT} emails is reached, to keep Xaritoo out of spam folders. Try again tomorrow.`);
    const body = dto.body.trim() + FOOTER;
    try {
      await this.mailer.send(p.email, dto.subject.trim(), body);
    } catch (e) {
      await this.db.insert(outreachLog).values({ prospectId: id, channel: 'email', subject: dto.subject, body, result: 'failed', error: String((e as Error).message).slice(0, 300), byUserId: u.id });
      throw new BadRequestException(`The email did not send: ${(e as Error).message}`);
    }
    await this.db.insert(outreachLog).values({ prospectId: id, channel: 'email', subject: dto.subject, body, result: 'sent', byUserId: u.id });
    if (p.status === 'new') await this.db.update(prospects).set({ status: 'contacted', updatedAt: new Date() }).where(eq(prospects.id, id));
    return { ok: true };
  }

  /** Records a WhatsApp message, call or note the admin made outside Xaritoo. */
  @Post(':id/log')
  async log(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: LogDto) {
    const [p] = await this.db.select().from(prospects).where(eq(prospects.id, id));
    if (!p) throw new NotFoundException('Prospect not found');
    await this.db.insert(outreachLog).values({ prospectId: id, channel: dto.channel, body: dto.body ?? null, result: 'logged', byUserId: u.id });
    if (p.status === 'new' && dto.channel !== 'note') await this.db.update(prospects).set({ status: 'contacted', updatedAt: new Date() }).where(eq(prospects.id, id));
    return { ok: true };
  }

  @Get('templates/all')
  templates() { return this.db.select().from(outreachTemplates).orderBy(asc(outreachTemplates.sortOrder), asc(outreachTemplates.id)); }

  @Post('templates')
  async addTemplate(@Body() dto: TemplateDto) { return (await this.db.insert(outreachTemplates).values({ ...dto, subject: dto.subject ?? null }).returning())[0]; }

  @Patch('templates/:id')
  async editTemplate(@Param('id', ParseIntPipe) id: number, @Body() dto: TemplateDto) {
    const [row] = await this.db.update(outreachTemplates).set({ ...dto, subject: dto.subject ?? null }).where(eq(outreachTemplates.id, id)).returning();
    if (!row) throw new NotFoundException('Template not found');
    return row;
  }

  @Delete('templates/:id')
  async deleteTemplate(@Param('id', ParseIntPipe) id: number) { await this.db.delete(outreachTemplates).where(eq(outreachTemplates.id, id)); return { ok: true }; }
}
