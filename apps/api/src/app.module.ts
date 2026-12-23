import { Controller, Get, Injectable, Logger, Module, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthGuard, Public } from './common/auth';
import { DbModule } from './db/db.module';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { SmsService } from './auth/sms.service';
import { UsersController } from './users/users.controller';
import { ContentController } from './content/content.controller';
import { ZonesController } from './zones/zones.controller';
import { ZonesService } from './zones/zones.service';
import { CatalogController } from './catalog/catalog.controller';
import { VendorController } from './vendor/vendor.controller';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { RidersController } from './riders/riders.controller';
import { PaymentsController } from './payments/payments.controller';
import { PaymentGateways } from './payments/gateways';
import { AdminController } from './admin/admin.controller';
import { LedgerService } from './wallet/ledger.service';
import { RealtimeGateway, RealtimeService } from './realtime/realtime.gateway';
import { SettingsService } from './settings/settings.service';
import { SettingsController } from './settings/settings.controller';
import { UploadsController } from './uploads/uploads.controller';
import { DemoController } from './demo/demo.controller';
import { DemoService } from './demo/demo.service';
import { LaunchService } from './launch/launch.service';
import { OutreachController } from './outreach/outreach.controller';
import { MailerService } from './outreach/mailer.service';
import { AuditInterceptor } from './demo/audit';

@Public()
@Controller()
class HealthController {
  @Get('health')
  health() {
    return { ok: true, time: new Date().toISOString() };
  }
}

/** Background jobs. Turned on with ENABLE_JOBS=true on exactly one API instance. */
@Injectable()
class JobsService implements OnModuleInit, OnApplicationShutdown {
  private timer?: NodeJS.Timeout;
  private readonly log = new Logger('Jobs');
  constructor(private readonly orders: OrdersService, private readonly settings: SettingsService) {}

  onModuleInit() {
    if (process.env.ENABLE_JOBS !== 'true') return;
    this.timer = setInterval(async () => {
      try {
        const minutes = (await this.settings.get('app')).storeAcceptTimeoutMin;
        await this.orders.expireUnaccepted(minutes);
      } catch (e) {
        this.log.error(e);
      }
    }, 60_000);
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }
}

@Module({
  imports: [
    DbModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
      signOptions: { expiresIn: (process.env.JWT_EXPIRES ?? '1h') as unknown as number },
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: Number(process.env.RATE_LIMIT_PER_MIN ?? 120) }]),
  ],
  controllers: [
    HealthController, AuthController, UsersController, ContentController, ZonesController, CatalogController, VendorController,
    OrdersController, RidersController, PaymentsController, AdminController, SettingsController, UploadsController,
    DemoController, OutreachController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
    AuthService, SmsService, ZonesService, OrdersService, LedgerService, PaymentGateways,
    RealtimeGateway, RealtimeService, JobsService, SettingsService, DemoService, LaunchService, MailerService,
  ],
})
export class AppModule {}
