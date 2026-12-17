import { BadRequestException, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { Tx } from '../db/db.module';
import { ledgerEntries, riders, stores, users } from '../db/schema';

export type Entry = { account: string; amount: number };

/**
 * Double-entry money ledger. Every call must balance to zero.
 *
 * Accounts and what their cached balance means:
 *   wallet:{userId}     customer wallet balance (users.wallet_balance)
 *   store:{storeId}     amount owed to the vendor (stores.balance)
 *   rider:{riderId}     rider earnings not yet paid out (riders.earnings)
 *   rider_cash:{riderId} cash the rider holds for the platform; the cached riders.cash_in_hand is the NEGATIVE of the ledger sum
 *   order:{orderId}     clearing account, zero once an order is settled or refunded
 *   platform            platform commission income
 *   gateway:{name}      money that came in from eSewa, Khalti and others
 *   external:{name}     outside world, for example bank deposits
 */
@Injectable()
export class LedgerService {
  async post(tx: Tx, memo: string, entries: Entry[], orderId?: number): Promise<string> {
    const nonZero = entries.filter((e) => e.amount !== 0);
    const sum = nonZero.reduce((s, e) => s + e.amount, 0);
    if (sum !== 0) throw new BadRequestException(`Ledger does not balance (${sum})`);
    if (!nonZero.length) return '';
    const txId = randomUUID();
    await tx.insert(ledgerEntries).values(
      nonZero.map((e) => ({ txId, account: e.account, amount: e.amount, memo, orderId: orderId ?? null })),
    );
    for (const e of nonZero) await this.applyCache(tx, e);
    return txId;
  }

  private async applyCache(tx: Tx, e: Entry) {
    const [kind, idStr] = e.account.split(':');
    const id = Number(idStr);
    switch (kind) {
      case 'wallet': {
        const [u] = await tx
          .update(users)
          .set({ walletBalance: sql`${users.walletBalance} + ${e.amount}` })
          .where(eq(users.id, id))
          .returning({ bal: users.walletBalance });
        if (!u) throw new BadRequestException('Wallet not found');
        if (u.bal < 0) throw new BadRequestException('Not enough wallet balance');
        return;
      }
      case 'store':
        await tx.update(stores).set({ balance: sql`${stores.balance} + ${e.amount}` }).where(eq(stores.id, id));
        return;
      case 'rider':
        await tx.update(riders).set({ earnings: sql`${riders.earnings} + ${e.amount}` }).where(eq(riders.id, id));
        return;
      case 'rider_cash':
        await tx
          .update(riders)
          .set({ cashInHand: sql`${riders.cashInHand} - ${e.amount}` })
          .where(eq(riders.id, id));
        return;
      default:
        return; // order, platform, gateway, external have no cached balance
    }
  }
}
