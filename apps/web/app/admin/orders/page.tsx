'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ErrorNote, PageTitle, Spinner, Status, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, money, STATUS_LABEL } from '@/lib/format';

type Order = { id: number; code: string; type: string; status: string; paymentMethod: string; paymentStatus: string; total: number; deliveryFee: number; dropLine: string; zoneId: number; storeId: number | null; riderId: number | null; createdAt: string; cancelReason: string | null };
type Detail = Order & { items: { id: number; name: string; variation: string | null; quantity: number; lineTotal: number }[]; timeline: { id: number; status: string; note: string | null; createdAt: string }[]; rider: { name: string; phone: string } | null; parcel: { sender: { name: string; phone: string; line: string }; receiver: { name: string; phone: string; line: string }; categoryName: string } | null };

function OrdersInner() {
  const [status, setStatus] = useState(useSearchParams().get('status') ?? '');
  const orders = useApi<Order[]>(`/admin/orders${status ? `?status=${status}` : ''}`, [status]);
  const [open, setOpen] = useState<Detail | null>(null);
  const a = useAction();

  return (
    <>
      <PageTitle right={<button className="btn-ghost" onClick={orders.reload}>Refresh</button>}>Orders</PageTitle>
      <div className="mb-3 flex flex-wrap gap-2">
        {['', 'placed', 'accepted', 'ready', 'picked_up', 'delivered', 'cancelled', 'rejected', 'pending_payment'].map((s) => (
          <button key={s} className={s === status ? 'btn-primary' : 'btn-ghost'} onClick={() => setStatus(s)}>{s ? STATUS_LABEL[s] : 'All'}</button>
        ))}
      </div>
      <ErrorNote error={a.error} />
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        {!orders.data ? <Spinner /> : (
          <div className="card overflow-x-auto p-0">
            <table className="tbl">
              <thead><tr><th>Order</th><th>Type</th><th>Status</th><th>Payment</th><th>Total</th><th>When</th></tr></thead>
              <tbody>
                {orders.data.map((o) => (
                  <tr key={o.id} className="cursor-pointer hover:bg-stone-50" onClick={() => a.run(async () => setOpen(await api(`/admin/orders/${o.id}`)))}>
                    <td className="font-mono text-xs">{o.code}</td>
                    <td>{o.type}</td>
                    <td><Status value={o.status} /></td>
                    <td>{o.paymentMethod} · {o.paymentStatus}</td>
                    <td>{money(o.total)}</td>
                    <td>{dateTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!orders.data.length && <p className="p-6 text-center text-sm text-stone-500">No orders.</p>}
          </div>
        )}
        {open && (
          <div className="card space-y-3 text-sm">
            <div className="flex items-center justify-between"><b className="font-mono">{open.code}</b><button onClick={() => setOpen(null)}>✕</button></div>
            <Status value={open.status} />
            <div>Drop: {open.dropLine}</div>
            {open.parcel && <div>Parcel {open.parcel.categoryName}: {open.parcel.sender.name} ({open.parcel.sender.phone}) → {open.parcel.receiver.name} ({open.parcel.receiver.phone})</div>}
            {open.rider && <div>Rider: {open.rider.name} {open.rider.phone}</div>}
            <ul>{open.items.map((i) => <li key={i.id}>{i.quantity} × {i.name}{i.variation ? ` (${i.variation})` : ''} — {money(i.lineTotal)}</li>)}</ul>
            <div>Total {money(open.total)} · delivery {money(open.deliveryFee)}</div>
            <ol className="border-l border-stone-200 pl-3">
              {open.timeline.map((t) => <li key={t.id}>{dateTime(t.createdAt)} · {STATUS_LABEL[t.status]} {t.note && <span className="text-stone-500">({t.note})</span>}</li>)}
            </ol>
            {!['delivered', 'cancelled', 'rejected'].includes(open.status) && (
              <button className="btn-danger" disabled={a.busy} onClick={() => {
                const reason = prompt('Reason for cancelling (the customer sees this). Paid orders are refunded to the wallet.');
                if (reason) a.run(async () => { await api(`/admin/orders/${open.id}/cancel`, { body: { reason } }); setOpen(null); orders.reload(); });
              }}>Cancel order</button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

export default function OrdersPage() {
  return <Suspense><OrdersInner /></Suspense>;
}
