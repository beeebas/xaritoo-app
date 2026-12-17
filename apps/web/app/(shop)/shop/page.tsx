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
    <div className="mx-auto max-w-3xl space-y-5 rounded-[28px] border border-line bg-white p-6 md:p-8">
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
      <div className="relative overflow-hidden rounded-[28px] bg-ink p-7 text-white md:p-9">
        <button onClick={() => setPicking(true)} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20">
          <IconPin className="h-4 w-4 text-marigold" /> {loc.line}, {info.zone.name}
        </button>
        <h1 className="mt-4 max-w-xl text-3xl font-extrabold tracking-tight md:text-4xl">What would you like today?</h1>
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full border-[22px] border-brand/40" />
        <div className="pointer-events-none absolute -bottom-16 right-24 h-40 w-40 rounded-full border-[16px] border-marigold/30" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {info.modules.map((m) =>
          m.kind === 'parcel' ? (
            <Link key={m.id} href="/parcel" className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 font-semibold hover:border-ink">
              <ModIcon slug={m.slug} className="h-7 w-7 text-brand" />{m.name}
            </Link>
          ) : (
            <button key={m.id} onClick={() => setModule(m.slug)} aria-pressed={module === m.slug}
              className={`flex items-center gap-3 rounded-2xl border p-4 text-left font-semibold transition ${module === m.slug ? 'border-brand bg-brand text-white' : 'border-line bg-white hover:border-ink'}`}>
              <ModIcon slug={m.slug} className={`h-7 w-7 ${module === m.slug ? 'text-white' : 'text-brand'}`} />{m.name}
            </button>
          ),
        )}
      </div>

      {module && (
        <>
          <input className="input py-3.5 text-base" placeholder="Search restaurants and stores" value={q} onChange={(e) => setQ(e.target.value)} />
          {!stores ? <Spinner /> : !stores.length ? <Empty>No stores here yet.</Empty> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stores.map((s) => (
                <Link key={s.id} href={`/store/${s.id}`} className={`group overflow-hidden rounded-[22px] border border-line bg-white transition hover:border-ink ${s.isOpen ? '' : 'opacity-60'}`}>
                  <div className="relative h-40 bg-mist bg-cover bg-center" style={s.coverUrl ? { backgroundImage: `url(${s.coverUrl})` } : {}}>
                    {!s.coverUrl && <div className="dhaka absolute inset-x-0 bottom-0 opacity-80" />}
                    {s.isOpen && <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-ink">{s.etaMinutes} min</span>}
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <b className="text-lg leading-tight">{s.name}</b>{s.rating && <span className="shrink-0 rounded-full bg-marigold/20 px-2 py-0.5 text-sm font-semibold">★ {s.rating}</span>}
                    </div>
                    <div className="mt-1 truncate text-sm text-ink-soft">{s.address}</div>
                    <div className="mt-3 text-sm text-ink-soft">
                      {s.isOpen ? <>{s.distanceKm} km away, delivery <b className="text-ink">{money(s.deliveryFee)}</b></> : 'Closed now'}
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
