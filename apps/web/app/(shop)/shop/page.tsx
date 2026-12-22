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
import { IconPin } from '@/components/icons';
import { ModuleIcon, PromoLink, SponsoredTag, deepen, inkOn, useHome } from '@/lib/content';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Resolve = { zone: { id: number; name: string } | null; modules: { id: number; slug: string; name: string; kind: string }[] };

function ModIcon({ slug, className }: { slug: string; className?: string }) {
  const { data } = useHome();
  return <ModuleIcon icon={data?.modules.find((m) => m.slug === slug)?.icon ?? null} className={className} />;
}

/** The chosen service's colour band, tagline and the owner's banners for it. */
function ModuleTop({ slug }: { slug: string }) {
  const { data } = useHome(slug);
  const m = data?.module;
  const promos = data?.promotions.module ?? [];
  if (!m) return null;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 rounded-2xl p-5" style={{ background: m.color ?? '#ECEFF3', color: deepen(m.color) }}>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/70"><ModuleIcon icon={m.icon} className="h-7 w-7" /></span>
        <div className="min-w-0">
          <h2 className="text-xl font-bold leading-tight text-ink">{m.name}</h2>
          {m.tagline && <p className="text-sm text-ink/75">{m.tagline}</p>}
        </div>
      </div>
      {!!promos.length && (
        <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 lg:mx-0 lg:grid lg:grid-cols-2 lg:overflow-visible lg:px-0">
          {promos.slice(0, 4).map((p) => {
            const bg = p.bgColor ?? '#10284A';
            return (
              <PromoLink key={p.id} p={p} className="flex w-[85%] shrink-0 snap-start items-center gap-4 rounded-2xl p-5 lg:w-auto" style={{ background: bg, color: p.textColor ?? inkOn(bg) }}>
                <div className="min-w-0 flex-1">
                  {p.sponsored && <div className="mb-1"><SponsoredTag light /></div>}
                  <div className="text-lg font-bold leading-tight">{p.title}</div>
                  {p.subtitle && <p className="mt-1 text-sm opacity-85">{p.subtitle}</p>}
                  {p.ctaLabel && p.linkUrl && <span className="mt-2 inline-block text-sm font-semibold underline underline-offset-4">{p.ctaLabel}</span>}
                </div>
                {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover" />}
              </PromoLink>
            );
          })}
        </div>
      )}
    </div>
  );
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
    <div className="mx-auto max-w-3xl space-y-5 rounded-2xl bg-white p-6 md:p-8">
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
  const [typed, setTyped] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);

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
          <h1 className="mt-1 text-[24px] font-bold tracking-tight lg:text-[28px]">What would you like today?</h1>
        </div>
      </div>

      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 lg:mx-0 lg:px-0">
        {info.modules.map((m) =>
          m.kind === 'parcel' ? (
            <Link key={m.id} href="/parcel" className="flex shrink-0 items-center gap-2 rounded-full bg-white py-2 pl-2 pr-4 text-[15px] font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-brand-text"><ModIcon slug={m.slug} className="h-5 w-5" /></span>{m.name}
            </Link>
          ) : (
            <button key={m.id} onClick={() => setModule(m.slug)} aria-pressed={module === m.slug}
              className={`flex shrink-0 items-center gap-2 rounded-full py-2 pl-2 pr-4 text-[15px] font-semibold transition ${module === m.slug ? 'bg-ink text-white' : 'bg-white text-ink'}`}>
              <span className={`flex h-8 w-8 items-center justify-center rounded-full ${module === m.slug ? 'bg-brand text-ink' : 'bg-brand-soft text-brand-text'}`}><ModIcon slug={m.slug} className="h-5 w-5" /></span>{m.name}
            </button>
          ),
        )}
      </div>

      {module && (
        <>
          <ModuleTop slug={module} />
          <input className="input rounded-full py-3 text-base" placeholder="Search restaurants and stores" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Search stores" />
          {!stores ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StoreCardSkeleton key={i} />)}</div> : !stores.length ? <Empty>{q ? `No stores match "${q}".` : 'No stores here yet. New stores join every week.'}</Empty> : (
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
