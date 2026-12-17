'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ErrorNote, Field, PageTitle, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useLocation, useMe } from '@/lib/hooks';
import { money } from '@/lib/format';
import { startPayment } from '@/lib/pay';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Cat = { id: number; name: string; maxWeightKg: number; active: boolean };
type Party = { name: string; phone: string; line: string; lat: number; lng: number } | null;

export default function ParcelPage() {
  const router = useRouter();
  const loc = useLocation();
  const { me } = useMe();
  const [cats, setCats] = useState<Cat[]>([]);
  const [catId, setCatId] = useState<number>(0);
  const [weight, setWeight] = useState('1');
  const [who, setWho] = useState<'sender' | 'receiver'>('sender');
  const [sender, setSender] = useState<Party>(null);
  const [receiver, setReceiver] = useState<Party>(null);
  const [payer, setPayer] = useState<'sender' | 'receiver'>('sender');
  const [method, setMethod] = useState('cod');
  const [methods, setMethods] = useState<string[]>([]);
  const [quote, setQuote] = useState<{ total: number; distanceKm: number } | null>(null);
  const [qErr, setQErr] = useState<string | null>(null);
  const a = useAction();

  useEffect(() => {
    api<{ paymentMethods: string[] }>('/settings/public').then((s) => setMethods(s.paymentMethods));
  }, []);
  useEffect(() => {
    if (!loc) return;
    setSender((s) => s ?? { name: me?.name ?? '', phone: me?.phone ?? '', line: loc.line, lat: loc.lat, lng: loc.lng });
    api<Cat[]>(`/parcel/categories?lat=${loc.lat}&lng=${loc.lng}`).then((c) => {
      const on = c.filter((x) => x.active);
      setCats(on);
      setCatId(on[0]?.id ?? 0);
    }).catch((e) => setQErr(e.message));
  }, [loc, me]);

  const body = sender && receiver && catId ? { categoryId: catId, weightKg: Number(weight), sender, receiver, payer } : null;
  useEffect(() => {
    if (!body || !me) return;
    setQErr(null);
    api('/parcels/quote', { body }).then(setQuote).catch((e) => { setQuote(null); setQErr(e.message); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(body), me]);

  if (!me) return <div className="card mx-auto max-w-md text-center space-y-3"><p>Log in to send a parcel.</p><Link className="btn-primary" href="/login?next=/parcel">Log in</Link></div>;
  if (!loc) return <div className="card"><Link className="underline" href="/shop?pick=1">Set your location first</Link></div>;

  const current = who === 'sender' ? sender : receiver;
  const setCurrent = (p: Party) => (who === 'sender' ? setSender(p) : setReceiver(p));
  const edit = (k: 'name' | 'phone' | 'line', v: string) => setCurrent({ ...(current ?? { name: '', phone: '', line: '', lat: loc.lat, lng: loc.lng }), [k]: v });

  const send = () => a.run(async () => {
    const m = payer === 'receiver' ? 'cod' : method;
    const o = await api('/parcels', { body: { ...body, paymentMethod: m } });
    if (m === 'esewa' || m === 'khalti') await startPayment({ purpose: 'order', gateway: m, orderId: o.id });
    else router.push(`/orders/${o.id}`);
  });

  return (
    <>
      <PageTitle>Send a parcel</PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <div className="flex gap-2">
            <button className={who === 'sender' ? 'btn-primary' : 'btn-ghost'} onClick={() => setWho('sender')}>1. Pickup {sender ? '✓' : ''}</button>
            <button className={who === 'receiver' ? 'btn-primary' : 'btn-ghost'} onClick={() => setWho('receiver')}>2. Drop {receiver ? '✓' : ''}</button>
          </div>
          <MapView center={current ?? loc} zoom={14} height={300}
            pick={current} onPick={(p) => setCurrent({ ...(current ?? { name: '', phone: '', line: '' }), ...p })}
            markers={[...(sender && who !== 'sender' ? [{ ...sender, label: 'Pickup', color: '#57534e' }] : []), ...(receiver && who !== 'receiver' ? [{ ...receiver, label: 'Drop', color: '#57534e' }] : [])]} />
          <p className="text-xs text-stone-500">Tap the map to set the {who === 'sender' ? 'pickup' : 'drop'} point.</p>
          <div className="card grid gap-3 md:grid-cols-3">
            <Field label={who === 'sender' ? 'Sender name' : 'Receiver name'}><input className="input" value={current?.name ?? ''} onChange={(e) => edit('name', e.target.value)} /></Field>
            <Field label="Phone"><input className="input" value={current?.phone ?? ''} onChange={(e) => edit('phone', e.target.value)} /></Field>
            <Field label="Address"><input className="input" value={current?.line ?? ''} onChange={(e) => edit('line', e.target.value)} /></Field>
          </div>
        </div>
        <aside className="card h-fit space-y-3">
          <Field label="What are you sending?">
            <select className="input" value={catId} onChange={(e) => setCatId(Number(e.target.value))}>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name} (up to {c.maxWeightKg} kg)</option>)}
            </select>
          </Field>
          <Field label="Weight (kg)"><input className="input" value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
          <Field label="Who pays">
            <select className="input" value={payer} onChange={(e) => setPayer(e.target.value as 'sender' | 'receiver')}>
              <option value="sender">Me (sender)</option><option value="receiver">Receiver, cash on delivery</option>
            </select>
          </Field>
          {payer === 'sender' && (
            <Field label="Payment">
              <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
                {methods.map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
              </select>
            </Field>
          )}
          {quote && <div className="flex justify-between border-t pt-2 font-bold"><span>{quote.distanceKm} km</span><span>{money(quote.total)}</span></div>}
          <ErrorNote error={qErr} />
          <button className="btn-primary w-full" disabled={!quote || a.busy || !receiver?.name || !receiver?.phone || !sender?.name || !sender?.phone} onClick={send}>Book rider</button>
          <ErrorNote error={a.error} />
        </aside>
      </div>
    </>
  );
}
