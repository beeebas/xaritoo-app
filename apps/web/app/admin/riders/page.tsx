'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ErrorNote, PageTitle, Spinner, Status, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { money, toPaisa } from '@/lib/format';

type Row = {
  name: string | null; phone: string;
  rider: { id: number; zoneId: number; vehicleType: string; vehicleNumber: string; licenseNumber: string; status: string; online: boolean; earnings: number; cashInHand: number; cashLimit: number; locationAt: string | null };
};
type Zone = { id: number; name: string };

function RidersInner() {
  const [status, setStatus] = useState(useSearchParams().get('status') ?? '');
  const riders = useApi<Row[]>(`/admin/riders${status ? `?status=${status}` : ''}`, [status]);
  const zones = useApi<Zone[]>('/admin/zones');
  const a = useAction();
  const zoneName = (id: number) => zones.data?.find((z) => z.id === id)?.name ?? id;

  const act = (fn: () => Promise<unknown>) => a.run(async () => { await fn(); riders.reload(); });
  const amount = (label: string, max: number) => {
    const v = prompt(`${label} (Rs). Up to ${max / 100}`);
    return v ? toPaisa(v) : null;
  };

  return (
    <>
      <PageTitle>Riders</PageTitle>
      <div className="mb-3 flex gap-2">
        {['', 'pending', 'approved', 'suspended', 'rejected'].map((s) => (
          <button key={s} className={s === status ? 'btn-primary' : 'btn-ghost'} onClick={() => setStatus(s)}>{s || 'All'}</button>
        ))}
      </div>
      <ErrorNote error={a.error} />
      {!riders.data ? <Spinner /> : (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>Rider</th><th>Vehicle</th><th>City</th><th>Status</th><th>Online</th><th>Earnings to pay</th><th>Cash in hand</th><th>Actions</th></tr></thead>
            <tbody>
              {riders.data.map(({ rider: r, name, phone }) => (
                <tr key={r.id}>
                  <td><b>{name ?? 'No name'}</b><div className="text-xs text-stone-500">{phone} · licence {r.licenseNumber}</div></td>
                  <td>{r.vehicleType} · {r.vehicleNumber}</td>
                  <td>{zoneName(r.zoneId)}</td>
                  <td><Status value={r.status} /></td>
                  <td>{r.online ? '🟢' : '⚪'}</td>
                  <td>{money(r.earnings)}</td>
                  <td className={r.cashLimit && r.cashInHand >= r.cashLimit ? 'font-bold text-red-700' : ''}>{money(r.cashInHand)}</td>
                  <td className="space-x-1 whitespace-nowrap">
                    {r.status !== 'approved' && <button className="btn-primary" onClick={() => act(() => api(`/admin/riders/${r.id}`, { method: 'PATCH', body: { status: 'approved' } }))}>Approve</button>}
                    {r.status === 'approved' && <button className="btn-ghost" onClick={() => act(() => api(`/admin/riders/${r.id}`, { method: 'PATCH', body: { status: 'suspended' } }))}>Suspend</button>}
                    {r.cashInHand > 0 && <button className="btn-ghost" onClick={() => {
                      const amt = amount('Cash received from rider', r.cashInHand);
                      if (amt) act(() => api(`/admin/riders/${r.id}/cash-deposit`, { body: { amount: amt } }));
                    }}>Cash received</button>}
                    {r.earnings > 0 && <button className="btn-ghost" onClick={() => {
                      const amt = amount('Paid to rider', r.earnings);
                      if (amt) act(() => api(`/admin/riders/${r.id}/payouts`, { body: { amount: amt } }));
                    }}>Record payout</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!riders.data.length && <p className="p-6 text-center text-sm text-stone-500">No riders here. Riders apply from the website rider page or the rider app.</p>}
        </div>
      )}
    </>
  );
}

export default function RidersPage() {
  return <Suspense><RidersInner /></Suspense>;
}
