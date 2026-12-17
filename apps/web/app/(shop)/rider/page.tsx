'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Empty, ErrorNote, Field, PageTitle, Spinner, Status, useAction } from '@/components/ui';
import { api, setTokens } from '@/lib/api';
import { useApi, useLocation, useMe } from '@/lib/hooks';
import { money } from '@/lib/format';

type Rider = { id: number; status: string; online: boolean; earnings: number; cashInHand: number; cashLimit: number; zoneId: number };
type Offer = { orderId: number; code: string; type: string; status: string; pickupKm: number | null; tripKm: number; deliveryFee: number; cashToCollect: number; drop: { line: string; lat: number; lng: number }; pickup: { lat: number; lng: number } };
type MyOrder = { id: number; code: string; type: string; status: string; total: number; paymentStatus: string; dropLine: string; dropLat: number; dropLng: number; pickupLat: number; pickupLng: number };

const maps = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export default function RiderPage() {
  const { me, loading } = useMe();
  const loc = useLocation();
  const rider = useApi<Rider>(me ? '/rider/me' : null, [me?.id]);
  const isRider = me?.role === 'rider' && rider.data?.status === 'approved';
  const offers = useApi<Offer[]>(isRider && rider.data?.online ? '/rider/offers?radiusKm=10' : null, [isRider, rider.data?.online]);
  const mine = useApi<MyOrder[]>(isRider ? '/rider/orders' : null, [isRider]);
  const [f, setF] = useState({ vehicleType: 'bike', vehicleNumber: '', licenseNumber: '' });
  const watch = useRef<number | null>(null);
  const a = useAction();

  // While online, send location every few seconds and refresh offers.
  useEffect(() => {
    if (!isRider || !rider.data?.online) return;
    if (navigator.geolocation) {
      watch.current = navigator.geolocation.watchPosition(
        (p) => api('/rider/location', { body: { lat: p.coords.latitude, lng: p.coords.longitude } }).catch(() => undefined),
        undefined, { enableHighAccuracy: true, maximumAge: 5000 },
      );
    }
    const t = setInterval(() => { offers.reload(); mine.reload(); }, 15_000);
    return () => { clearInterval(t); if (watch.current != null) navigator.geolocation.clearWatch(watch.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRider, rider.data?.online]);

  if (loading) return <Spinner />;
  if (!me) return <div className="card mx-auto max-w-md space-y-3 text-center"><p>Log in to ride with us.</p><Link className="btn-primary" href="/login?next=/rider">Log in</Link></div>;

  if (rider.error) {
    return (
      <div className="card mx-auto max-w-md space-y-3">
        <h1 className="text-lg font-bold">Become a rider</h1>
        <Field label="Vehicle">
          <select className="input" value={f.vehicleType} onChange={(e) => setF({ ...f, vehicleType: e.target.value })}>
            <option value="bike">Motorbike</option><option value="scooter">Scooter</option><option value="ev_bike">Electric bike</option><option value="car">Car</option>
          </select>
        </Field>
        <Field label="Vehicle number"><input className="input" placeholder="Ba 12 Pa 3456" value={f.vehicleNumber} onChange={(e) => setF({ ...f, vehicleNumber: e.target.value })} /></Field>
        <Field label="Driving licence number"><input className="input" value={f.licenseNumber} onChange={(e) => setF({ ...f, licenseNumber: e.target.value })} /></Field>
        <p className="text-xs text-stone-500">Your city is taken from your saved location{loc ? ` (${loc.line})` : ''}.</p>
        <button className="btn-primary" disabled={a.busy || !loc || !f.vehicleNumber || !f.licenseNumber} onClick={() => a.run(async () => { await api('/rider/apply', { body: { ...f, lat: loc!.lat, lng: loc!.lng } }); rider.reload(); })}>Apply</button>
        {!loc && <Link className="text-sm underline" href="/shop?pick=1">Set your location first</Link>}
        <ErrorNote error={a.error} />
      </div>
    );
  }
  if (!rider.data) return <Spinner />;
  const r = rider.data;
  if (r.status !== 'approved') return <Empty>Your rider application is {r.status}. We will call you for documents and training.</Empty>;
  if (me.role !== 'rider' && me.role !== 'admin') {
    return <div className="card space-y-2"><p>You are approved.</p><button className="btn-primary" onClick={() => { setTokens(null); location.href = '/login?next=/rider'; }}>Log in again to start</button></div>;
  }

  const act = (path: string, body: Record<string, unknown> = {}) => a.run(async () => { await api(path, { body }); mine.reload(); offers.reload(); rider.reload(); });
  const active = mine.data?.filter((o) => !['delivered', 'cancelled', 'rejected'].includes(o.status)) ?? [];

  return (
    <>
      <PageTitle right={
        <button className={r.online ? 'btn-primary' : 'btn-ghost'} onClick={() => a.run(async () => { await api('/rider/online', { body: { online: !r.online } }); rider.reload(); })}>
          {r.online ? '🟢 Online' : '⚪ Offline, go online'}
        </button>
      }>Rider</PageTitle>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="card"><div className="text-xs text-stone-500">Earnings to be paid</div><div className="text-xl font-bold">{money(r.earnings)}</div></div>
        <div className="card"><div className="text-xs text-stone-500">Cash in hand (deposit at office)</div><div className="text-xl font-bold">{money(r.cashInHand)}</div></div>
      </div>
      <ErrorNote error={a.error} />

      {active.length > 0 && (
        <section className="mb-6 space-y-3">
          <h2 className="font-bold">My deliveries</h2>
          {active.map((o) => (
            <div key={o.id} className="card space-y-2">
              <div className="flex justify-between"><b className="font-mono">{o.code}</b><Status value={o.status} /></div>
              <div className="text-sm">Drop: {o.dropLine}</div>
              {o.paymentStatus !== 'paid' && <div className="text-sm font-bold text-red-700">Collect cash {money(o.total)}</div>}
              <div className="flex flex-wrap gap-2">
                <a className="btn-ghost" target="_blank" href={maps(o.status === 'picked_up' ? o.dropLat : o.pickupLat, o.status === 'picked_up' ? o.dropLng : o.pickupLng)}>Navigate</a>
                {o.status !== 'picked_up' && <button className="btn-primary" onClick={() => {
                  const otp = o.type === 'parcel' ? prompt('Pickup code from sender') ?? '' : undefined;
                  act(`/rider/orders/${o.id}/pickup`, otp ? { otp } : {});
                }}>Picked up</button>}
                {o.status === 'picked_up' && <button className="btn-primary" onClick={() => {
                  const otp = prompt('Delivery code from customer');
                  if (otp) act(`/rider/orders/${o.id}/deliver`, { otp });
                }}>Delivered</button>}
              </div>
            </div>
          ))}
        </section>
      )}

      <h2 className="mb-2 font-bold">New requests near you</h2>
      {!r.online ? <Empty>Go online to receive requests.</Empty> : !offers.data ? <Spinner /> : !offers.data.length ? <Empty>No requests right now. This refreshes every 15 seconds.</Empty> : (
        <div className="grid gap-3 md:grid-cols-2">
          {offers.data.map((o) => (
            <div key={o.orderId} className="card space-y-2">
              <div className="flex justify-between"><b>{o.type === 'parcel' ? '📦 Parcel' : '🍜 Delivery'}</b><span className="font-bold">{money(o.deliveryFee)}</span></div>
              <div className="text-sm">{o.pickupKm != null ? `${o.pickupKm} km to pickup · ` : ''}{o.tripKm} km trip</div>
              <div className="text-xs text-stone-500">To: {o.drop.line}</div>
              {o.cashToCollect > 0 && <div className="text-sm text-red-700">Cash to collect {money(o.cashToCollect)}</div>}
              <button className="btn-primary w-full" disabled={a.busy} onClick={() => act(`/rider/orders/${o.orderId}/accept`)}>Accept</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
