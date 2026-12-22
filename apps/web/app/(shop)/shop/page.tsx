'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Empty, ErrorNote, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { CITIES, Loc, saveLocation, useLocation } from '@/lib/hooks';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import type { StoreCard as Store } from '@/lib/types';
import { IconBag, IconBasket, IconBowl, IconBox, IconPin } from '@/components/icons';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Resolve = { zone: { id: number; name: string } | null; modules: { id: number; slug: string; name: string; kind: string }[] };

const ICON: Record<string, (p: { className?: string }) => React.JSX.Element> = { food: IconBowl, grocery: IconBasket, ecommerce: IconBag, parcel: IconBox, pharmacy: IconBag };
function ModIcon({ slug, className }: { slug: string; className?: string }) {
  const I = ICON[slug] ?? IconBag;
  return <I className={className} />;
}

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
    <div className="mx-auto max-w-3xl space-y-5 rounded-[20px] border border-line bg-white p-6 md:p-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Where should we deliver?</h1>
        <p className="mt-1 text-ink-soft">Choose your city, share your location, or tap the map to drop a pin.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={gps}><IconPin className="h-4 w-4" /> Use my location</button>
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
  const [stores, setStores] = useState<Store[] | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => { setPicking(params.get('pick') === '1'); }, [params]);

  useEffect(() => {
    if (!loc) return;
    setInfo(null);
    api<Resolve>(`/zones/resolve?lat=${loc.lat}&lng=${loc.lng}`).then((r) => {
      setInfo(r);
      const first = r.modules.find((m) => m.kind === 'goods');
      const wanted = params.get('module');
      setModule((cur) => {
        if (wanted && r.modules.some((m) => m.slug === wanted)) return wanted;
        return cur && r.modules.some((m) => m.slug === cur) ? cur : first?.slug ?? null;
      });
    });
  }, [loc, params]);

  useEffect(() => {
    if (!loc || !module || !info?.zone) return;
    setStores(null);
    api<Store[]>(`/stores?lat=${loc.lat}&lng=${loc.lng}&module=${module}${q ? `&q=${encodeURIComponent(q)}` : ''}`).then(setStores).catch(() => setStores([]));
  }, [loc, module, info, q]);

  if (picking) return <LocationPicker onDone={() => setPicking(false)} />;
  if (!loc || !info) return <Spinner />;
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <button onClick={() => setPicking(true)} className="inline-flex items-center gap-1.5 text-sm text-slate hover:text-ink">
            <IconPin className="h-4 w-4 text-brand-text" /> {loc.line}, {info.zone.name} <span className="link">Change</span>
          </button>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight">What would you like today?</h1>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {info.modules.map((m) =>
          m.kind === 'parcel' ? (
            <Link key={m.id} href="/parcel" className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-4 font-semibold hover:border-slate">
              <ModIcon slug={m.slug} className="h-7 w-7 text-slate" />{m.name}
            </Link>
          ) : (
            <button key={m.id} onClick={() => setModule(m.slug)} aria-pressed={module === m.slug}
              className={`flex items-center gap-3 rounded-[14px] border p-4 text-left font-semibold transition ${module === m.slug ? 'border-brand bg-brand-soft text-ink' : 'border-line bg-white hover:border-slate'}`}>
              <ModIcon slug={m.slug} className={`h-7 w-7 ${module === m.slug ? 'text-brand-text' : 'text-slate'}`} />{m.name}
            </button>
          ),
        )}
      </div>

      {module && (
        <>
          <input className="input py-3.5 text-base" placeholder="Search restaurants and stores" value={q} onChange={(e) => setQ(e.target.value)} />
          {!stores ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StoreCardSkeleton key={i} />)}</div> : !stores.length ? <Empty>No stores here yet.</Empty> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {stores.map((s) => <StoreCard key={s.id} s={s} />)}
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
