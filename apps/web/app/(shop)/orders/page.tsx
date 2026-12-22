'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ErrorNote, Spinner, Status } from '@/components/ui';
import { PageHead, TINT } from '@/components/Ridge';
import Cover from '@/components/Cover';
import { IconBag, IconBox } from '@/components/icons';
import { useApi, useMe } from '@/lib/hooks';
import OrderAgain from '@/components/OrderAgain';
import { dateTime, money } from '@/lib/format';

type Order = {
  id: number; code: string; type: string; status: string; total: number; createdAt: string; dropLine: string;
  store?: { id: number; name: string; logoUrl: string | null; coverUrl: string | null } | null;
  itemCount?: number; summary?: string; images?: string[];
};
const DONE = ['delivered', 'cancelled', 'rejected'];

function Row({ o }: { o: Order }) {
  const Icon = o.type === 'parcel' ? IconBox : IconBag;
  const again = o.type === 'goods' && DONE.includes(o.status);
  const live = !DONE.includes(o.status);
  const title = o.type === 'parcel' ? 'Parcel delivery' : o.store?.name ?? `Order ${o.code}`;
  const pics = o.images ?? [];
  return (
    <li className={`overflow-hidden rounded-2xl border bg-white ${live ? 'border-brand/40 shadow-[0_6px_20px_rgba(250,129,47,.12)]' : 'border-line'}`}>
      <Link href={`/orders/${o.id}`} className="flex gap-4 p-4 hover:bg-[#fafbfc] sm:p-5">
        <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-bg">
          {pics[0] ? <img src={pics[0].replace('w=800', 'w=160')} alt="" className="h-full w-full object-cover" loading="lazy" />
            : o.type === 'parcel' ? <span className="flex h-full items-center justify-center text-brand-text"><Icon className="h-7 w-7" /></span>
            : <Cover name={title} size="sm" />}
          {pics.length > 1 && <span className="absolute bottom-1 right-1 rounded-md bg-ink/80 px-1.5 text-[11px] font-bold text-white">+{(o.itemCount ?? pics.length) - 1}</span>}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[16px] font-bold">{title}</div>
              <div className="text-xs text-slate">{dateTime(o.createdAt)} | {o.code}</div>
            </div>
            <Status value={o.status} />
          </div>
          {o.summary && <p className="mt-1.5 line-clamp-1 text-sm text-ink/80">{o.summary}</p>}
          <div className="mt-1.5 flex items-center justify-between gap-3">
            <span className="truncate text-xs text-slate">To {o.dropLine.replace(/ \(.*\)$/, '')}</span>
            <b className="shrink-0 tabular-nums">{money(o.total)}</b>
          </div>
        </div>
      </Link>
      {(again || live) && (
        <div className="flex items-center justify-between gap-3 border-t border-line bg-[#fbfbfc] px-4 py-2.5 sm:px-5">
          {live ? <span className="flex items-center gap-2 text-sm font-semibold text-brand-text"><span className="h-2 w-2 animate-pulse rounded-full bg-brand" aria-hidden />Live now</span> : <span className="text-sm text-slate">Want it again?</span>}
          {live ? <Link href={`/orders/${o.id}`} className="text-sm font-bold text-brand-text hover:underline">Track order</Link> : <OrderAgain orderId={o.id} compact />}
        </div>
      )}
    </li>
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
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHead title="My orders" text={data.length ? [live.length && `${live.length} on the way`, past.length && `${past.length} finished`].filter(Boolean).join(', ') + '.' : 'Your food, groceries and parcels show here.'} tint={TINT.apricot} />
      {!data.length ? (
        <div className="rounded-2xl bg-white p-8 text-center">
          <p className="text-lg font-semibold">No orders yet</p>
          <p className="mt-1 text-slate">Food, groceries and parcels you order show here, with live tracking.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3"><Link href="/shop" className="btn-primary px-6">Browse stores</Link><Link href="/parcel" className="btn-ghost px-6">Send a parcel</Link></div>
        </div>
      ) : (
        <div className="space-y-6">
          {!!live.length && <section><h2 className="mb-2.5 text-[17px] font-bold">In progress</h2><ul className="space-y-3">{live.map((o) => <Row key={o.id} o={o} />)}</ul></section>}
          {!!past.length && <section><h2 className="mb-2.5 text-[17px] font-bold">Past orders</h2><ul className="space-y-3">{past.map((o) => <Row key={o.id} o={o} />)}</ul></section>}
        </div>
      )}
    </div>
  );
}
