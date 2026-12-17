import { Injectable, Logger } from '@nestjs/common';

/**
 * Sends SMS. Uses Sparrow SMS when SPARROW_SMS_TOKEN is set, otherwise logs to console.
 * Swap or add providers per country (Aakash SMS, Twilio) behind this one method.
 */
@Injectable()
export class SmsService {
  private readonly log = new Logger(SmsService.name);

  async send(phone: string, text: string): Promise<void> {
    const token = process.env.SPARROW_SMS_TOKEN;
    if (!token) {
      this.log.log(`[SMS to ${phone}] ${text}`);
      return;
    }
    const res = await fetch('https://api.sparrowsms.com/v2/sms/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        from: process.env.SPARROW_SMS_FROM ?? 'InfoSMS',
        to: phone.replace(/^\+977/, ''),
        text,
      }),
    });
    if (!res.ok) this.log.error(`Sparrow SMS failed ${res.status}: ${await res.text()}`);
  }
}
