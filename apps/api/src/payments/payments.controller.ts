import { BadRequestException, Body, Controller, Inject, NotFoundException, Post } from '@nestjs/common';
import { IsIn, IsInt, IsOptional, IsString, Max, Min, ValidateIf } from 'class-validator';
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { AuthUser, CurrentUser } from '../common/auth';
import { DB, Database, Tx } from '../db/db.module';
import { orders, payments, users } from '../db/schema';
import { OrdersService } from '../orders/orders.service';
import { LedgerService } from '../wallet/ledger.service';
import { PaymentGateways } from './gateways';
import { SettingsService } from '../settings/settings.service';

class InitPaymentDto {
  @IsIn(['order', 'wallet_topup']) purpose: 'order' | 'wallet_topup';
  @IsIn(['esewa', 'khalti']) gateway: 'esewa' | 'khalti';
  @ValidateIf((o) => o.purpose === 'order') @IsInt() orderId?: number;
  @ValidateIf((o) => o.purpose === 'wallet_topup') @IsInt() @Min(1000) @Max(5_000_000) amount?: number;
  @IsOptional() @IsString() returnUrl?: string;
}
class EsewaVerifyDto {
  @IsString() data: string;
}
class KhaltiVerifyDto {
  @IsString() pidx: string;
}

@Controller('payments')
export class PaymentsController {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly gateways: PaymentGateways,
    private readonly orders: OrdersService,
    private readonly ledger: LedgerService,
    private readonly settings: SettingsService,
  ) {}

  /** Starts an eSewa or Khalti payment for an order or a wallet top-up. */
  @Post('init')
  async init(@CurrentUser() u: AuthUser, @Body() dto: InitPaymentDto) {
    const pay = await this.settings.get('payments');
    if (!pay[dto.gateway].enabled) throw new BadRequestException(`${dto.gateway} is turned off`);
    let amount: number;
    let name: string;
    let orderId: number | null = null;
    if (dto.purpose === 'order') {
      const [order] = await this.db.select().from(orders).where(and(eq(orders.id, dto.orderId!), eq(orders.customerId, u.id)));
      if (!order) throw new NotFoundException('Order not found');
      if (order.paymentStatus === 'paid') throw new BadRequestException('Order is already paid');
      if (order.status !== 'pending_payment') throw new BadRequestException('Order is not waiting for payment');
      if (order.paymentMethod !== dto.gateway) {
        await this.db.update(orders).set({ paymentMethod: dto.gateway }).where(eq(orders.id, order.id));
      }
      amount = order.total;
      name = `Order ${order.code}`;
      orderId = order.id;
    } else {
      amount = dto.amount!;
      name = 'Wallet top-up';
    }
    const uuid = randomUUID();
    await this.db.insert(payments).values({ uuid, userId: u.id, orderId, purpose: dto.purpose, gateway: dto.gateway, amount });
    const base = process.env.PUBLIC_WEB_URL ?? 'http://localhost:3000';
    const ret = dto.returnUrl ?? `${base}/payment/return`;
    if (dto.gateway === 'esewa') {
      return { gateway: 'esewa', uuid, ...(await this.gateways.esewaForm(uuid, amount, `${ret}?gw=esewa`, `${ret}?gw=esewa&failed=1`)) };
    }
    const [user] = await this.db.select().from(users).where(eq(users.id, u.id));
    const k = await this.gateways.khaltiInitiate({
      uuid, amountPaisa: amount, name, returnUrl: `${ret}?gw=khalti`, websiteUrl: base,
      customer: { name: user.name, phone: user.phone ?? undefined },
    });
    await this.db.update(payments).set({ gatewayRef: k.pidx }).where(eq(payments.uuid, uuid));
    return { gateway: 'khalti', uuid, pidx: k.pidx, paymentUrl: k.paymentUrl };
  }

  /** The app sends the `data` query value eSewa adds to the success URL. */
  @Post('esewa/verify')
  async esewaVerify(@CurrentUser() u: AuthUser, @Body() dto: EsewaVerifyDto) {
    const cb = this.gateways.decodeEsewa(dto.data, (await this.settings.esewa()).secret);
    const payment = await this.loadPayment(u.id, cb.transaction_uuid);
    if (payment.status === 'paid') return this.result(payment.uuid);
    const check = await this.gateways.esewaStatus(payment.uuid, payment.amount);
    if (check.status !== 'COMPLETE') {
      await this.db.update(payments).set({ status: 'failed', raw: cb }).where(eq(payments.id, payment.id));
      throw new BadRequestException(`Payment not completed (${check.status})`);
    }
    return this.settle(payment.uuid, check.ref ?? cb.transaction_code, cb);
  }

  @Post('khalti/verify')
  async khaltiVerify(@CurrentUser() u: AuthUser, @Body() dto: KhaltiVerifyDto) {
    const [payment] = await this.db.select().from(payments).where(and(eq(payments.gatewayRef, dto.pidx), eq(payments.userId, u.id)));
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status === 'paid') return this.result(payment.uuid);
    const check = await this.gateways.khaltiLookup(dto.pidx);
    if (check.status !== 'Completed' || check.totalAmount !== payment.amount) {
      await this.db.update(payments).set({ status: check.status === 'Completed' ? 'failed' : payment.status, raw: check }).where(eq(payments.id, payment.id));
      throw new BadRequestException(`Payment not completed (${check.status})`);
    }
    return this.settle(payment.uuid, check.ref ?? dto.pidx, check);
  }

  private async loadPayment(userId: number, uuid: string) {
    const [p] = await this.db.select().from(payments).where(and(eq(payments.uuid, uuid), eq(payments.userId, userId)));
    if (!p) throw new NotFoundException('Payment not found');
    return p;
  }

  /** Marks the payment paid exactly once and moves the money in the ledger. */
  private async settle(uuid: string, ref: string, raw: unknown) {
    const order = await this.db.transaction(async (tx: Tx) => {
      const [p] = await tx
        .update(payments)
        .set({ status: 'paid', gatewayRef: ref, raw })
        .where(and(eq(payments.uuid, uuid), eq(payments.status, 'unpaid')))
        .returning();
      if (!p) return null; // already settled by a parallel request
      if (p.purpose === 'wallet_topup') {
        await this.ledger.post(tx, `Wallet top-up by ${p.gateway}`, [
          { account: `gateway:${p.gateway}`, amount: -p.amount },
          { account: `wallet:${p.userId}`, amount: p.amount },
        ]);
        return null;
      }
      return this.orders.markPaid(tx, p.orderId!, p.gateway);
    });
    if (order) this.orders.afterPaid(order);
    return this.result(uuid);
  }

  private async result(uuid: string) {
    const [p] = await this.db.select().from(payments).where(eq(payments.uuid, uuid));
    return { uuid: p.uuid, status: p.status, purpose: p.purpose, orderId: p.orderId, amount: p.amount };
  }
}
