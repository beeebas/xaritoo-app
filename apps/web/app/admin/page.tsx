'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { PageTitle, Spinner, ErrorNote } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { money, STATUS_LABEL } from '@/lib/format';

type Dash = {
  deliveredToday: number; gmvToday: number; platformIncome: number;
  ordersByStatus: { status: string; n: number }[]; pendingStores: number; pendingRiders: number; onlineRiders: number;
};

export default function Dashboard() {
  const { data, error, reload } = useApi<Dash>('/admin/dashboard');
  useEffect(() => {
    const t = setInterval(reload, 30_000);
    return () => clearInterval(t);
  }, [reload]);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;

  const tiles = [
    ['Delivered today', data.deliveredToday.toString()],
    ['Sales today', money(data.gmvToday)],
    ['Platform income (all time)', money(data.platformIncome)],
    ['Riders online now', data.onlineRiders.toString()],
  ];

  return (
    <>
      <PageTitle>Dashboard</PageTitle>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(([k, v]) => (
          <div key={k} className="card">
            <div className="text-xs text-stone-500">{k}</div>
            <div className="mt-1 text-2xl font-bold">{v}</div>
          </div>
        ))}
      </div>

      {(data.pendingStores > 0 || data.pendingRiders > 0) && (
        <div className="mt-4 flex flex-wrap gap-3">
          {data.pendingStores > 0 && <Link href="/admin/stores?status=pending" className="btn-primary">{data.pendingStores} stores waiting for approval</Link>}
          {data.pendingRiders > 0 && <Link href="/admin/riders?status=pending" className="btn-primary">{data.pendingRiders} riders waiting for approval</Link>}
        </div>
      )}

      <div className="mt-6 card">
        <h2 className="mb-3 font-semibold">Orders by status</h2>
        <div className="flex flex-wrap gap-2">
          {data.ordersByStatus.map((s) => (
            <Link key={s.status} href={`/admin/orders?status=${s.status}`} className="rounded-lg border border-stone-200 px-3 py-2 text-sm hover:bg-stone-50">
              {STATUS_LABEL[s.status] ?? s.status}: <b>{s.n}</b>
            </Link>
          ))}
          {!data.ordersByStatus.length && <span className="text-sm text-stone-500">No orders yet.</span>}
        </div>
      </div>

      <div className="mt-6 card text-sm">
        <h2 className="mb-2 font-semibold">Launch checklist</h2>
        <ol className="list-decimal space-y-1 pl-5 text-stone-700">
          <li><Link className="underline" href="/admin/settings">Settings</Link>: business name, logo, support phone, SMS and payment keys</li>
          <li><Link className="underline" href="/admin/zones">Cities and zones</Link>: check each city boundary, delivery fees and which services are on</li>
          <li><Link className="underline" href="/admin/modules">Services</Link>: commission per service</li>
          <li><Link className="underline" href="/admin/stores">Stores</Link>: add or approve stores, vendors then add their menu</li>
          <li><Link className="underline" href="/admin/riders">Riders</Link>: approve riders before opening a city</li>
        </ol>
      </div>
    </>
  );
}
