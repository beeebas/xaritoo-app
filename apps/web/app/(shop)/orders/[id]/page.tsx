'use client';

import dynamic from 'next/dynamic';
import { use, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { ErrorNote, Spinner, Status, useAction } from '@/components/ui';
import { api, apiBase, getTokens } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, money, STATUS_LABEL } from '@/lib/format';
import { startPayment } from '@/lib/pay';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Detail = {
  id: number; code: string; type: string; status: string; paymentMethod: string; paymentStatus: string;
  subtotal: number; packagingFee: number; deliveryFee: number; discount: number; tip: number; total: number;
  dropLine: string; dropLat: number; dropLng: number; pickupLat: number; pickupLng: number;
  deliveryOtp?: string; pickupOtp?: string | null; cancelReason: string | null; rated: boolean;
  items: { id: number; name: string; variation: string | null; quantity: number; lineTotal: number }[];
  timeline: { id: number; status: string; createdAt: string; note: string | null }[];
  rider: { name: string | null; phone: string; vehicleNumber: string | null; lat: number | null; lng: number | null } | null;
};

const STEPS = ['placed', 'accepted', 'preparing', 'ready', 'picked_up', 'delivered'];

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error, reload } = useApi<Detail>(`/orders/${id}`);
  const [rider, setRider] = useState<{ lat: number; lng: number } | null>(null);
  const [rating, setRating] = useState({ store: 5, rider: 5, comment: '' });
  const a = useAction();

  useEffect(() => {
    const t = getTokens();
    if (!t) return;
    const s = io(apiBase(), { auth: { token: t.accessToken }, transports: ['websocket', 'polling'] });
    s.on('connect', () => s.emit('order.watch', Number(id)));
    s.on('order.updated', (e: { orderId: number }) => { if (e.orderId === Number(id)) reload(); });
    s.on('rider.location', (e: { lat: number; lng: number }) => setRider({ lat: e.lat, lng: e.lng }));
    return () => { s.disconnect(); };
  }, [id, reload]);

  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;
  const riderPos = rider ?? (data.rider?.lat != null && data.rider?.lng != null ? { lat: data.rider.lat, lng: data.rider.lng } : null);
  const active = !['delivered', 'cancelled', 'rejected'].includes(data.status);
  const stepIndex = STEPS.indexOf(data.status);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-bold">{data.type === 'parcel' ? 'Parcel' : 'Order'} {data.code}</h1>
            <Status value={data.status} />
          </div>
          {active && stepIndex >= 0 && (
            <div className="flex gap-1">{STEPS.map((s, i) => <div key={s} title={STATUS_LABEL[s]} className={`h-2 flex-1 rounded ${i <= stepIndex ? 'bg-[var(--brand)]' : 'bg-stone-200'}`} />)}</div>
          )}
          {data.cancelReason && <p className="text-sm text-stone-600">Reason: {data.cancelReason}. {data.paymentStatus === 'refunded' && 'Your money is back in your wallet.'}</p>}
          {active && data.deliveryOtp && (
            <div className="rounded-lg bg-amber-50 p-3 text-sm">
              Give this code to the rider at delivery: <b className="text-lg tracking-widest">{data.deliveryOtp}</b>
              {data.type === 'parcel' && data.pickupOtp && <div>Pickup code for the sender: <b className="tracking-widest">{data.pickupOtp}</b></div>}
            </div>
          )}
          {data.status === 'pending_payment' && (
            <div className="flex gap-2">
              {(['esewa', 'khalti'] as const).map((g) => (
                <button key={g} className="btn-primary" disabled={a.busy} onClick={() => a.run(() => startPayment({ purpose: 'order', gateway: g, orderId: data.id }))}>Pay with {g === 'esewa' ? 'eSewa' : 'Khalti'}</button>
              ))}
            </div>
          )}
          {data.rider && <p className="text-sm">Rider: <b>{data.rider.name ?? 'Rider'}</b> · {data.rider.vehicleNumber} · <a className="underline" href={`tel:${data.rider.phone}`}>Call</a></p>}
        </div>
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
          <button className="btn-ghost" disabled={a.busy} onClick={() => a.run(async () => { await api(`/orders/${id}/cancel`, { body: { reason: 'Cancelled by customer' } }); reload(); })}>Cancel order</button>
        )}
        <ErrorNote error={a.error} />
      </div>
      <aside className="space-y-4">
        <div className="card space-y-1 text-sm">
          {data.items.map((i) => <div key={i.id} className="flex justify-between"><span>{i.quantity} × {i.name}{i.variation ? ` (${i.variation})` : ''}</span><span>{money(i.lineTotal)}</span></div>)}
          <div className="flex justify-between"><span>Delivery</span><span>{money(data.deliveryFee)}</span></div>
          {data.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{money(data.discount)}</span></div>}
          <div className="flex justify-between border-t pt-2 font-bold"><span>Total</span><span>{money(data.total)}</span></div>
          <div className="text-xs text-stone-500">{data.paymentMethod.toUpperCase()} · {data.paymentStatus}</div>
        </div>
        <div className="card text-sm">
          <ol className="space-y-1">{data.timeline.map((t) => <li key={t.id}>{dateTime(t.createdAt)} · {STATUS_LABEL[t.status]}</li>)}</ol>
        </div>
        {data.status === 'delivered' && !data.rated && (
          <div className="card space-y-2 text-sm">
            <b>Rate this order</b>
            {data.type === 'goods' && <label className="flex justify-between">Store <select value={rating.store} onChange={(e) => setRating({ ...rating, store: +e.target.value })}>{[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}</select></label>}
            <label className="flex justify-between">Rider <select value={rating.rider} onChange={(e) => setRating({ ...rating, rider: +e.target.value })}>{[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}</select></label>
            <input className="input" placeholder="Comment" value={rating.comment} onChange={(e) => setRating({ ...rating, comment: e.target.value })} />
            <button className="btn-primary" onClick={() => a.run(async () => {
              await api(`/orders/${id}/review`, { body: { storeRating: data.type === 'goods' ? rating.store : undefined, riderRating: rating.rider, comment: rating.comment || undefined } });
              reload();
            })}>Send</button>
          </div>
        )}
      </aside>
    </div>
  );
}
