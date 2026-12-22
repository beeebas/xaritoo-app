'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Empty, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useLocation } from '@/lib/hooks';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import type { StoreCard as Store } from '@/lib/types';
import { ModuleIcon, PromoLink, SponsoredTag, deepen, inkOn, useHome } from '@/lib/content';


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


function Home() {
  const params = useSearchParams();
  const loc = useLocation();
  const [info, setInfo] = useState<Resolve | null>(null);
  const [module, setModule] = useState<string | null>(null);
  const [stores, setStores] = useState<Store[] | null>(null);
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);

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

  if (!loc || !info) return <Spinner />;
  if (!info.zone) {
    return (
      <div className="space-y-4">
        <Empty>We don't deliver to {loc.line} yet. We are opening new cities soon.</Empty>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight lg:text-[28px]">What would you like today?</h1>
          <p className="mt-0.5 text-slate">Stores delivering in {info.zone.name}.</p>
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
