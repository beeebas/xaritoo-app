'use client';

import { useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction, LoginRequired } from '@/components/ui';
import { useMe, useApi } from '@/lib/hooks';
import { dateTime, money, toPaisa } from '@/lib/format';
import { startPayment } from '@/lib/pay';

type Wallet = { balance: number; history: { id: number; amount: number; memo: string; createdAt: string }[] };

export default function WalletPage() {
  const { me, loading } = useMe();
  const { data, error } = useApi<Wallet>(me ? '/me/wallet' : null, [me?.id]);
  const [amount, setAmount] = useState('500');
  const a = useAction();
  if (!loading && !me) return <LoginRequired title="Wallet" text="Log in to see your balance, add money with eSewa or Khalti, and pay in one tap." next="/wallet" />;
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageTitle>Wallet</PageTitle>
      <div className="card"><div className="text-sm text-stone-500">Balance</div><div className="text-3xl font-extrabold">{money(data.balance)}</div></div>
      <div className="card space-y-3">
        <b>Add money</b>
        <div className="grid grid-cols-4 gap-2">{['200', '500', '1000', '2000'].map((v) => <button key={v} className={`${amount === v ? 'btn-primary' : 'btn-ghost'} px-2`} onClick={() => setAmount(v)}>Rs {v}</button>)}</div>
        <input className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <div className="flex gap-2">
          <button className="btn-primary" disabled={a.busy} onClick={() => a.run(() => startPayment({ purpose: 'wallet_topup', gateway: 'esewa', amount: toPaisa(amount) }))}>eSewa</button>
          <button className="btn-primary" disabled={a.busy} onClick={() => a.run(() => startPayment({ purpose: 'wallet_topup', gateway: 'khalti', amount: toPaisa(amount) }))}>Khalti</button>
        </div>
        <ErrorNote error={a.error} />
      </div>
      <div className="card">
        <b>History</b>
        {data.history.map((h) => (
          <div key={h.id} className="flex justify-between border-b border-stone-100 py-2 text-sm">
            <span>{h.memo}<div className="text-xs text-stone-500">{dateTime(h.createdAt)}</div></span>
            <span className={h.amount < 0 ? 'text-red-700' : 'text-emerald-700'}>{money(h.amount)}</span>
          </div>
        ))}
        {!data.history.length && <p className="text-sm text-stone-500">No activity yet.</p>}
      </div>
    </div>
  );
}
