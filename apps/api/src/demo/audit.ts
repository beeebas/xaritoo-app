import { CallHandler, ExecutionContext, Inject, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { DB, Database } from '../db/db.module';
import { auditLogs } from '../db/schema';

/**
 * Records every non-GET request made by an admin: actor, method, path, status and the field names sent.
 * Values are never stored, so secrets and personal data stay out of the log.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(@Inject(DB) private readonly db: Database) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const req = ctx.switchToHttp().getRequest();
    const res = ctx.switchToHttp().getResponse();
    if (req.method === 'GET' || req.method === 'OPTIONS' || req.user?.role !== 'admin') return next.handle();

    const write = (status: number) => {
      const body = req.body && typeof req.body === 'object' ? Object.keys(req.body).slice(0, 40) : [];
      this.db.insert(auditLogs).values({
        actorId: req.user.id, actorRole: req.user.role, action: req.method,
        path: String(req.originalUrl ?? req.url).split('?')[0].slice(0, 300), status, fields: body,
        ip: String(req.headers['x-forwarded-for'] ?? req.ip ?? '').split(',')[0].trim().slice(0, 64) || null,
      }).catch(() => undefined);
    };
    return next.handle().pipe(tap({ next: () => write(res.statusCode ?? 200), error: (e) => write(e?.status ?? 500) }));
  }
}
