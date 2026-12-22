'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useRef, useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import ProductCard, { ProductCardSkeleton, ProductHit } from '@/components/ProductCard';
import { IconArrow, IconBike, IconBox, IconShield, IconStore, IconWallet } from '@/components/icons';
import { api } from '@/lib/api';
import { HomeData, HomeSection, ModuleIcon, Promo, PromoLink, SponsoredTag, deepen, inkOn, moduleHref, useHome } from '@/lib/content';
import { useLocation } from '@/lib/hooks';
import { clearViewed, useViewed } from '@/lib/recent';
import type { StoreCard as Store } from '@/lib/types';

type Hits = { items: ProductHit[]; stores: { id: number; moduleId: number }[] };

/** One search request feeds every product row on the page. */
let hitsPromise: Promise<Hits> | null = null;
function useHits() {
  const loc = useLocation();
  const [hits, setHits] = useState<Hits | null>(null);
  useEffect(() => {
    if (!loc) return;
    hitsPromise ??= api<Hits>(`/search?lat=${loc.lat}&lng=${loc.lng}&q=`).catch(() => {
      hitsPromise = null;
      return { items: [], stores: [] };
    });
    hitsPromise.then((r) => setHits({ ...r, items: r.items.filter((i) => i.imageUrl) }));
  }, [loc]);
  return hits;
}

/** Shown until the owner adds hero banners in admin, so the page is never empty. */
const STARTER: Promo[] = [
  { id: -1, placement: 'hero', title: 'Momo, khaja and dinner from restaurants near you', subtitle: 'Hot food from local kitchens, brought by riders from your city.', ctaLabel: 'Order food', linkUrl: '/shop?module=food', imageUrl: null, bgColor: '#FA812F', textColor: '#10284A', sponsored: false, storeId: null },
  { id: -2, placement: 'hero', title: 'Groceries and daily needs without the queue', subtitle: 'Rice, dal, vegetables, snacks and more from your local mart.', ctaLabel: 'Shop groceries', linkUrl: '/shop?module=grocery', imageUrl: null, bgColor: '#16704A', textColor: '#FFFFFF', sponsored: false, storeId: null },
  { id: -3, placement: 'hero', title: 'Send a parcel anywhere in town', subtitle: 'Pickup from your door, a code at both ends and live tracking.', ctaLabel: 'Book a delivery', linkUrl: '/parcel', imageUrl: null, bgColor: '#10284A', textColor: '#FFFFFF', sponsored: false, storeId: null },
];

function Slide({ p, pics }: { p: Promo; pics: ProductHit[] }) {
  const bg = p.bgColor ?? '#FA812F';
  const fg = p.textColor ?? inkOn(bg);
  const btn = fg === '#FFFFFF' ? 'btn-primary' : 'btn-ink';
  return (
    <PromoLink p={p} className="relative grid h-full min-h-[230px] items-center gap-4 p-6 sm:min-h-[300px] sm:grid-cols-[1.1fr_1fr] sm:p-10 xl:grid-cols-[1.35fr_1fr] xl:p-8" style={{ background: bg, color: fg }}>
      <div className="animate-[fade_.4s_ease]">
        {p.sponsored && <div className="mb-2"><SponsoredTag light /></div>}
        <h2 className="max-w-[18ch] text-[26px] font-bold leading-[1.1] tracking-tight sm:text-[38px] xl:text-[32px]">{p.title}</h2>
        {p.subtitle && <p className="mt-3 max-w-[40ch] text-[15px] opacity-85 sm:text-base">{p.subtitle}</p>}
        {p.ctaLabel && p.linkUrl && <span className={`${btn} mt-5 rounded-full px-6 py-3 text-[15px]`}>{p.ctaLabel}</span>}
      </div>
      {p.imageUrl ? (
        <div className="relative hidden h-[240px] sm:block">
          <img src={p.imageUrl} alt="" className="absolute inset-0 h-full w-full rounded-2xl object-cover" />
        </div>
      ) : (
        <div className="relative hidden h-[220px] origin-right sm:block xl:scale-[.7]" aria-hidden>
          {pics.map((x, k) => (
            <img key={x.id} src={x.imageUrl!.replace('w=800', 'w=480')} alt="" loading="lazy"
              className="absolute rounded-2xl object-cover shadow-[0_18px_40px_rgba(0,0,0,.25)]"
              style={[{ width: 200, height: 200, right: 150, top: 10, rotate: '-6deg' }, { width: 170, height: 170, right: 10, top: 0, rotate: '5deg' }, { width: 150, height: 150, right: 60, top: 120, rotate: '-2deg' }][k]} />
          ))}
        </div>
      )}
      {p.imageUrl && <img src={p.imageUrl} alt="" className="mb-4 h-40 w-full rounded-xl object-cover sm:hidden" />}
    </PromoLink>
  );
}

function Carousel({ slides, hits }: { slides: Promo[]; hits: Hits | null }) {
  const [i, setI] = useState(0);
  const paused = useRef(false);
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => { if (!paused.current) setI((x) => (x + 1) % slides.length); }, 6000);
    return () => clearInterval(t);
  }, [slides.length]);
  const k = i % slides.length;
  const pool = hits?.items ?? [];
  return (
    <div className="relative h-full overflow-hidden rounded-2xl" aria-roledescription="carousel"
      onMouseEnter={() => { paused.current = true; }} onMouseLeave={() => { paused.current = false; }}
      onFocus={() => { paused.current = true; }} onBlur={() => { paused.current = false; }}>
      <Slide key={slides[k].id} p={slides[k]} pics={pool.slice(k * 3, k * 3 + 3)} />
      {slides.length > 1 && (
        <div className="absolute bottom-4 left-6 flex gap-1.5 sm:left-10" style={{ color: slides[k].textColor ?? inkOn(slides[k].bgColor) }}>
          {slides.map((x, n) => (
            <button key={x.id} aria-label={`Show slide ${n + 1}`} aria-current={n === k} onClick={() => setI(n)}
              className={`h-1.5 rounded-full transition-all ${n === k ? 'w-6 bg-current' : 'w-1.5 bg-current opacity-40'}`} />
          ))}
        </div>
      )}
    </div>
  );
}

function SideTile({ p }: { p: Promo }) {
  const bg = p.bgColor ?? '#FFFFFF';
  return (
    <PromoLink p={p} className="relative flex flex-col justify-end overflow-hidden rounded-2xl bg-cover bg-center p-5 hover:ring-2 hover:ring-brand"
      style={{ background: p.imageUrl ? `linear-gradient(to top, rgba(16,40,74,.75), rgba(16,40,74,0) 70%), url(${p.imageUrl}) center/cover` : bg, color: p.imageUrl ? '#fff' : p.textColor ?? inkOn(bg) }}>
      {p.sponsored && <span className="absolute right-3 top-3"><SponsoredTag light={!!p.imageUrl} /></span>}
      <div className="text-lg font-bold leading-tight">{p.title}</div>
      {p.subtitle && <p className="mt-1 text-sm opacity-85">{p.subtitle}</p>}
    </PromoLink>
  );
}

function Hero({ data, hits }: { data: HomeData | null; hits: Hits | null }) {
  const slides = data?.promotions.hero.length ? data.promotions.hero : STARTER;
  const side = data?.promotions.side.slice(0, 2) ?? [];
  return (
    <section className="mx-auto max-w-[1280px] px-3 pt-3 lg:px-6 lg:pt-6">
      <div className="grid gap-4 lg:grid-cols-[1fr_300px] xl:grid-cols-[232px_1fr_280px]">
        <nav aria-label="Categories" className="hidden rounded-2xl bg-white py-2 xl:block">
          <ul>
            {(data?.modules ?? []).map((m) => (
              <li key={m.slug}>
                {m.active ? (
                  <Link href={moduleHref(m)} className="group flex items-center gap-3 px-4 py-2 text-[14px] hover:bg-bg hover:text-brand-text">
                    <ModuleIcon icon={m.icon} className="h-[18px] w-[18px] shrink-0 text-slate group-hover:text-brand-text" />
                    <span className="flex-1 truncate">{m.name}</span>
                    <IconArrow className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100" />
                  </Link>
                ) : (
                  <span className="flex items-center gap-3 px-4 py-2 text-[14px] text-slate/70" title={`${m.name} is coming soon`}>
                    <ModuleIcon icon={m.icon} className="h-[18px] w-[18px] shrink-0" />
                    <span className="flex-1 truncate">{m.name}</span><span className="soon">Soon</span>
                  </span>
                )}
              </li>
            ))}
            <li><Link href="/deals" className="group flex items-center gap-3 px-4 py-2 text-[14px] hover:bg-bg hover:text-brand-text"><ModuleIcon icon="tag" className="h-[18px] w-[18px] text-crimson" /><span className="flex-1">Deals and codes</span></Link></li>
            <li><Link href="/shop" className="group flex items-center gap-3 px-4 py-2 text-[14px] hover:bg-bg hover:text-brand-text"><IconStore className="h-[18px] w-[18px] text-slate" /><span className="flex-1">All stores</span></Link></li>
          </ul>
        </nav>
        {data ? <Carousel slides={slides} hits={hits} /> : <div className="min-h-[230px] animate-pulse rounded-2xl bg-white sm:min-h-[300px]" />}
        <div className="hidden grid-rows-2 gap-4 lg:grid">
          {side.length ? side.map((p) => <SideTile key={p.id} p={p} />) : (
            <>
              <Link href="/vendor" className="flex flex-col justify-between rounded-2xl bg-white p-5 hover:ring-2 hover:ring-brand">
                <IconStore className="h-8 w-8 text-brand-text" />
                <div><div className="text-lg font-bold">Sell on {data?.business.name ?? 'Xaritoo'}</div><p className="mt-1 text-sm text-slate">Get orders from customers in your city.</p></div>
              </Link>
              <Link href="/rider" className="flex flex-col justify-between rounded-2xl bg-white p-5 hover:ring-2 hover:ring-brand">
                <IconBike className="h-8 w-8 text-brand-text" />
                <div><div className="text-lg font-bold">Ride and earn</div><p className="mt-1 text-sm text-slate">Choose your hours and deliver near home.</p></div>
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Panel({ s, action, children, tone = 'white' }: { s: HomeSection; action?: ReactNode; children: ReactNode; tone?: 'white' | 'deal' }) {
  return (
    <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6" aria-labelledby={`sec-${s.id}`}>
      <div className={`overflow-hidden rounded-2xl ${tone === 'deal' ? 'bg-gradient-to-b from-[#FFF0E5] to-white' : 'bg-white'}`}>
        <div className="flex items-end justify-between gap-3 px-4 pb-1 pt-4 lg:px-6 lg:pt-5">
          <div>
            <h2 id={`sec-${s.id}`} className="text-[19px] font-bold tracking-tight lg:text-[22px]">{s.title}</h2>
            {s.subtitle && <p className="text-sm text-slate">{s.subtitle}</p>}
          </div>
          {action}
        </div>
        <div className="p-3 lg:p-5 lg:pt-3">{children}</div>
      </div>
    </section>
  );
}

const More = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-text">{children} <IconArrow className="h-4 w-4" /></Link>
);

function Modules({ s, data }: { s: HomeSection; data: HomeData | null }) {
  const mods = data?.modules ?? [];
  return (
    <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6" aria-label={s.title}>
      <ul className="grid grid-cols-4 gap-y-4 rounded-2xl bg-white px-2 py-5 sm:grid-cols-8">
        {(data ? mods : Array.from({ length: 8 }, () => null)).map((m, k) => {
          if (!m) return <li key={k} className="flex flex-col items-center gap-2"><span className="h-14 w-14 animate-pulse rounded-full bg-bg" /><span className="h-3 w-12 rounded bg-bg" /></li>;
          const inner = (
            <>
              <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: m.active ? m.color ?? '#ECEFF3' : '#F1F3F6', color: m.active ? deepen(m.color) : '#56657C' }}>
                <ModuleIcon icon={m.icon} className="h-7 w-7" />
              </span>
              <span className="text-center text-[13px] font-semibold leading-tight">{m.name}</span>
              {!m.active && <span className="-mt-1 text-[10px] font-medium text-slate">Soon</span>}
            </>
          );
          return (
            <li key={m.slug}>
              {m.active
                ? <Link href={moduleHref(m)} className="flex flex-col items-center gap-2 transition-transform active:scale-95" title={m.tagline ?? undefined}>{inner}</Link>
                : <div className="flex flex-col items-center gap-2 opacity-70" aria-disabled="true" title={`${m.name} is coming soon`}>{inner}</div>}
            </li>
          );
        })}
        <li>
          <Link href="/deals" className="flex flex-col items-center gap-2 transition-transform active:scale-95">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FDE2E4] text-[#B4232F]"><ModuleIcon icon="tag" className="h-7 w-7" /></span>
            <span className="text-center text-[13px] font-semibold leading-tight">Deals</span>
          </Link>
        </li>
      </ul>
    </section>
  );
}

const GRID = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4';

function inModule(hits: Hits, data: HomeData | null, slug?: string) {
  if (!slug) return hits.items;
  const m = data?.modules.find((x) => x.slug === slug);
  if (!m) return [];
  const ids = new Set(hits.stores.filter((st) => st.moduleId === m.id).map((st) => st.id));
  return hits.items.filter((i) => ids.has(i.storeId));
}

function Offers({ s, hits, data }: { s: HomeSection; hits: Hits | null; data: HomeData | null }) {
  const deals = hits ? inModule(hits, data, s.module).filter((h) => h.discountPrice !== null && h.discountPrice < h.price).slice(0, s.limit ?? 6) : null;
  if (deals && deals.length < 2) return null;
  return (
    <Panel s={s} tone="deal" action={<More href="/deals">All deals</More>}>
      <ul className={GRID}>{deals ? deals.map((p) => <li key={p.id}><ProductCard p={p} /></li>) : Array.from({ length: 6 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>
    </Panel>
  );
}

function Products({ s, hits, data }: { s: HomeSection; hits: Hits | null; data: HomeData | null }) {
  const [shown, setShown] = useState(s.limit ?? 18);
  const all = hits ? (() => {
    const seen = new Set<number>(); const first: ProductHit[] = []; const rest: ProductHit[] = [];
    for (const h of inModule(hits, data, s.module)) (seen.has(h.storeId) ? rest : (seen.add(h.storeId), first)).push(h);
    return [...first, ...rest];
  })() : null;
  const list = all?.slice(0, shown) ?? null;
  if (list && !list.length) return null;
  return (
    <Panel s={s} action={s.module ? <More href={`/shop?module=${s.module}`}>See all</More> : undefined}>
      <ul className={GRID}>{list ? list.map((p) => <li key={p.id}><ProductCard p={p} /></li>) : Array.from({ length: 12 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>
      {all && all.length > shown && (
        <div className="mt-5 flex justify-center">
          <button className="rounded-full border-2 border-brand px-8 py-2.5 font-semibold text-brand-text hover:bg-brand-soft" onClick={() => setShown((n) => n + 12)}>Load more</button>
        </div>
      )}
    </Panel>
  );
}

/** Seconds left until the sale ends, ticking each second. Without an end time it runs to midnight Nepal time. */
function useCountdown(endsAt?: string) {
  const target = () => {
    if (endsAt) return new Date(endsAt).getTime();
    const npt = new Date(Date.now() + 345 * 60_000);
    npt.setUTCHours(24, 0, 0, 0);
    return npt.getTime() - 345 * 60_000;
  };
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.floor((target() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);
  return left;
}

type Deal = ProductHit & { percentOff: number };
function Flash({ s }: { s: HomeSection }) {
  const loc = useLocation();
  const left = useCountdown(s.endsAt);
  const [deals, setDeals] = useState<Deal[] | null>(null);
  useEffect(() => {
    if (!loc) return;
    api<{ items: Deal[] }>(`/deals?lat=${loc.lat}&lng=${loc.lng}`).then((r) => setDeals(r.items.filter((d) => d.imageUrl).slice(0, s.limit ?? 12))).catch(() => setDeals([]));
  }, [loc, s.limit]);
  if (left === 0 || (deals && deals.length < 3)) return null;
  const hms = left === null ? ['--', '--', '--'] : [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60].map((n) => String(n).padStart(2, '0'));
  return (
    <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6" aria-labelledby={`sec-${s.id}`}>
      <div className="overflow-hidden rounded-2xl bg-white">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 lg:px-6">
          <h2 id={`sec-${s.id}`} className="flex items-center gap-2 text-[19px] font-bold tracking-tight text-crimson lg:text-[22px]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" /></svg>{s.title}
          </h2>
          <div className="flex items-center gap-2 text-sm text-slate" aria-live="off">
            <span>Ends in</span>
            {hms.map((v, i) => (
              <span key={i} className="flex items-center gap-1">
                <span className="min-w-[30px] rounded-md bg-ink px-1.5 py-1 text-center font-bold tabular-nums text-white">{v}</span>{i < 2 && <span className="font-bold text-ink">:</span>}
              </span>
            ))}
          </div>
          <span className="flex-1" />
          <More href="/deals">Shop all deals</More>
        </div>
        <div className="-mx-0 flex snap-x gap-3 overflow-x-auto p-3 lg:grid lg:grid-cols-6 lg:gap-4 lg:overflow-visible lg:p-5">
          {(deals ?? Array.from({ length: 6 }, () => null)).map((d, k) => (
            <div key={d?.id ?? k} className="w-[42%] shrink-0 snap-start sm:w-[28%] lg:w-auto">
              {d ? (
                <div>
                  <ProductCard p={d} />
                  <div className="mt-2 px-0.5">
                    <div className="h-1.5 overflow-hidden rounded-full bg-brand-soft" aria-hidden><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(95, 30 + d.percentOff * 1.5)}%` }} /></div>
                    <div className="mt-1 text-[11px] font-semibold text-crimson">{d.percentOff}% off today</div>
                  </div>
                </div>
              ) : <ProductCardSkeleton />}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Stores({ s }: { s: HomeSection }) {
  const loc = useLocation();
  const [stores, setStores] = useState<Store[] | null>(null);
  useEffect(() => {
    if (!loc) return;
    const mod = s.module ? `&module=${encodeURIComponent(s.module)}` : '';
    api<Store[]>(`/stores?lat=${loc.lat}&lng=${loc.lng}${mod}`).then((r) => setStores(r.slice(0, s.limit ?? 8))).catch(() => setStores([]));
  }, [loc, s.module, s.limit]);
  if (stores && !stores.length) return null;
  return (
    <Panel s={s} action={<More href={s.module ? `/shop?module=${s.module}` : '/shop'}>All stores</More>}>
      <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
        {(stores ?? Array.from({ length: 4 }, () => null)).map((st, k) => (
          <div key={st?.id ?? k} className="w-[78%] shrink-0 snap-start sm:w-[45%] lg:w-auto">{st ? <StoreCard s={st} /> : <StoreCardSkeleton />}</div>
        ))}
      </div>
    </Panel>
  );
}

function Strip({ data }: { data: HomeData | null }) {
  const list = data?.promotions.strip ?? [];
  if (!list.length) return null;
  return (
    <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6" aria-label="Promotions">
      <div className={`grid gap-4 ${list.length > 1 ? 'md:grid-cols-2' : ''}`}>
        {list.slice(0, 4).map((p) => {
          const bg = p.bgColor ?? '#10284A';
          const fg = p.textColor ?? inkOn(bg);
          return (
            <PromoLink key={p.id} p={p} className="relative flex min-h-[120px] items-center gap-5 overflow-hidden rounded-2xl p-5 lg:p-7" style={{ background: bg, color: fg }}>
              <div className="relative z-10 flex-1">
                {p.sponsored && <div className="mb-1.5"><SponsoredTag light /></div>}
                <div className="text-xl font-bold leading-tight lg:text-2xl">{p.title}</div>
                {p.subtitle && <p className="mt-1 text-sm opacity-85">{p.subtitle}</p>}
                {p.ctaLabel && p.linkUrl && <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">{p.ctaLabel}</span>}
              </div>
              {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="h-24 w-24 shrink-0 rounded-xl object-cover sm:h-28 sm:w-36" />}
            </PromoLink>
          );
        })}
      </div>
    </section>
  );
}

function Tiles({ data }: { data: HomeData | null }) {
  const parcel = data?.modules.find((m) => m.kind === 'parcel' && m.active);
  const name = data?.business.name ?? 'Xaritoo';
  return (
    <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6">
      <div className="grid gap-4 md:grid-cols-2">
        {parcel && (
          <Link href="/parcel" className="flex items-center gap-4 rounded-2xl bg-ink p-5 text-white lg:p-7">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-ink"><IconBox className="h-7 w-7" /></span>
            <span className="flex-1">
              <span className="block text-lg font-bold">Send a parcel</span>
              <span className="block text-sm text-white/75">See the price first, then track the rider live.</span>
            </span>
            <IconArrow className="h-5 w-5 shrink-0" />
          </Link>
        )}
        <Link href="/vendor" className="flex items-center gap-4 rounded-2xl bg-brand p-5 text-ink lg:p-7">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white"><IconStore className="h-7 w-7" /></span>
          <span className="flex-1">
            <span className="block text-lg font-bold">Sell on {name}</span>
            <span className="block text-sm text-ink/80">Restaurants, marts and shops welcome. No setup fee.</span>
          </span>
          <IconArrow className="h-5 w-5 shrink-0" />
        </Link>
      </div>
    </section>
  );
}

/** Products this visitor opened lately, kept only in their browser. */
function RecentlyViewed() {
  const viewed = useViewed();
  const [hidden, setHidden] = useState(false);
  if (hidden || viewed.length < 2) return null;
  return (
    <Panel s={{ id: 'viewed', kind: 'products', title: 'Recently viewed', active: true }}
      action={<button className="text-sm font-semibold text-slate hover:text-ink" onClick={() => { clearViewed(); setHidden(true); }}>Clear</button>}>
      <ul className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1">
        {viewed.slice(0, 12).map((p) => <li key={p.id} className="w-[42%] shrink-0 snap-start sm:w-[28%] lg:w-[15.5%]"><ProductCard p={p} /></li>)}
      </ul>
    </Panel>
  );
}

function Trust() {
  return (
    <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6">
      <ul className="grid gap-3 rounded-2xl bg-white p-5 sm:grid-cols-3 lg:p-7">
        {[
          { icon: IconWallet, t: 'eSewa, Khalti or cash', d: 'Pay the way you already do.' },
          { icon: IconShield, t: '4-digit delivery code', d: 'Your order is handed only to you.' },
          { icon: IconBike, t: 'Riders from your city', d: 'Track them live to your door.' },
        ].map((x) => (
          <li key={x.t} className="flex items-start gap-3">
            <x.icon className="mt-0.5 h-6 w-6 shrink-0 text-brand-text" />
            <span><span className="block text-sm font-semibold">{x.t}</span><span className="block text-sm text-slate">{x.d}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Used if the content API cannot be reached, so the page still works. */
const FALLBACK: HomeSection[] = [
  { id: 'hero', kind: 'hero', title: 'Featured', active: true },
  { id: 'modules', kind: 'modules', title: 'Shop by service', active: true },
  { id: 'flash', kind: 'flash', title: 'Flash Sale', active: true, limit: 12 },
  { id: 'offers', kind: 'offers', title: "Today's offers", active: true, limit: 6 },
  { id: 'stores', kind: 'stores', title: 'Popular stores', active: true, limit: 8 },
  { id: 'products', kind: 'products', title: 'Just for you', active: true, limit: 18 },
  { id: 'tiles', kind: 'tiles', title: 'Parcel and selling', active: true },
];

export default function Home() {
  const { data, error } = useHome();
  const hits = useHits();
  const sections = data?.sections ?? (error ? FALLBACK : FALLBACK.slice(0, 2));
  return (
    <>
      <Header />
      <main className="pb-10">
        <h1 className="sr-only">{data?.business.name ?? 'Xaritoo'}: food, groceries, shopping and parcel delivery in Nepal</h1>
        {sections.map((s) => {
          switch (s.kind) {
            case 'hero': return <Hero key={s.id} data={data} hits={hits} />;
            case 'modules': return <div key={s.id}><Modules s={s} data={data} /><RecentlyViewed /></div>;
            case 'flash': return <Flash key={s.id} s={s} />;
            case 'offers': return <Offers key={s.id} s={s} hits={hits} data={data} />;
            case 'stores': return <Stores key={s.id} s={s} />;
            case 'products': return <Products key={s.id} s={s} hits={hits} data={data} />;
            case 'strip': return <Strip key={s.id} data={data} />;
            case 'tiles': return <Tiles key={s.id} data={data} />;
            case 'trust': return <Trust key={s.id} />;
            default: return null;
          }
        })}
      </main>
      <Footer />
    </>
  );
}
