import { Controller, Delete, Get, Inject, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { desc, eq, lt } from 'drizzle-orm';
import { Roles } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { auditLogs, users } from '../db/schema';
import { DemoService } from './demo.service';

class AuditQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) before?: number;
}

@Roles('admin')
@Controller('admin')
export class DemoController {
  constructor(private readonly demo: DemoService, @Inject(DB) private readonly db: Database) {}

  @Get('sample-catalog')
  status() { return this.demo.status(); }

  @Post('sample-catalog')
  load() { return this.demo.load(); }

  @Delete('sample-catalog')
  remove() { return this.demo.remove(); }

  /** Newest first. Page with ?before=<last id>. */
  @Get('audit-logs')
  async audit(@Query() q: AuditQuery) {
    const limit = q.limit ?? 50;
    const rows = await this.db
      .select({
        id: auditLogs.id, action: auditLogs.action, path: auditLogs.path, status: auditLogs.status, fields: auditLogs.fields,
        ip: auditLogs.ip, createdAt: auditLogs.createdAt, actorId: auditLogs.actorId, actorName: users.name, actorPhone: users.phone,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .where(q.before ? lt(auditLogs.id, q.before) : undefined)
      .orderBy(desc(auditLogs.id))
      .limit(limit);
    return { rows, next: rows.length === limit ? rows[rows.length - 1].id : null };
  }
}
