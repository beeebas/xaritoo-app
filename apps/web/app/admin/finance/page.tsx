'use client';

import { useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, money, toPaisa } from '@/lib/format';

type Store = { id: number; name: string; balance: number; status: string };
type Entry = { id: number; txId: string; account: string; amount: number; orderId: number | null; memo: string; createdAt: string };

export default function FinancePage() {
  const stores = useApi<Store[]>('/admin/stores?status=approved');
  const [account, setAccount] = useState('platform');
  const [query, setQuery] = useState('platform');
  const ledger = useApi<Entry[]>(`/admin/ledger?account=${encodeURIComponent(query)}`, [query]);
  const a = useAction();

  return (
    <>
      <PageTitle>Finance</PageTitle>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold">Money owed to stores</h2>
          <p className="mb-3 text-xs text-stone-500">Store share of delivered orders, after commission. Record a payout after you transfer to the store's bank. A negative balance means the store collected cash and owes the platform.</p>
          <ErrorNote error={a.error} />
          {!stores.data ? <Spinner /> : (
            <table className="tbl">
              <thead><tr><th>Store</th><th>Balance</th><th /></tr></thead>
              <tbody>
                {stores.data.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td className={s.balance < 0 ? 'text-red-700' : ''}>{money(s.balance)}</td>
                    <td className="space-x-1 whitespace-nowrap">
                      {s.balance > 0 && <button className="btn-ghost" onClick={() => {
                        const v = prompt(`Amount paid to ${s.name} (Rs), up to ${s.balance / 100}`);
                        if (v) a.run(async () => { await api(`/admin/stores/${s.id}/payouts`, { body: { amount: toPaisa(v) } }); stores.reload(); });
                      }}>Record payout</button>}
                      <button className="text-xs underline" onClick={() => { setAccount(`store:${s.id}`); setQuery(`store:${s.id}`); }}>History</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <h2 className="mb-3 font-semibold">Ledger</h2>
          <div className="mb-3 flex gap-2">
            <input className="input" value={account} onChange={(e) => setAccount(e.target.value)} />
            <button className="btn-ghost" onClick={() => setQuery(account)}>Show</button>
          </div>
          <p className="mb-2 text-xs text-stone-500">Accounts: platform, store:ID, rider:ID, rider_cash:ID, wallet:USER_ID, gateway:esewa, gateway:khalti, order:ID</p>
          {!ledger.data ? <Spinner /> : (
            <table className="tbl">
              <thead><tr><th>When</th><th>Memo</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {ledger.data.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap">{dateTime(e.createdAt)}</td>
                    <td>{e.memo}</td>
                    <td className={`text-right ${e.amount < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{money(e.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {ledger.error && <ErrorNote error={ledger.error} />}
        </div>
      </div>
    </>
  );
}
