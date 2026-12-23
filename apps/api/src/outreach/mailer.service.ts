import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';

/**
 * Sends email through the SMTP account set in the environment:
 * SMTP_HOST, SMTP_PORT (465 or 587), SMTP_USER, SMTP_PASS, SMTP_FROM ("Xaritoo <hello@xaritoo.com>").
 * Without them, email is switched off and the admin uses WhatsApp, phone or their own mail app.
 */
@Injectable()
export class MailerService {
  private readonly log = new Logger('Mailer');
  private transport: Transporter | null = null;
  readonly from = process.env.SMTP_FROM ?? process.env.SMTP_USER ?? '';

  get ready() { return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && this.from); }

  private get t() {
    if (!this.transport) {
      const port = Number(process.env.SMTP_PORT ?? 465);
      this.transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST, port, secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
    }
    return this.transport;
  }

  async send(to: string, subject: string, text: string, replyTo?: string) {
    if (!this.ready) throw new Error('Email is not set up yet');
    const info = await this.t.sendMail({ from: this.from, to, subject, text, replyTo: replyTo || undefined });
    this.log.log(`Email sent to ${to}: ${info.messageId}`);
    return info.messageId as string;
  }
}
