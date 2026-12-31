import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, asc, eq, gt, inArray, lt } from 'drizzle-orm';
import { DB, Database, Tx } from '../db/db.module';
import { payments } from '../db/schema';
import { OrdersService } from '../orders/orders.service';
import { LedgerService } from '../wallet/ledger.service';
import { PaymentGateways } from './gateways';

@Injectable()
export class PaymentsService {
  private readonly log = new Logger('Payments');
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly gateways: PaymentGateways,
    private readonly orders: OrdersService,
    private readonly ledger: LedgerService,
  ) {}

  /** Marks the payment paid exactly once and moves the money in the ledger. */
  async settle(uuid: string, ref: string, raw: unknown) {
    const order = await this.db.transaction(async (tx: Tx) => {
      const [p] = await tx
        .update(payments)
        .set({ status: 'paid', gatewayRef: ref, raw })
        .where(and(eq(payments.uuid, uuid), inArray(payments.status, ['unpaid', 'failed'])))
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

  async result(uuid: string) {
    const [p] = await this.db.select().from(payments).where(eq(payments.uuid, uuid));
    return { uuid: p.uuid, status: p.status, purpose: p.purpose, orderId: p.orderId, amount: p.amount };
  }

  /**
   * Asks eSewa and Khalti about payments nobody came back from (phone died, app closed after paying)
   * and settles the ones that went through. Looks at payments between 2 minutes and 2 hours old.
   * Returns the orders whose gateway could not be reached, so they are not cancelled yet.
   */
  async reconcile(): Promise<{ settled: number; unreachable: Set<number> }> {
    const now = Date.now();
    const rows = await this.db.select().from(payments)
      .where(and(
        inArray(payments.status, ['unpaid', 'failed']),
        lt(payments.createdAt, new Date(now - 2 * 60_000)), gt(payments.createdAt, new Date(now - 120 * 60_000)),
      ))
      .orderBy(asc(payments.id)).limit(200);
    let settled = 0;
    const unreachable = new Set<number>();
    for (const p of rows) {
      try {
        if (p.gateway === 'esewa') {
          const r = await this.gateways.esewaStatus(p.uuid, p.amount);
          if (r.status !== 'COMPLETE') continue;
          await this.settle(p.uuid, r.ref ?? p.uuid, r);
        } else if (p.gateway === 'khalti' && p.gatewayRef) {
          const r = await this.gateways.khaltiLookup(p.gatewayRef);
          if (r.status !== 'Completed' || r.totalAmount !== p.amount) continue;
          await this.settle(p.uuid, r.ref ?? p.gatewayRef, r);
        } else continue;
        settled++;
      } catch (e) {
        if (p.orderId) unreachable.add(p.orderId);
        this.log.warn(`Could not check payment ${p.uuid}: ${(e as Error).message}`);
      }
    }
    if (settled) this.log.log(`Settled ${settled} payments customers did not return from`);
    return { settled, unreachable };
  }
}
