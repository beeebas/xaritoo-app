'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorNote, PageTitle } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { money, STATUS_LABEL } from '@/lib/format';

type Dash = {
  deliveredToday: number; gmvToday: number; platformIncome: number;
  ordersByStatus: { status: string; n: number }[]; pendingStores: number; pendingRiders: number; onlineRiders: number;
  customers: number; liveStores: number; sampleStores: number; approvedRiders: number;
  daily: { day: string; orders: number; gmv: number }[];
};

function Metric({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  const body = (
    <>
      <div className="text-[13px] text-slate">{label}</div>
      <div className="mt-1.5 text-[26px] font-bold tracking-tight">{value}</div>
      {note && <div className="mt-1 text-xs text-slate">{note}</div>}
    </>
  );
  return href
    ? <Link href={href} className="rounded-[14px] border border-line bg-white p-4 hover:shadow-[var(--shadow-card)]">{body}</Link>
    : <div className="rounded-[14px] border border-line bg-white p-4">{body}</div>;
}

/** 14-day delivered sales. Bars are drawn from the API rows; an all-zero range says so. */
function SalesChart({ rows }: { rows: Dash['daily'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...rows.map((r) => r.gmv), 0);
  const total = rows.reduce((s, r) => s + r.gmv, 0);
  const orders = rows.reduce((s, r) => s + r.orders, 0);
  const label = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const shown = hover !== null ? rows[hover] : null;

  return (
    <section className="rounded-[14px] border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Delivered sales, last 14 days</h2>
          <p className="mt-0.5 text-sm text-slate">
            {shown ? <>{label(shown.day)}: <b className="text-ink">{money(shown.gmv)}</b> from {shown.orders} {shown.orders === 1 ? 'order' : 'orders'}</>
              : <><b className="text-ink">{money(total)}</b> from {orders} delivered {orders === 1 ? 'order' : 'orders'}</>}
          </p>
        </div>
      </div>
      {max === 0 ? (
        <div className="mt-6 flex h-40 items-center justify-center rounded-[10px] border border-dashed border-line text-sm text-slate">
          No delivered orders in the last 14 days. The chart fills in as orders are completed.
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex h-40 items-end gap-1.5" onMouseLeave={() => setHover(null)}>
            {rows.map((r, i) => (
              <button
                key={r.day}
                type="button"
                className="group flex h-full flex-1 items-end"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                aria-label={`${label(r.day)}: ${money(r.gmv)}, ${r.orders} orders`}
              >
                <span
                  className={`w-full rounded-t-[4px] ${hover === i ? 'bg-brand-deep' : 'bg-brand'}`}
                  style={{ height: `${Math.max(r.gmv ? 4 : 1, (r.gmv / max) * 100)}%`, opacity: r.gmv ? 1 : 0.25 }}
                />
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-slate">
            <span>{label(rows[0].day)}</span><span>{label(rows[rows.length - 1].day)}</span>
          </div>
        </div>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { data, error, reload } = useApi<Dash>('/admin/dashboard');
  useEffect(() => {
    const t = setInterval(reload, 30_000);
    return () => clearInterval(t);
  }, [reload]);
  if (error) return <ErrorNote error={error} />;
  if (!data) {
    return (
      <div aria-busy="true">
        <div className="skeleton h-8 w-40" />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-24" />)}</div>
      </div>
    );
  }

  const totalOrders = data.ordersByStatus.reduce((s, r) => s + r.n, 0);
  const active = data.ordersByStatus.filter((s) => ['placed', 'accepted', 'preparing', 'ready', 'picked_up'].includes(s.status)).reduce((s, r) => s + r.n, 0);

  return (
    <>
      <PageTitle right={<span className="text-xs text-slate">Refreshes every 30 seconds</span>}>Overview</PageTitle>

      {(data.pendingStores > 0 || data.pendingRiders > 0) && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-[14px] border border-brand bg-brand-soft p-4 text-sm">
          <b>Needs your approval:</b>
          {data.pendingStores > 0 && <Link href="/admin/stores?status=pending" className="link">{data.pendingStores} {data.pendingStores === 1 ? 'store' : 'stores'}</Link>}
          {data.pendingRiders > 0 && <Link href="/admin/riders?status=pending" className="link">{data.pendingRiders} {data.pendingRiders === 1 ? 'rider' : 'riders'}</Link>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Sales today" value={money(data.gmvToday)} note={`${data.deliveredToday} delivered today`} />
        <Metric label="Platform income" value={money(data.platformIncome)} note="Commission and fees, all time" href="/admin/finance" />
        <Metric label="Orders in progress" value={active.toString()} note={`${totalOrders} orders all time`} href="/admin/orders" />
        <Metric label="Riders online" value={data.onlineRiders.toString()} note={`${data.approvedRiders} approved riders`} href="/admin/riders" />
        <Metric label="Customers" value={data.customers.toLocaleString('en-IN')} href="/admin/users" />
        <Metric label="Live stores" value={data.liveStores.toString()} note={data.sampleStores ? `Plus ${data.sampleStores} sample stores` : 'Approved, real stores'} href="/admin/stores" />
        <Metric label="Stores to approve" value={data.pendingStores.toString()} href="/admin/stores?status=pending" />
        <Metric label="Riders to approve" value={data.pendingRiders.toString()} href="/admin/riders?status=pending" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[2fr_1fr]">
        <SalesChart rows={data.daily} />
        <section className="rounded-[14px] border border-line bg-white p-5">
          <h2 className="font-semibold">Orders by status</h2>
          {data.ordersByStatus.length ? (
            <ul className="mt-4 space-y-2.5">
              {[...data.ordersByStatus].sort((a, b) => b.n - a.n).map((s) => (
                <li key={s.status}>
                  <Link href={`/admin/orders?status=${s.status}`} className="group block">
                    <div className="flex justify-between text-sm"><span className="group-hover:underline">{STATUS_LABEL[s.status] ?? s.status}</span><b>{s.n}</b></div>
                    <div className="mt-1 h-1.5 rounded-full bg-bg"><div className="h-full rounded-full bg-ink/70" style={{ width: `${(s.n / totalOrders) * 100}%` }} /></div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-slate">No orders yet.</p>}
        </section>
      </div>

      <section className="mt-5 rounded-[14px] border border-line bg-white p-5 text-sm">
        <h2 className="font-semibold">Launch checklist</h2>
        <ol className="mt-3 grid gap-x-8 gap-y-2 text-slate md:grid-cols-2">
          <li>1. <Link className="link" href="/admin/settings">Settings</Link>: business details, SMS and payment keys</li>
          <li>2. <Link className="link" href="/admin/zones">Cities and zones</Link>: boundaries, delivery fees, services</li>
          <li>3. <Link className="link" href="/admin/modules">Services</Link>: commission per service</li>
          <li>4. <Link className="link" href="/admin/stores">Stores</Link>: approve stores, vendors add their menus</li>
          <li>5. <Link className="link" href="/admin/riders">Riders</Link>: approve riders before opening a city</li>
          <li>6. <Link className="link" href="/admin/settings">Sample catalog</Link>: remove it once real stores are live</li>
        </ol>
      </section>
    </>
  );
}
