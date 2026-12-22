'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { ErrorNote, Spinner, Status, useAction, LoginRequired } from '@/components/ui';
import { api, apiBase, getTokens } from '@/lib/api';
import { useApi, useMe } from '@/lib/hooks';
import { dateTime, money, paymentLine, STATUS_LABEL } from '@/lib/format';
import { startPayment } from '@/lib/pay';
import OrderAgain from '@/components/OrderAgain';
import Cover from '@/components/Cover';
import OrderChat from '@/components/OrderChat';
import { IconBox } from '@/components/icons';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Detail = {
  id: number; code: string; type: string; status: string; paymentMethod: string; paymentStatus: string;
  subtotal: number; packagingFee: number; deliveryFee: number; discount: number; tip: number; total: number;
  dropLine: string; dropLat: number; dropLng: number; pickupLat: number; pickupLng: number;
  deliveryOtp?: string; pickupOtp?: string | null; cancelReason: string | null; rated: boolean; scheduledFor?: string | null; prescriptionUrl?: string | null;
  items: { id: number; itemId: number; name: string; variation: string | null; quantity: number; lineTotal: number; imageUrl?: string | null }[];
  store?: { id: number; name: string; address: string; logoUrl: string | null; coverUrl: string | null } | null;
  timeline: { id: number; status: string; createdAt: string; note: string | null }[];
  rider: { name: string | null; phone: string; vehicleNumber: string | null; lat: number | null; lng: number | null } | null;
};

const STEPS = ['placed', 'accepted', 'preparing', 'ready', 'picked_up', 'delivered'];
const STEP_LABEL: Record<string, string> = { placed: 'Placed', accepted: 'Accepted', preparing: 'Preparing', ready: 'Ready', picked_up: 'On the way', delivered: 'Delivered' };
/** One plain sentence for where the order is now. */
const NOW: Record<string, (parcel: boolean) => string> = {
  pending_payment: () => 'Waiting for your payment.',
  placed: (p) => (p ? 'Finding a rider for your parcel.' : 'Waiting for the store to accept.'),
  accepted: (p) => (p ? 'A rider is heading to the pickup.' : 'The store accepted your order.'),
  preparing: () => 'The store is preparing your order.',
  ready: () => 'Packed and waiting for the rider.',
  picked_up: () => 'Your rider is on the way.',
  delivered: () => 'Delivered. Enjoy!',
  cancelled: () => 'This order was cancelled.',
  rejected: () => 'The store could not take this order.',
};

function Stars({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <span className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} of 5`} onClick={() => onChange(n)}
            className={`px-0.5 text-2xl leading-none ${n <= value ? 'text-brand' : 'text-line'}`}>★</button>
        ))}
      </span>
    </div>
  );
}

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me, loading } = useMe();
  const { data, error, reload } = useApi<Detail>(me ? `/orders/${id}` : null, [me?.id]);
  const [rider, setRider] = useState<{ lat: number; lng: number } | null>(null);
  const [rating, setRating] = useState({ store: 5, rider: 5, comment: '' });
  const [itemStars, setItemStars] = useState<Record<number, number>>({});
  const [itemNotes, setItemNotes] = useState<Record<number, string>>({});
  const a = useAction();
  const [placedFlag, setPlacedFlag] = useState(false);
  useEffect(() => { setPlacedFlag(new URLSearchParams(window.location.search).get('placed') === '1'); }, []);

  useEffect(() => {
    const t = getTokens();
    if (!t) return;
    const s = io(apiBase(), { auth: { token: t.accessToken }, transports: ['websocket', 'polling'] });
    s.on('connect', () => s.emit('order.watch', Number(id)));
    s.on('order.updated', (e: { orderId: number }) => { if (e.orderId === Number(id)) reload(); });
    s.on('rider.location', (e: { lat: number; lng: number }) => setRider({ lat: e.lat, lng: e.lng }));
    return () => { s.disconnect(); };
  }, [id, reload]);

  if (!loading && !me) return <LoginRequired title="Your order" text="Log in with the account you ordered with to see this order." next={`/orders/${id}`} />;
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;
  const riderPos = rider ?? (data.rider?.lat != null && data.rider?.lng != null ? { lat: data.rider.lat, lng: data.rider.lng } : null);
  const active = !['delivered', 'cancelled', 'rejected'].includes(data.status);
  const stepIndex = STEPS.indexOf(data.status);
  const justPlaced = placedFlag && ['placed', 'pending_payment'].includes(data.status);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        {justPlaced && (
          <div className="flex items-center gap-3 rounded-2xl bg-[#E7F6EC] px-4 py-3 text-success" role="status">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success text-white"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg></span>
            <div><b className="block text-[16px]">Order placed. Thank you{me?.name ? `, ${me.name.split(' ')[0]}` : ''}!</b><span className="text-sm text-ink/70">We sent it to {data.store?.name ?? 'the store'}. This page updates by itself.</span></div>
          </div>
        )}
        <div className="relative overflow-hidden rounded-2xl bg-ink p-5 text-white sm:p-6">
          <svg aria-hidden viewBox="0 0 440 72" className="pointer-events-none absolute -right-6 bottom-0 h-[72px] w-[440px] opacity-[.12]"><path d="M0 72 L58 40 L88 50 L150 8 L186 34 L212 22 L262 52 L300 30 L344 56 L372 46 L440 72 Z" fill="#FA812F" /></svg>
          <div className="relative flex items-start gap-4">
            <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-white/10">
              {data.store?.logoUrl ? <img src={data.store.logoUrl} alt="" className="h-full w-full object-cover" /> : data.store ? <Cover name={data.store.name} size="sm" /> : <span className="flex h-full items-center justify-center text-brand"><IconBox className="h-6 w-6" /></span>}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="text-[15px] font-semibold text-white/80">{data.type === 'parcel' ? 'Parcel' : data.store?.name ?? 'Order'} <span className="font-normal text-white/50">| {data.code}</span></h1>
                <Status value={data.status} />
              </div>
              <p className="mt-1 text-[22px] font-bold leading-tight sm:text-[26px]">{NOW[data.status]?.(data.type === 'parcel') ?? STATUS_LABEL[data.status]}</p>
            </div>
          </div>
          {data.scheduledFor && (
            <p className="relative mt-4 rounded-xl bg-white/10 px-3 py-2.5 text-sm">Visit booked for <b>{new Date(data.scheduledFor).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kathmandu' })}</b></p>
          )}
          {active && stepIndex >= 0 && (
            <ol className="relative mt-5 grid grid-cols-6 gap-1.5" aria-label="Order progress">
              {STEPS.map((st, i) => (
                <li key={st} aria-current={i === stepIndex ? 'step' : undefined}>
                  <div className={`h-1.5 rounded-full ${i < stepIndex ? 'bg-brand' : i === stepIndex ? 'animate-pulse bg-brand' : 'bg-white/15'}`} />
                  <div className={`mt-1.5 whitespace-nowrap text-[11px] ${i === stepIndex ? 'font-bold text-white' : `hidden sm:block ${i < stepIndex ? 'text-white/70' : 'text-white/40'}`}`}>{STEP_LABEL[st]}</div>
                </li>
              ))}
            </ol>
          )}
          {active && data.deliveryOtp && (
            <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3.5 text-ink">
              <span className="text-sm"><b className="block">Handover code</b><span className="text-slate">Tell it to the rider only when your order is in your hands.</span></span>
              <span className="flex gap-1.5" aria-label={`Code ${data.deliveryOtp.split('').join(' ')}`}>
                {data.deliveryOtp.split('').map((d, k) => <span key={k} className="flex h-11 w-9 items-center justify-center rounded-lg bg-brand-soft text-[22px] font-bold tabular-nums text-brand-text">{d}</span>)}
              </span>
              {data.type === 'parcel' && data.pickupOtp && <span className="w-full text-sm">Pickup code for the sender: <b className="tracking-widest">{data.pickupOtp}</b></span>}
            </div>
          )}
        </div>
        <div className="card space-y-3 empty:hidden">
          {data.cancelReason && <p className="text-sm text-stone-600">Reason: {data.cancelReason}. {data.paymentStatus === 'refunded' && 'Your money is back in your wallet.'}</p>}
          {data.status === 'pending_payment' && (
            <div className="flex gap-2">
              {(['esewa', 'khalti'] as const).map((g) => (
                <button key={g} className="btn-primary" disabled={a.busy} onClick={() => a.run(() => startPayment({ purpose: 'order', gateway: g, orderId: data.id }))}>Pay with {g === 'esewa' ? 'eSewa' : 'Khalti'}</button>
              ))}
            </div>
          )}
          {!active && data.type === 'goods' && <div><OrderAgain orderId={data.id} /></div>}
          {data.rider && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-bg px-3 py-2.5 text-sm">
              <span><b>{data.rider.name ?? 'Your rider'}</b>{data.rider.vehicleNumber ? <span className="text-slate">, {data.rider.vehicleNumber}</span> : null}</span>
              <a className="btn-ghost py-1.5" href={`tel:${data.rider.phone}`}>Call rider</a>
            </div>
          )}
        </div>
        {data.type === 'goods' && (
          <OrderChat orderId={data.id} title={`Chat with ${data.store?.name ?? 'the store'}`}
            hint={data.scheduledFor ? 'Share the address details, what needs doing, or agree the price here.' : 'Ask about your order or share delivery details.'}
            closed={!active && Date.now() - new Date(data.timeline[data.timeline.length - 1]?.createdAt ?? Date.now()).getTime() > 3 * 24 * 3600_000} />
        )}
        <MapView
          center={riderPos ?? { lat: data.dropLat, lng: data.dropLng }}
          zoom={14}
          height={320}
          markers={[
            { lat: data.pickupLat, lng: data.pickupLng, label: 'Pickup', color: '#57534e' },
            { lat: data.dropLat, lng: data.dropLng, label: 'You', color: '#e11d48' },
            ...(riderPos ? [{ ...riderPos, label: 'Rider', color: '#2563eb' }] : []),
          ]}
        />
        {active && ['placed', 'pending_payment'].includes(data.status) && (
          <button className="btn-ghost" disabled={a.busy} onClick={() => { if (confirm('Cancel this order? Paid orders are refunded to your wallet.')) a.run(async () => { await api(`/orders/${id}/cancel`, { body: { reason: 'Cancelled by customer' } }); reload(); }); }}>Cancel order</button>
        )}
        <ErrorNote error={a.error} />
      </div>
      <aside className="space-y-4">
        <div className="card space-y-1 text-sm">
          <h2 className="pb-1 text-[16px] font-bold">{data.type === 'parcel' ? 'Charges' : `Your items (${data.items.reduce((n, i) => n + i.quantity, 0)})`}</h2>
          {data.items.length > 0 && (
            <ul className="space-y-2.5 border-b border-line pb-3">
              {data.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3">
                  <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-bg">{i.imageUrl ? <img src={i.imageUrl.replace('w=800', 'w=120')} alt="" className="h-full w-full object-cover" loading="lazy" /> : <Cover name={i.name} size="sm" />}</span>
                  <span className="min-w-0 flex-1"><span className="line-clamp-1 font-medium">{i.name}{i.variation ? ` (${i.variation})` : ''}</span><span className="text-xs text-slate">Qty {i.quantity}</span></span>
                  <span className="tabular-nums">{money(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="h-1" />
          {data.packagingFee > 0 && <div className="flex justify-between text-slate"><span>Packaging</span><span>{money(data.packagingFee)}</span></div>}
          <div className="flex justify-between text-slate"><span>Delivery</span><span>{money(data.deliveryFee)}</span></div>
          {data.tip > 0 && <div className="flex justify-between text-slate"><span>Rider tip</span><span>{money(data.tip)}</span></div>}
          {data.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{money(data.discount)}</span></div>}
          <div className="flex justify-between border-t pt-2 font-bold"><span>Total</span><span>{money(data.total)}</span></div>
          <div className="text-xs text-slate">{paymentLine(data.paymentMethod, data.paymentStatus)}</div>
          {data.type === 'goods' && <Link href={`/orders/${data.id}/receipt`} className="inline-block pt-1 text-sm font-semibold text-brand-text hover:underline">View receipt</Link>}
        </div>
        <div className="card text-sm">
          <h2 className="mb-2 font-bold">History</h2>
          <ol className="space-y-2 border-l-2 border-line pl-3">
            {data.timeline.map((t) => (
              <li key={t.id} className="relative">
                <span className="absolute -left-[17px] top-1.5 h-2 w-2 rounded-full bg-brand" aria-hidden />
                <div className="font-medium">{STATUS_LABEL[t.status]}</div>
                <div className="text-xs text-slate">{dateTime(t.createdAt)}{t.note ? `, ${t.note}` : ''}</div>
              </li>
            ))}
          </ol>
        </div>
        {data.status === 'delivered' && !data.rated && (
          <div className="card space-y-2 text-sm">
            <b>Rate this order</b>
            {data.type === 'goods' && <p className="text-xs text-slate">Tap the stars for each item. Your product reviews help other customers.</p>}
            {data.type === 'goods' && [...new Map(data.items.map((it) => [it.itemId, it])).values()].map((it) => (
              <div key={it.itemId} className="space-y-1.5 rounded-lg bg-bg p-2.5">
                <Stars label={it.name.replace(/ \(.*\)$/, '')} value={itemStars[it.itemId] ?? 0} onChange={(n) => setItemStars({ ...itemStars, [it.itemId]: n })} />
                {!!itemStars[it.itemId] && <input className="input bg-white" placeholder="What did you think? (optional, others will see this)" maxLength={500} value={itemNotes[it.itemId] ?? ''} onChange={(e) => setItemNotes({ ...itemNotes, [it.itemId]: e.target.value })} />}
              </div>
            ))}
            {data.type === 'goods' && <Stars label="Store" value={rating.store} onChange={(n) => setRating({ ...rating, store: n })} />}
            {data.rider && <Stars label="Rider" value={rating.rider} onChange={(n) => setRating({ ...rating, rider: n })} />}
            <input className="input" placeholder="Anything to add? (optional)" maxLength={500} value={rating.comment} onChange={(e) => setRating({ ...rating, comment: e.target.value })} />
            <button className="btn-primary" onClick={() => a.run(async () => {
              const itemsBody = Object.entries(itemStars).filter(([, r]) => r > 0).map(([itemId, r]) => ({ itemId: Number(itemId), rating: r, comment: itemNotes[Number(itemId)]?.trim() || undefined }));
              await api(`/orders/${id}/review`, { body: { storeRating: data.type === 'goods' ? rating.store : undefined, riderRating: data.rider ? rating.rider : undefined, comment: rating.comment || undefined, items: itemsBody.length ? itemsBody : undefined } });
              reload();
            })}>Send</button>
          </div>
        )}
      </aside>
    </div>
  );
}
