import { Controller, Get, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { Roles } from '../common/auth';
import { DB, Database } from '../db/db.module';
import { MailerService } from '../outreach/mailer.service';
import { SettingsService } from '../settings/settings.service';

type Check = { key: string; ok: boolean; level: 'must' | 'should'; title: string; detail: string; href?: string };

/** Launch checklist: reads the real settings and data, so it is right at the moment it is opened. */
@Roles('admin')
@Controller('admin/readiness')
export class ReadinessController {
  constructor(@Inject(DB) private readonly db: Database, private readonly settings: SettingsService, private readonly mailer: MailerService) {}

  @Get()
  async list(): Promise<{ ready: boolean; checks: Check[] }> {
    const s = await this.settings.all();
    const sms = await this.settings.smsReady();
    const { rows: empty } = await this.db.execute<{ name: string }>(sql`
      SELECT m.name FROM modules m
      WHERE m.active AND m.kind <> 'parcel'
        AND NOT EXISTS (SELECT 1 FROM stores st WHERE st.module_id = m.id AND st.status = 'approved' AND NOT st.is_demo)
      ORDER BY m.sort_order`);
    const { rows: noRider } = await this.db.execute<{ city: string }>(sql`
      SELECT z.city FROM zones z
      WHERE z.active AND NOT EXISTS (SELECT 1 FROM riders r WHERE r.zone_id = z.id AND r.status = 'approved')
      ORDER BY z.city`);
    const { rows: [noPrice] } = await this.db.execute<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM items i JOIN stores st ON st.id = i.store_id
      WHERE i.price = 0 AND i.available AND st.status = 'approved' AND NOT st.is_demo`);
    const testing = (['esewa', 'khalti'] as const).filter((g) => s.payments[g].enabled && !s.payments[g].live);
    const live = (['esewa', 'khalti'] as const).filter((g) => s.payments[g].enabled && s.payments[g].live);
    const label = { esewa: 'eSewa', khalti: 'Khalti' };
    const checks: Check[] = [
      { key: 'otp_echo', level: 'must', ok: !s.app.otpDevEcho, title: 'Login codes are private', href: '/admin/settings',
        detail: s.app.otpDevEcho ? 'Test mode shows login codes on screen, so anyone can log in as any phone number, including yours. Turn it off.' : 'Codes are never shown on screen.' },
      { key: 'support', level: 'must', ok: !!(s.business.supportPhone || s.business.supportEmail), title: 'Customers can reach support', href: '/admin/settings',
        detail: s.business.supportPhone || s.business.supportEmail ? 'Shown on the contact page.' : 'Add a support phone or email. The contact page has none now.' },
      { key: 'riders', level: 'must', ok: noRider.length === 0, title: 'Every open city has a rider', href: '/admin/riders',
        detail: noRider.length ? `No approved rider in ${noRider.map((r) => r.city).join(', ')}. Add one, or switch the city off.` : 'Each city has at least one approved rider.' },
      { key: 'empty', level: 'must', ok: empty.length === 0, title: 'Every open service has a store', href: '/admin/modules',
        detail: empty.length ? `${empty.map((r) => r.name).join(', ')} open to an empty page. Add stores, or set them to Coming soon.` : 'No empty service pages.' },
      { key: 'online_pay', level: 'should', ok: live.length > 0 && testing.length === 0, title: 'Online payment is live', href: '/admin/settings',
        detail: testing.length ? `${testing.map((g) => label[g]).join(' and ')} is in test mode, so customers do not see it. Add your merchant keys and switch on live mode.` : live.length ? 'Customers can pay online.' : 'Only cash and wallet work now.' },
      { key: 'sms', level: 'should', ok: sms, title: 'Mobile codes are sent by SMS', href: '/admin/settings',
        detail: sms ? 'Sparrow SMS is connected.' : 'Add your Sparrow SMS token. Until then customers log in with email.' },
      { key: 'email', level: 'should', ok: this.mailer.ready, title: 'Password reset emails work',
        detail: this.mailer.ready ? 'Email sending is set up.' : 'Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM in Coolify.' },
      { key: 'google', level: 'should', ok: !!process.env.GOOGLE_CLIENT_ID, title: 'Google sign-in works',
        detail: process.env.GOOGLE_CLIENT_ID ? 'The Google button is on.' : 'Add GOOGLE_CLIENT_ID in Coolify to show the Google button.' },
      { key: 'prices', level: 'should', ok: noPrice.n === 0, title: 'Items have prices', href: '/admin/stores',
        detail: noPrice.n ? `${noPrice.n} items have no price and are agreed in chat. Fixed prices sell better.` : 'Every item has a price.' },
    ];
    return { ready: checks.every((c) => c.ok || c.level !== 'must'), checks };
  }
}
