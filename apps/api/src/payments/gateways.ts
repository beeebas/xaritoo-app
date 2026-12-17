import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { createHmac } from 'crypto';

/**
 * eSewa ePay v2 and Khalti KPG-2 clients.
 * Defaults point at the public test environments. Set the env vars to the live
 * values from your merchant accounts before launch.
 */
export const esewaConfig = () => ({
  productCode: process.env.ESEWA_PRODUCT_CODE ?? 'EPAYTEST',
  secret: process.env.ESEWA_SECRET ?? '8gBm/:&EnhH.1/q',
  formUrl: process.env.ESEWA_FORM_URL ?? 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
  statusUrl: process.env.ESEWA_STATUS_URL ?? 'https://rc.esewa.com.np/api/epay/transaction/status/',
});

export const khaltiConfig = () => ({
  secret: process.env.KHALTI_SECRET_KEY ?? '',
  baseUrl: process.env.KHALTI_BASE_URL ?? 'https://dev.khalti.com/api/v2',
});

/** Rupees with two decimals, as eSewa expects (amounts here are paisa). */
const rupees = (paisa: number) => (paisa / 100).toFixed(2).replace(/\.00$/, '');

export function esewaSign(message: string, secret = esewaConfig().secret) {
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

  /** Fields the app or website POSTs to eSewa's form URL. */
  esewaForm(uuid: string, amountPaisa: number, successUrl: string, failureUrl: string) {
    const cfg = esewaConfig();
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
  decodeEsewa(base64: string): EsewaCallback {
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
    if (esewaSign(message) !== data.signature) throw new BadRequestException('eSewa signature mismatch');
    return data;
  }

  /** Server-to-server status check, so a forged redirect can never mark an order paid. */
  async esewaStatus(uuid: string, amountPaisa: number): Promise<{ status: string; ref?: string }> {
    const cfg = esewaConfig();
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
    const cfg = khaltiConfig();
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
    const cfg = khaltiConfig();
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
