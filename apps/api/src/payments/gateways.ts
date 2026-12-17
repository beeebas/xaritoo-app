import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { createHmac } from 'crypto';
import { SettingsService } from '../settings/settings.service';

/**
 * eSewa ePay v2 and Khalti KPG-2 clients.
 * Keys and test/live mode come from the admin panel (Settings > Payments), falling back to env variables.
 */

/** Rupees with two decimals, as eSewa expects (amounts here are paisa). */
const rupees = (paisa: number) => (paisa / 100).toFixed(2).replace(/\.00$/, '');

export function esewaSign(message: string, secret: string) {
  return createHmac('sha256', secret).update(message).digest('base64');
}

export type EsewaCallback = {
  transaction_code: string;
  status: string;
  total_amount: string | number;
  transaction_uuid: string;
  product_code: string;
  signed_field_names: string;
  signature: string;
};

@Injectable()
export class PaymentGateways {
  private readonly log = new Logger(PaymentGateways.name);
  constructor(private readonly settings: SettingsService) {}

  /** Fields the app or website POSTs to eSewa's form URL. */
  async esewaForm(uuid: string, amountPaisa: number, successUrl: string, failureUrl: string) {
    const cfg = await this.settings.esewa();
    const total = rupees(amountPaisa);
    const signed = 'total_amount,transaction_uuid,product_code';
    const signature = esewaSign(`total_amount=${total},transaction_uuid=${uuid},product_code=${cfg.productCode}`, cfg.secret);
    return {
      formUrl: cfg.formUrl,
      fields: {
        amount: total, tax_amount: '0', total_amount: total, transaction_uuid: uuid, product_code: cfg.productCode,
        product_service_charge: '0', product_delivery_charge: '0', success_url: successUrl, failure_url: failureUrl,
        signed_field_names: signed, signature,
      },
    };
  }

  /** Decodes eSewa's base64 success data and checks its signature. */
  decodeEsewa(base64: string, secret: string): EsewaCallback {
    let data: EsewaCallback;
    try {
      data = JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
    } catch {
      throw new BadRequestException('Bad eSewa response');
    }
    const message = data.signed_field_names
      .split(',')
      .map((f) => `${f}=${(data as unknown as Record<string, unknown>)[f]}`)
      .join(',');
    if (esewaSign(message, secret) !== data.signature) throw new BadRequestException('eSewa signature mismatch');
    return data;
  }

  /** Server-to-server status check, so a forged redirect can never mark an order paid. */
  async esewaStatus(uuid: string, amountPaisa: number): Promise<{ status: string; ref?: string }> {
    const cfg = await this.settings.esewa();
    const url = `${cfg.statusUrl}?product_code=${encodeURIComponent(cfg.productCode)}&total_amount=${rupees(amountPaisa)}&transaction_uuid=${encodeURIComponent(uuid)}`;
    const res = await fetch(url);
    if (!res.ok) throw new BadRequestException('Could not reach eSewa');
    const body = (await res.json()) as { status: string; ref_id?: string };
    return { status: body.status, ref: body.ref_id };
  }

  async khaltiInitiate(input: {
    uuid: string; amountPaisa: number; name: string; returnUrl: string; websiteUrl: string;
    customer?: { name?: string | null; phone?: string };
  }): Promise<{ pidx: string; paymentUrl: string }> {
    const cfg = await this.settings.khalti();
    if (!cfg.secret) throw new BadRequestException('Khalti is not configured');
    const res = await fetch(`${cfg.baseUrl}/epayment/initiate/`, {
      method: 'POST',
      headers: { Authorization: `Key ${cfg.secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        return_url: input.returnUrl, website_url: input.websiteUrl, amount: input.amountPaisa,
        purchase_order_id: input.uuid, purchase_order_name: input.name,
        customer_info: { name: input.customer?.name ?? 'Customer', phone: input.customer?.phone?.replace(/^\+977/, '') },
      }),
    });
    const body = (await res.json()) as { pidx?: string; payment_url?: string };
    if (!res.ok || !body.pidx) {
      this.log.error(`Khalti initiate failed: ${JSON.stringify(body)}`);
      throw new BadRequestException('Could not start Khalti payment');
    }
    return { pidx: body.pidx, paymentUrl: body.payment_url! };
  }

  async khaltiLookup(pidx: string): Promise<{ status: string; totalAmount: number; ref?: string }> {
    const cfg = await this.settings.khalti();
    const res = await fetch(`${cfg.baseUrl}/epayment/lookup/`, {
      method: 'POST',
      headers: { Authorization: `Key ${cfg.secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ pidx }),
    });
    if (!res.ok) throw new BadRequestException('Could not reach Khalti');
    const body = (await res.json()) as { status: string; total_amount: number; transaction_id?: string };
    return { status: body.status, totalAmount: body.total_amount, ref: body.transaction_id };
  }
}
