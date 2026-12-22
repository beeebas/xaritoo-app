'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ErrorNote, PageTitle, Spinner, Status } from '@/components/ui';
import { IconBag, IconBox } from '@/components/icons';
import { useApi, useMe } from '@/lib/hooks';
import OrderAgain from '@/components/OrderAgain';
import { dateTime, money } from '@/lib/format';

type Order = { id: number; code: string; type: string; status: string; total: number; createdAt: string; dropLine: string };
const DONE = ['delivered', 'cancelled', 'rejected'];

function Row({ o }: { o: Order }) {
  const Icon = o.type === 'parcel' ? IconBox : IconBag;
  const again = o.type === 'goods' && DONE.includes(o.status);
  return (
    <div className="relative">
    <Link href={`/orders/${o.id}`} className={`flex items-center gap-3 border border-line bg-white p-4 hover:bg-[#fafbfc] ${again ? 'rounded-t-xl border-b-0' : 'rounded-xl'}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-text"><Icon className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{o.type === 'parcel' ? 'Parcel' : 'Order'} {o.code}</div>
        <div className="truncate text-xs text-slate">{dateTime(o.createdAt)}, to {o.dropLine}</div>
      </div>
      <div className="shrink-0 text-right"><Status value={o.status} /><div className="mt-1 text-sm font-semibold tabular-nums">{money(o.total)}</div></div>
    </Link>
    {again && <div className="-mt-2 flex justify-end rounded-b-xl border-x border-b border-line bg-white px-4 pb-3 pt-1"><OrderAgain orderId={o.id} compact /></div>}
    </div>
  );
}

export default function OrdersPage() {
  const router = useRouter();
  const { me, loading } = useMe();
  const { data, error } = useApi<Order[]>(me ? '/orders' : null, [me?.id]);
  useEffect(() => { if (!loading && !me) router.replace('/login?next=/orders'); }, [loading, me, router]);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;
  const live = data.filter((o) => !DONE.includes(o.status));
  const past = data.filter((o) => DONE.includes(o.status));
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle>My orders</PageTitle>
      {!data.length ? (
        <div className="rounded-2xl bg-white p-8 text-center">
          <p className="text-lg font-semibold">No orders yet</p>
          <p className="mt-1 text-slate">Food, groceries and parcels you order show here, with live tracking.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3"><Link href="/shop" className="btn-primary px-6">Browse stores</Link><Link href="/parcel" className="btn-ghost px-6">Send a parcel</Link></div>
        </div>
      ) : (
        <div className="space-y-6">
          {!!live.length && <section className="space-y-2"><h2 className="text-sm font-bold text-slate">In progress</h2>{live.map((o) => <Row key={o.id} o={o} />)}</section>}
          {!!past.length && <section className="space-y-2"><h2 className="text-sm font-bold text-slate">Past orders</h2>{past.map((o) => <Row key={o.id} o={o} />)}</section>}
        </div>
      )}
    </div>
  );
}
