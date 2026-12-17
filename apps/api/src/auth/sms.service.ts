import { Injectable, Logger } from '@nestjs/common';
import { SettingsService } from '../settings/settings.service';

/**
 * Sends SMS. Uses Sparrow SMS when set up in Settings > SMS (or SPARROW_SMS_TOKEN), otherwise logs to console.
 * Swap or add providers per country (Aakash SMS, Twilio) behind this one method.
 */
@Injectable()
export class SmsService {
  private readonly log = new Logger(SmsService.name);
  constructor(private readonly settings: SettingsService) {}

  async send(phone: string, text: string): Promise<void> {
    const cfg = await this.settings.get('sms');
    const token = cfg.token;
    if (cfg.provider !== 'sparrow' || !token) {
      this.log.log(`[SMS to ${phone}] ${text}`);
      return;
    }
    const res = await fetch('https://api.sparrowsms.com/v2/sms/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        from: cfg.from || 'InfoSMS',
        to: phone.replace(/^\+977/, ''),
        text,
      }),
    });
    if (!res.ok) this.log.error(`Sparrow SMS failed ${res.status}: ${await res.text()}`);
  }
}
