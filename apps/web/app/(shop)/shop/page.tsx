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


type Sort = 'near' | 'fast' | 'fee' | 'top';
const SORTS: [Sort, string][] = [['near', 'Nearest'], ['fast', 'Fastest'], ['fee', 'Lowest delivery'], ['top', 'Top rated']];
/** Sponsored stores stay first (the API pins them); the rest follow the chosen order. */
function arrange(list: Store[], sort: Sort, openOnly: boolean) {
  const rest = list.filter((s) => !openOnly || s.isOpen);
  const key: Record<Sort, (s: Store) => number> = {
    near: (s) => s.distanceKm, fast: (s) => s.etaMinutes ?? 0, fee: (s) => s.deliveryFee ?? 0, top: (s) => -(s.rating ?? 0),
  };
  const pinned = rest.filter((s) => s.sponsored);
  const others = rest.filter((s) => !s.sponsored).sort((a, b) => key[sort](a) - key[sort](b) || Number(b.isOpen) - Number(a.isOpen));
  return [...pinned, ...others];
}

function Home() {
  const params = useSearchParams();
  const loc = useLocation();
  const [info, setInfo] = useState<Resolve | null>(null);
  const [module, setModule] = useState<string | null>(null);
  const [stores, setStores] = useState<Store[] | null>(null);
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [sort, setSort] = useState<Sort>('near');
  const [openOnly, setOpenOnly] = useState(false);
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
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <input className="input rounded-full py-3 text-base lg:max-w-md" placeholder="Search restaurants and stores" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Search stores" />
            <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 lg:mx-0 lg:px-0 lg:pb-0" role="group" aria-label="Sort stores">
              {SORTS.map(([k, label]) => (
                <button key={k} aria-pressed={sort === k} onClick={() => setSort(k)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${sort === k ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-ink'}`}>{label}</button>
              ))}
              <button aria-pressed={openOnly} onClick={() => setOpenOnly((v) => !v)}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${openOnly ? 'border-success bg-[#E7F6EC] text-success' : 'border-line bg-white text-ink hover:border-ink'}`}>Open now</button>
            </div>
          </div>
          {!stores ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StoreCardSkeleton key={i} />)}</div> : !stores.length ? <Empty>{q ? `No stores match "${q}".` : 'No stores here yet. New stores join every week.'}</Empty> : (
            arrange(stores, sort, openOnly).length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {arrange(stores, sort, openOnly).map((s) => <StoreCard key={s.id} s={s} />)}
              </div>
            ) : <Empty>No stores are open right now. Turn off &ldquo;Open now&rdquo; to see all of them.</Empty>
          )}
        </>
      )}
    </div>
  );
}

export default function HomePage() {
  return <Suspense><Home /></Suspense>;
}
