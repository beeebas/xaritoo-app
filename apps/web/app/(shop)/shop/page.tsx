'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Empty, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useLocation } from '@/lib/hooks';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import type { StoreCard as Store } from '@/lib/types';
import { PromoLink, SponsoredTag, inkOn, useHome } from '@/lib/content';
import { splitModules, useNearbyStores } from '@/lib/live';


type Resolve = { zone: { id: number; name: string } | null; modules: { id: number; slug: string; name: string; kind: string }[] };

/** The owner's banners for the chosen service. */
function ModuleTop({ slug }: { slug: string }) {
  const { data } = useHome(slug);
  const promos = data?.promotions.module ?? [];
  if (!promos.length) return null;
  return (
    <div>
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
  const nearby = useNearbyStores();
  const { data: home } = useHome();
  const [stores, setStores] = useState<Store[] | null>(null);
  const [q, setQ] = useState('');
  const [typed, setTyped] = useState('');
  const [sort, setSort] = useState<Sort>('near');
  const [openOnly, setOpenOnly] = useState(false);
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);

  useEffect(() => {
    if (!loc || !nearby) return;
    setInfo(null);
    api<Resolve>(`/zones/resolve?lat=${loc.lat}&lng=${loc.lng}`).then((r) => {
      setInfo(r);
      const first = splitModules(r.modules.filter((m) => m.kind !== 'parcel'), nearby).open[0] ?? r.modules.find((m) => m.kind === 'goods');
      const wanted = params.get('module');
      setModule((cur) => {
        if (wanted && r.modules.some((m) => m.slug === wanted)) return wanted;
        return cur && r.modules.some((m) => m.slug === cur) ? cur : first?.slug ?? null;
      });
    });
  }, [loc, params, nearby]);

  useEffect(() => {
    if (!loc || !module || !info?.zone) return;
    setStores(null);
    api<Store[]>(`/stores?lat=${loc.lat}&lng=${loc.lng}&module=${module}${q ? `&q=${encodeURIComponent(q)}` : ''}`).then(setStores).catch(() => setStores([]));
  }, [loc, module, info, q]);

  if (!loc || !info) return <Spinner />;
  const goods = info.modules.filter((m) => m.kind !== 'parcel');
  const { open } = splitModules(goods, nearby);
  // The chosen service always keeps its tab, even with no store yet, so a shared link still makes sense.
  const tabs = goods.filter((m) => open.includes(m) || m.slug === module);
  const current = home?.modules.find((m) => m.slug === module);
  if (!info.zone) {
    return (
      <div className="space-y-4">
        <Empty>We don't deliver to {loc.line} yet. We are opening new cities soon.</Empty>
      </div>
    );
  }

  return (
    <div className="white-page space-y-7">
      <div>
        <h1 className="display text-[38px] lg:text-[52px]">{current?.name ?? 'Stores'}</h1>
        <p className="mt-1 text-[16px] text-slate">{current?.tagline ? `${current.tagline}. ` : ''}Delivering in {info.zone.name}.</p>
      </div>

      <div className="no-bar -mx-3 flex gap-6 overflow-x-auto border-b border-line px-3 lg:mx-0 lg:px-0">
        {tabs.map((m) => (
          <button key={m.id} onClick={() => setModule(m.slug)} aria-pressed={module === m.slug}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-[3px] pb-3 pt-1 text-[17px] font-semibold ${module === m.slug ? 'border-brand text-ink' : 'border-transparent text-slate hover:text-ink'}`}>{m.name}</button>
        ))}
      </div>

      {module && (
        <>
          <ModuleTop slug={module} />
          {(q || typed || (stores?.length ?? 0) > 3) && (
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <input className="input py-3 text-base lg:max-w-md" placeholder="Search stores" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Search stores" />
              <div className="no-bar -mx-3 flex gap-2 overflow-x-auto px-3 lg:mx-0 lg:px-0" role="group" aria-label="Sort stores">
                {SORTS.map(([k, label]) => (
                  <button key={k} aria-pressed={sort === k} onClick={() => setSort(k)}
                    className={`h-10 shrink-0 rounded-[10px] border px-4 text-[15px] font-medium ${sort === k ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-ink'}`}>{label}</button>
                ))}
                <button aria-pressed={openOnly} onClick={() => setOpenOnly((v) => !v)}
                  className={`h-10 shrink-0 rounded-[10px] border px-4 text-[15px] font-medium ${openOnly ? 'border-success bg-[#E7F6EC] text-success' : 'border-line bg-white text-ink hover:border-ink'}`}>Open now</button>
              </div>
            </div>
          )}
          {!stores ? <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 4 }, (_, i) => <StoreCardSkeleton key={i} />)}</div> : !stores.length ? (q ? <Empty>No stores match &ldquo;{q}&rdquo;.</Empty> : (
            <div className="max-w-[52ch] py-6">
              <h2 className="display text-[30px]">No {current?.name.toLowerCase() ?? ''} stores in this city yet</h2>
              <p className="mt-2 text-[16px] text-slate">Know a good one, or run one yourself? Listing a store is free.</p>
              <Link href="/vendor" className="btn-primary mt-5 px-6 py-3 text-[16px]">Open your shop</Link>
            </div>
          )) : (
            arrange(stores, sort, openOnly).length ? (
              <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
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
