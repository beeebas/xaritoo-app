'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Empty, ErrorNote, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { CITIES, Loc, saveLocation, useLocation } from '@/lib/hooks';
import { money } from '@/lib/format';
import type { StoreCard } from '@/lib/types';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Resolve = { zone: { id: number; name: string } | null; modules: { id: number; slug: string; name: string; kind: string }[] };

const ICON: Record<string, string> = { food: '🍜', grocery: '🛒', ecommerce: '🛍️', parcel: '📦', pharmacy: '💊' };

function LocationPicker({ onDone }: { onDone: () => void }) {
  const [pt, setPt] = useState<{ lat: number; lng: number } | null>(null);
  const [line, setLine] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const gps = () => {
    if (!navigator.geolocation) return setErr('Your browser cannot share location');
    navigator.geolocation.getCurrentPosition(
      (p) => { setPt({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }); setLine('My location'); },
      () => setErr('Location permission denied. Pick your city or tap the map.'),
    );
  };

  return (
    <div className="card space-y-4">
      <h2 className="text-lg font-bold">Where should we deliver?</h2>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={gps}>📍 Use my location</button>
        {CITIES.map((c) => (
          <button key={c.line} className="btn-ghost" onClick={() => { saveLocation(c); onDone(); }}>{c.line}</button>
        ))}
      </div>
      <MapView center={pt ?? CITIES[0]} zoom={pt ? 16 : 12} pick={pt} onPick={setPt} height={280} />
      <div className="flex gap-2">
        <input className="input" placeholder="House, street, landmark" value={line} onChange={(e) => setLine(e.target.value)} />
        <button className="btn-primary" disabled={!pt} onClick={() => { saveLocation({ ...pt!, line: line || 'Pinned location' }); onDone(); }}>Save</button>
      </div>
      <ErrorNote error={err} />
    </div>
  );
}

function Home() {
  const params = useSearchParams();
  const loc = useLocation();
  const [picking, setPicking] = useState(false);
  const [info, setInfo] = useState<Resolve | null>(null);
  const [module, setModule] = useState<string | null>(null);
  const [stores, setStores] = useState<StoreCard[] | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => { setPicking(params.get('pick') === '1'); }, [params]);

  useEffect(() => {
    if (!loc) return;
    setInfo(null);
    api<Resolve>(`/zones/resolve?lat=${loc.lat}&lng=${loc.lng}`).then((r) => {
      setInfo(r);
      const first = r.modules.find((m) => m.kind === 'goods');
      setModule((cur) => (cur && r.modules.some((m) => m.slug === cur) ? cur : first?.slug ?? null));
    });
  }, [loc]);

  useEffect(() => {
    if (!loc || !module || !info?.zone) return;
    setStores(null);
    api<StoreCard[]>(`/stores?lat=${loc.lat}&lng=${loc.lng}&module=${module}${q ? `&q=${encodeURIComponent(q)}` : ''}`).then(setStores).catch(() => setStores([]));
  }, [loc, module, info, q]);

  if (!loc || picking) return <LocationPicker onDone={() => setPicking(false)} />;
  if (!info) return <Spinner />;
  if (!info.zone) {
    return (
      <div className="space-y-4">
        <Empty>We don't deliver to {loc.line} yet. We are opening new cities soon.</Empty>
        <button className="btn-primary" onClick={() => setPicking(true)}>Change location</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl p-6 text-white" style={{ background: 'var(--brand)' }}>
        <div className="text-sm opacity-90">Delivering in {info.zone.name}</div>
        <h1 className="mt-1 text-2xl font-extrabold">Food, groceries, shopping and parcels, all in one app</h1>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {info.modules.map((m) =>
          m.kind === 'parcel' ? (
            <Link key={m.id} href="/parcel" className="card text-center hover:border-stone-400">
              <div className="text-3xl">{ICON[m.slug] ?? '✨'}</div><div className="mt-1 text-sm font-semibold">{m.name}</div>
            </Link>
          ) : (
            <button key={m.id} onClick={() => setModule(m.slug)} className={`card text-center ${module === m.slug ? 'ring-2 ring-[var(--brand)]' : 'hover:border-stone-400'}`}>
              <div className="text-3xl">{ICON[m.slug] ?? '✨'}</div><div className="mt-1 text-sm font-semibold">{m.name}</div>
            </button>
          ),
        )}
      </div>

      {module && (
        <>
          <input className="input" placeholder="Search stores" value={q} onChange={(e) => setQ(e.target.value)} />
          {!stores ? <Spinner /> : !stores.length ? <Empty>No stores here yet.</Empty> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stores.map((s) => (
                <Link key={s.id} href={`/store/${s.id}`} className={`card p-0 overflow-hidden hover:shadow-md ${s.isOpen ? '' : 'opacity-60'}`}>
                  <div className="h-32 bg-stone-200 bg-cover bg-center" style={s.coverUrl ? { backgroundImage: `url(${s.coverUrl})` } : {}} />
                  <div className="p-3">
                    <div className="flex items-center justify-between">
                      <b>{s.name}</b>{s.rating && <span className="text-sm">★ {s.rating}</span>}
                    </div>
                    <div className="text-xs text-stone-500">{s.address}</div>
                    <div className="mt-2 text-xs text-stone-700">
                      {s.isOpen ? `${s.etaMinutes} min · ${s.distanceKm} km · delivery ${money(s.deliveryFee)}` : 'Closed now'}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function HomePage() {
  return <Suspense><Home /></Suspense>;
}
