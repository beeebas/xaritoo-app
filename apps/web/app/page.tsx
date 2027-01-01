'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useRef, useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import ProductCard, { ProductCardSkeleton, ProductHit, QuickAdd, ServiceRow, fromPrice } from '@/components/ProductCard';
import Cover from '@/components/Cover';
import { IconBike, IconBox, IconStore } from '@/components/icons';
import { itemPath } from '@/lib/slug';
import { money, thumb } from '@/lib/format';
import { splitModules, useNearbyStores } from '@/lib/live';
import { api } from '@/lib/api';
import { HomeData, HomeSection, ModuleIcon, Promo, PromoLink, SponsoredTag, inkOn, moduleHref, useHome } from '@/lib/content';
import { useLocation } from '@/lib/hooks';
import { clearViewed, useViewed } from '@/lib/recent';
import type { StoreCard as Store } from '@/lib/types';

type Hits = { items: ProductHit[]; stores: { id: number; moduleId: number }[] };

/** One search request feeds every product row on the page. */
const hitsBy = new Map<string, Promise<Hits>>();
function useHits() {
  const loc = useLocation();
  const [hits, setHits] = useState<Hits | null>(null);
  useEffect(() => {
    if (!loc) return;
    let on = true;
    const key = `${loc.lat},${loc.lng}`;
    if (!hitsBy.has(key)) {
      hitsBy.set(key, api<Hits>(`/search?lat=${loc.lat}&lng=${loc.lng}&q=`).catch(() => { hitsBy.delete(key); return { items: [], stores: [] }; }));
    }
    setHits(null);
    // Items with a photo first; the rest follow.
    hitsBy.get(key)!.then((r) => { if (on) setHits({ ...r, items: [...r.items.filter((i) => i.imageUrl), ...r.items.filter((i) => !i.imageUrl)] }); });
    return () => { on = false; };
  }, [loc]);
  return hits;
}

type Banner = { key: string; href: string; title: string; text?: string | null; cta?: string | null; image?: string | null; dark: boolean; bg: string; promo?: Promo };

/** One banner: words on the left, a photo filling the right. */
function Slide({ b }: { b: Banner }) {
  const body = (
    <>
      <div className="relative z-10 flex w-[62%] flex-col items-start justify-center p-5 pb-9 sm:w-[54%] sm:p-9 lg:p-11">
        {b.promo?.sponsored && <div className="mb-2"><SponsoredTag light={b.dark} /></div>}
        <h2 className="text-balance text-[21px] font-bold leading-[1.18] tracking-[-.015em] sm:text-[30px] lg:text-[36px]">{b.title}</h2>
        {b.text && <p className={`mt-2 line-clamp-2 max-w-[38ch] text-[13.5px] sm:mt-3 sm:text-[16px] ${b.dark ? 'text-white/80' : 'text-slate'}`}>{b.text}</p>}
        {b.cta && <span className={`${b.dark ? 'btn-primary' : 'btn-ink'} mt-4 sm:mt-6 sm:px-6 sm:py-3 sm:text-[15px]`}>{b.cta}</span>}
      </div>
      {b.image && <img src={b.image} alt="" className="absolute inset-y-0 right-0 h-full w-[42%] object-cover sm:w-[48%]" />}
    </>
  );
  const cls = `relative flex h-full w-full shrink-0 snap-start overflow-hidden ${b.dark ? 'text-white' : 'text-ink'}`;
  return b.promo ? <PromoLink p={b.promo} className={cls} style={{ background: b.bg }}>{body}</PromoLink> : <Link href={b.href} className={cls} style={{ background: b.bg }}>{body}</Link>;
}

/** Banners in a swipeable row that moves on by itself until someone touches it. */
function Carousel({ banners }: { banners: Banner[] }) {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const held = useRef(false);
  const go = (n: number) => { const el = row.current; if (el) el.scrollTo({ left: ((n + banners.length) % banners.length) * el.clientWidth, behavior: 'smooth' }); };
  const now = useRef(0);
  now.current = at;
  useEffect(() => {
    if (banners.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => { if (!held.current && !document.hidden) go(now.current + 1); }, 5500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banners.length]);
  return (
    <div className="group relative h-full overflow-hidden rounded-xl border border-line" role="group" aria-roledescription="carousel" aria-label="Featured"
      onPointerEnter={() => { held.current = true; }} onPointerLeave={() => { held.current = false; }} onFocus={() => { held.current = true; }} onBlur={() => { held.current = false; }}>
      <div ref={row} className="no-bar flex h-full snap-x snap-mandatory overflow-x-auto" onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {banners.map((b) => <Slide key={b.key} b={b} />)}
      </div>
      {banners.length > 1 && (
        <>
          {([['Previous', -1, 'right-16', 'm14 6-6 6 6 6'], ['Next', 1, 'right-4', 'm10 6 6 6-6 6']] as const).map(([label, d, side, path]) => (
            <button key={label} aria-label={label} onClick={() => go(at + d)} className={`absolute bottom-4 ${side} hidden h-10 w-10 items-center justify-center rounded-full bg-white text-ink opacity-0 shadow-[0_2px_10px_rgba(16,40,74,.2)] transition-opacity focus-visible:opacity-100 group-hover:opacity-100 lg:flex`}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={path} /></svg>
            </button>
          ))}
          <div className="absolute bottom-3.5 left-5 flex gap-1.5 sm:left-9 lg:left-11" aria-hidden>
            {banners.map((b, n) => <span key={b.key} className={`h-1.5 rounded-full transition-all ${n === at ? 'w-5 bg-brand' : `w-1.5 ${banners[at]?.dark ? 'bg-white/40' : 'bg-ink/25'}`}`} />)}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Top of the page: the services, then banners. The owner's banners come first; after them, banners made
 * from what is really on sale in this city, so the page never advertises something nobody sells.
 */
function Hero({ data, hits }: { data: HomeData | null; hits: Hits | null }) {
  const side = data?.promotions.side.slice(0, 2) ?? [];
  const pics = (hits?.items ?? []).filter((i) => i.imageUrl && i.storeOpen !== false && fromPrice(i) > 0);
  const service = pics.filter(isService).sort((a, b) => fromPrice(a) - fromPrice(b))[0];
  const goods = pics.filter((i) => !isService(i)).sort((a, b) => fromPrice(b) - fromPrice(a));
  const from = (i: ProductHit) => Math.min(...pics.filter((x) => x.storeId === i.storeId).map(fromPrice));
  const banners: Banner[] = (data?.promotions.hero ?? []).map((p) => {
    const bg = p.bgColor ?? '#10284A';
    return { key: `p${p.id}`, href: p.linkUrl ?? '/', title: p.title, text: p.subtitle, cta: p.linkUrl ? p.ctaLabel : null, image: p.imageUrl, bg, dark: inkOn(bg) === '#FFFFFF', promo: p };
  });
  const sellers = goods.filter((g, n) => goods.findIndex((x) => x.storeId === g.storeId) === n).slice(0, 2);
  for (const g of sellers) banners.push({ key: `g${g.id}`, href: `/store/${g.storeId}`, title: `Shop ${g.storeName}`, text: `${g.name.split(',')[0]} and more, from ${money(from(g))}.`, cta: 'Shop now', image: thumb(g.imageUrl, 900), dark: false, bg: '#FFF4EB' });
  if (service) banners.push({ key: 's', href: '/shop?module=services', title: 'Book help at home', text: 'Pick a day and time that suits you. Agree the details in chat.', cta: 'See services', image: thumb(service.imageUrl, 900), dark: true, bg: '#10284A' });
  const parcel = data?.modules.some((m) => m.kind === 'parcel' && m.active);
  const tiles = [
    parcel && { href: '/parcel', Icon: IconBox, title: 'Send a parcel', text: 'See the price before you book', bg: '#EFF4FA' },
    { href: '/vendor', Icon: IconStore, title: `Sell on ${data?.business.name ?? 'Xaritoo'}`, text: 'Take orders from your whole city', bg: '#F5F7F9' },
  ].filter((t): t is { href: string; Icon: typeof IconBox; title: string; text: string; bg: string } => !!t);
  return (
    <section className={`${WRAP} pt-4 lg:pt-6`}>
      <div className="grid gap-3 lg:h-[360px] lg:grid-cols-[1fr_340px] lg:gap-4">
        <div className="h-[212px] min-w-0 sm:h-[300px] lg:h-full">{!data || !hits ? <div className="skeleton h-full" /> : banners.length > 0 && <Carousel banners={banners} />}</div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1 lg:gap-4">
          {side.length ? side.map((p) => <SideTile key={p.id} p={p} />) : tiles.map(({ href, Icon, title, text, bg }) => (
            <Link key={href} href={href} className="group flex flex-col justify-between gap-4 rounded-xl border border-line p-4 lg:p-5" style={{ background: bg }}>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-brand-text lg:h-12 lg:w-12"><Icon className="h-5 w-5 lg:h-6 lg:w-6" /></span>
              <span><span className="block text-[15px] font-semibold group-hover:text-brand-text lg:text-[18px]">{title}</span><span className="mt-0.5 block text-[13px] text-slate lg:text-[14px]">{text}</span></span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function SideTile({ p }: { p: Promo }) {
  const bg = p.bgColor ?? '#10284A';
  return (
    <PromoLink p={p} className="relative flex min-h-[130px] flex-col justify-end overflow-hidden rounded-xl p-4 lg:p-5"
      style={{ background: p.imageUrl ? `linear-gradient(to top, rgba(16,40,74,.85), rgba(16,40,74,0) 75%), url(${p.imageUrl}) center/cover` : bg, color: p.imageUrl ? '#fff' : p.textColor ?? inkOn(bg) }}>
      {p.sponsored && <span className="absolute right-3 top-3"><SponsoredTag light={!!p.imageUrl} /></span>}
      <div className="text-[16px] font-semibold lg:text-[19px]">{p.title}</div>
      {p.subtitle && <p className="mt-0.5 text-[13px]">{p.subtitle}</p>}
    </PromoLink>
  );
}

const WRAP = 'mx-auto max-w-[1320px] px-4 lg:px-6';

/** A titled part of the page. The page itself is white; a tone turns the section into a full-width band. */
function Panel({ s, action, children, tone }: { s: { id: string; title: string; subtitle?: string }; action?: ReactNode; children: ReactNode; tone?: string }) {
  return (
    <section className={tone ? 'mt-10 py-8 lg:mt-14 lg:py-12' : 'mt-10 lg:mt-14'} style={{ background: tone }} aria-labelledby={`sec-${s.id}`}>
      <div className={WRAP}>
        <div className="mb-4 flex items-end justify-between gap-4 lg:mb-5">
          <div className="min-w-0">
            <h2 id={`sec-${s.id}`} className="display text-[20px] lg:text-[26px]">{s.title}</h2>
            {s.subtitle && <p className="mt-0.5 text-[14px] text-slate">{s.subtitle}</p>}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

const More = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="shrink-0 pb-0.5 text-[14.5px] font-semibold text-brand-text underline-offset-4 hover:underline">{children}</Link>
);

/** Every service as an app-style icon. Ones without a store in this city yet are marked Soon and do not open. */
function Modules({ s, data }: { s: HomeSection; data: HomeData | null }) {
  const stores = useNearbyStores();
  const { open, waiting } = splitModules(data?.modules ?? [], stores);
  const ready = !!data && !!stores;
  if (ready && !open.length) return null;
  const tile = 'flex flex-col items-center gap-2 text-center';
  const pad = 'flex h-14 w-14 items-center justify-center rounded-2xl sm:h-16 sm:w-16';
  return (
    <section className={`${WRAP} mt-7 lg:mt-8`} aria-label={s.title}>
      <ul className="grid grid-cols-4 gap-x-2 gap-y-5 rounded-xl border-line sm:gap-x-4 lg:flex lg:justify-between lg:border lg:px-8 lg:py-6">
        {!ready && Array.from({ length: 8 }, (_, k) => <li key={k} className={tile}><span className={`skeleton ${pad}`} /></li>)}
        {ready && open.map((m) => (
          <li key={m.slug}><Link href={moduleHref(m)} className={`group ${tile}`}>
            <span className={`${pad} bg-brand-soft text-brand-text transition-colors group-hover:bg-brand group-hover:text-ink`}><ModuleIcon icon={m.icon} className="h-7 w-7" /></span>
            <span className="text-[13px] font-semibold leading-tight sm:text-[14px]">{m.name}</span>
          </Link></li>
        ))}
        {ready && waiting.map((m) => (
          <li key={m.slug} className={`${tile} text-slate`}>
            <span className={`relative ${pad} bg-bg text-slate/70`}><ModuleIcon icon={m.icon} className="h-7 w-7" /><span className="absolute -top-1.5 right-[-8px] rounded-md bg-slate px-1.5 py-0.5 text-[10.5px] font-semibold text-white">Soon</span></span>
            <span className="text-[13px] font-medium leading-tight sm:text-[14px]">{m.name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const isService = (p: ProductHit) => !!p.details?.durationMin;
const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4';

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
    <Panel s={s} tone="#FFF4EB" action={<More href="/deals">All deals</More>}>
      <ul className={GRID}>{deals ? deals.map((p) => <li key={p.id}><ProductCard p={p} deal /></li>) : Array.from({ length: 6 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>
    </Panel>
  );
}

/** Everything else on sale: goods in a grid, bookable services as rows underneath. */
function Products({ s, hits, data }: { s: HomeSection; hits: Hits | null; data: HomeData | null }) {
  const step = 10;
  const [shown, setShown] = useState(step);
  const [cat, setCat] = useState<string | null>(null);
  const all = hits ? inModule(hits, data, s.module) : null;
  const goods = all?.filter((i) => !isService(i)) ?? null;
  const services = all?.filter(isService).slice(0, 8) ?? [];
  const cats = [...new Set((goods ?? []).map((i) => i.categoryName?.trim()).filter((c): c is string => !!c))];
  const list = goods?.filter((i) => !cat || i.categoryName?.trim() === cat) ?? null;
  const oneStore = new Set((goods ?? []).map((i) => i.storeId)).size === 1 ? goods![0] : null;
  return (
    <>
      {(!goods || goods.length > 0) && (
        <Panel s={oneStore ? { ...s, title: s.title, subtitle: `From ${oneStore.storeName}` } : s} action={<More href={oneStore ? `/store/${oneStore.storeId}` : s.module ? `/shop?module=${s.module}` : '/search'}>{oneStore ? 'Visit store' : 'See all'}</More>}>
          {cats.length > 1 && (
            <div className="no-bar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filter by category">
              {[null, ...cats].map((c) => (
                <button key={c ?? 'all'} aria-pressed={cat === c} onClick={() => { setCat(c); setShown(step); }}
                  className={`h-9 shrink-0 rounded-lg border px-3.5 text-[14px] font-medium transition-colors ${cat === c ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink'}`}>{c ?? 'All'}</button>
              ))}
            </div>
          )}
          <ul className={GRID}>{list ? list.slice(0, shown).map((p) => <li key={p.id}><ProductCard p={p} showStore={!oneStore} /></li>) : Array.from({ length: 10 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>
          {list && list.length > shown && (
            <button className="btn-secondary mx-auto mt-6 flex w-full py-3 text-[15px] sm:w-auto sm:px-10" onClick={() => setShown((n) => n + step)}>Show {Math.min(step, list.length - shown)} more</button>
          )}
        </Panel>
      )}
      {services.length > 0 && (
        <Panel s={{ id: `${s.id}-services`, title: 'Help at home', subtitle: 'Pick a day and time. You settle the details in chat.' }} tone="#F5F7F9">
          <ul className={`grid gap-3 lg:gap-4 ${services.length % 4 === 0 ? 'lg:grid-cols-4' : services.length < 3 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'}`}>{services.map((p) => <li key={p.id}><ServiceRow p={p} /></li>)}</ul>
        </Panel>
      )}
    </>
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
    api<{ items: Deal[] }>(`/deals?lat=${loc.lat}&lng=${loc.lng}`).then((r) => setDeals([...r.items.filter((d) => d.imageUrl), ...r.items.filter((d) => !d.imageUrl)].slice(0, s.limit ?? 12))).catch(() => setDeals([]));
  }, [loc, s.limit]);
  if (left === 0 || (deals && deals.length < 3)) return null;
  const hms = left === null ? ['--', '--', '--'] : [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60].map((n) => String(n).padStart(2, '0'));
  return (
    <section className={`${WRAP} mt-10 lg:mt-14`} aria-labelledby={`sec-${s.id}`}>
      <div>
        <div className="mb-5 flex items-center gap-x-3 sm:gap-x-4">
          <h2 id={`sec-${s.id}`} className="display flex shrink-0 items-center gap-1.5 text-[22px] text-crimson lg:text-[28px]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" /></svg>{s.title}
          </h2>
          <div className="flex items-center gap-2 text-sm text-slate" aria-live="off">
            <span className="hidden sm:inline">Ends in</span>
            {hms.map((v, i) => (
              <span key={i} className="flex items-center gap-1">
                <span className="min-w-[26px] rounded-md bg-ink px-1 py-0.5 text-center text-[13px] font-bold tabular-nums text-white sm:min-w-[30px] sm:px-1.5 sm:py-1 sm:text-sm">{v}</span>{i < 2 && <span className="font-bold text-ink">:</span>}
              </span>
            ))}
          </div>
          <span className="flex-1" />
          <More href="/deals"><span className="hidden sm:inline">Shop all deals</span><span className="sm:hidden">All</span></More>
        </div>
        <div className="no-bar -mx-4 flex scroll-px-4 snap-x gap-3 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:px-0">
          {(deals ?? Array.from({ length: 6 }, () => null)).map((d, k) => (
            <div key={d?.id ?? k} className="flex w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-auto">
              {d ? (
                <ProductCard p={d} deal />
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
      <div className={`no-bar -mx-4 flex scroll-px-4 snap-x gap-4 overflow-x-auto px-4 lg:mx-0 lg:grid lg:gap-4 lg:overflow-visible lg:px-0 ${stores && stores.length < 3 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'}`}>
        {(stores ?? Array.from({ length: 4 }, () => null)).map((st, k) => (
          <div key={st?.id ?? k} className="w-[78%] shrink-0 snap-start sm:w-[45%] lg:w-auto">{st ? <StoreCard s={st} wide={stores!.length < 3} /> : <StoreCardSkeleton />}</div>
        ))}
      </div>
    </Panel>
  );
}

function Strip({ data }: { data: HomeData | null }) {
  const list = data?.promotions.strip ?? [];
  if (!list.length) return null;
  return (
    <section className={`${WRAP} mt-10 lg:mt-14`} aria-label="Promotions">
      <div className={`grid gap-4 ${list.length > 1 ? 'md:grid-cols-2' : ''}`}>
        {list.slice(0, 4).map((p) => {
          const bg = p.bgColor ?? '#10284A';
          const fg = p.textColor ?? inkOn(bg);
          return (
            <PromoLink key={p.id} p={p} className="relative flex min-h-[120px] items-center gap-5 overflow-hidden rounded-2xl p-5 lg:p-7" style={{ background: bg, color: fg }}>
              <div className="relative z-10 flex-1">
                {p.sponsored && <div className="mb-1.5"><SponsoredTag light /></div>}
                <div className="display text-[20px] lg:text-[24px]">{p.title}</div>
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
  const name = data?.business.name ?? 'Xaritoo';
  const list = [
    { href: '/vendor', Icon: IconStore, title: `Sell on ${name}`, text: 'List your shop, restaurant or service and take orders from your whole city. There is no setup fee.', cta: 'Open your shop' },
    { href: '/rider', Icon: IconBike, title: 'Ride and earn', text: 'Deliver near home in the hours you choose. You keep most of every delivery fee, and all of your tips.', cta: 'Become a rider' },
  ];
  return (
    <section className={`${WRAP} mb-12 mt-10 lg:mb-16 lg:mt-14`} aria-label={`Work with ${name}`}>
      <div className="grid gap-3 md:grid-cols-2 lg:gap-4">
        {list.map(({ href, Icon, title, text, cta }) => (
          <div key={href} className="flex flex-col items-start rounded-xl border border-line p-5 lg:p-7">
            <Icon className="h-8 w-8 text-brand-text" />
            <h2 className="mt-3 text-[18px] font-bold lg:text-[21px]">{title}</h2>
            <p className="mb-5 mt-1 max-w-[52ch] text-[14.5px] text-slate">{text}</p>
            <Link href={href} className="btn-ink mt-auto">{cta}</Link>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Products this visitor opened lately, kept only in their browser. Anything no longer on sale here is left out. */
function RecentlyViewed({ hits }: { hits: Hits | null }) {
  const viewed = useViewed();
  const [hidden, setHidden] = useState(false);
  const now = new Map((hits?.items ?? []).map((i) => [i.id, i]));
  const list = viewed.map((v) => now.get(v.id)).filter((x): x is ProductHit => !!x);
  if (hidden || list.length < 3) return null;
  return (
    <Panel s={{ id: 'viewed', title: 'You looked at' }}
      action={<button className="pb-1 text-[15px] font-semibold text-slate hover:text-ink" onClick={() => { clearViewed(); setHidden(true); }}>Clear</button>}>
      <ul className="no-bar -mx-4 flex scroll-px-4 snap-x gap-3 overflow-x-auto px-4 lg:mx-0 lg:gap-4 lg:px-0">
        {list.slice(0, 12).map((p) => <li key={p.id} className="flex w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[18.9%]"><ProductCard p={p} /></li>)}
      </ul>
    </Panel>
  );
}

/** What a customer can count on, in one quiet strip. */
function Trust() {
  const points = [
    { t: 'Cash on delivery', d: 'Pay when your order arrives', i: 'M3 7h18v10H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M6.500 12h.01M17.500 12h.01' },
    { t: 'Live tracking', d: 'Follow your rider on the map', i: 'M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5' },
    { t: 'Delivery code', d: 'Handed over only with your code', i: 'M12 3 5 6v5.500c0 4.300 2.900 7.600 7 9.500 4.100-1.900 7-5.200 7-9.500V6zM9 12l2.200 2.200L15.200 10' },
  ];
  return (
    <section className={`${WRAP} mt-7 lg:mt-8`} aria-label="Ordering with Xaritoo">
      <ul className="no-bar -mx-4 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:gap-4">
        {points.map((x) => (
          <li key={x.t} className="flex min-w-[230px] items-center gap-3 rounded-xl bg-[#F5F7F9] px-4 py-3.5">
            <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-brand-text" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={x.i} /></svg>
            <span className="leading-snug"><b className="block text-[14.5px] font-semibold">{x.t}</b><span className="text-[13px] text-slate">{x.d}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One row of picture tiles for the biggest item categories that have a photo. Each opens a search. */
function Categories({ s, hits }: { s: HomeSection; hits: Hits | null }) {
  const by = new Map<string, { name: string; count: number; image: string | null }>();
  for (const i of hits?.items ?? []) {
    const name = i.categoryName?.trim();
    if (!name || /^(other|others|misc|general)$/i.test(name)) continue;
    const g = by.get(name.toLowerCase());
    if (g) { g.count++; g.image ??= i.imageUrl; } else by.set(name.toLowerCase(), { name, count: 1, image: i.imageUrl });
  }
  const groups = [...by.values()].filter((g) => g.image).sort((a, b) => b.count - a.count).slice(0, Math.min(s.limit ?? 8, 8));
  // With few categories the filter above the products already does this job.
  if (by.size < 12 || groups.length < 6) return null;
  return (
    <Panel s={s} action={<More href="/search">Browse all</More>}>
      <ul className="no-bar -mx-4 flex gap-3 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-8 lg:gap-4 lg:px-0">
        {groups.map((g) => (
          <li key={g.name} className="w-[120px] shrink-0 lg:w-auto">
            <Link href={`/search?q=${encodeURIComponent(g.name)}`} className="group block">
              <span className="plate block aspect-square overflow-hidden rounded-xl"><img src={thumb(g.image, 240)} alt="" loading="lazy" className="h-full w-full object-cover" /></span>
              <span className="mt-2 block text-[15px] font-medium leading-tight group-hover:underline group-hover:underline-offset-2">{g.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function RankRow({ p, note }: { p: ProductHit; note: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-white p-2.5">
      <Link href={itemPath(p)} className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-bg">
        {p.imageUrl ? <img src={thumb(p.imageUrl, 160)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Cover name={p.name} size="sm" />}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={itemPath(p)} className="line-clamp-1 text-[14px] font-medium hover:underline">{p.name}</Link>
        <div className="text-[12px] text-slate">{note}</div>
        <div className="mt-0.5 flex items-baseline gap-1.5">
          <b className="text-[15px] text-brand-text">{money(p.variations?.length ? Math.min(...p.variations.map((v) => v.price)) : p.discountPrice ?? p.price)}</b>
          {p.discountPrice !== null && p.discountPrice < p.price && !p.variations?.length && <s className="text-[11px] text-slate">{money(p.price)}</s>}
        </div>
      </div>
      <QuickAdd p={p} />
    </li>
  );
}

/** A feature card beside two short lists: best rated, and biggest price cuts. */
function Ranked({ s, hits }: { s: HomeSection; hits: Hits | null }) {
  if (!hits) return null;
  const rated = hits.items.filter((i) => (i.ratingCount ?? 0) > 0)
    .sort((a, b) => b.ratingSum! / b.ratingCount! - a.ratingSum! / a.ratingCount! || b.ratingCount! - a.ratingCount!).slice(0, 3);
  const pct = (i: ProductHit) => (i.discountPrice !== null && i.discountPrice < i.price ? 1 - i.discountPrice / i.price : 0);
  const savings = hits.items.filter((i) => pct(i) > 0 && !rated.includes(i)).sort((a, b) => pct(b) - pct(a)).slice(0, 3);
  const fresh = hits.items.filter((i) => !rated.includes(i) && !savings.includes(i)).slice(0, 3);
  const first = rated.length >= 2 ? { title: 'Top rated', list: rated, note: (p: ProductHit) => <><span className="text-brand">★</span> {(p.ratingSum! / p.ratingCount!).toFixed(1)} from {p.ratingCount} {p.ratingCount === 1 ? 'review' : 'reviews'}</> }
    : { title: 'New in', list: fresh, note: (p: ProductHit) => p.storeName };
  const second = { title: 'Biggest savings', list: savings, note: (p: ProductHit) => <span className="font-semibold text-crimson">{Math.round(pct(p) * 100)}% off at {p.storeName}</span> };
  if (first.list.length < 2 || second.list.length < 2) return null;
  return (
    <Panel s={s} tone="#F5F7F9">
      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
        {[first, second].map((col) => (
          <div key={col.title}>
            <h3 className="mb-3 text-[18px] font-bold">{col.title}</h3>
            <ul className="space-y-3">{col.list.map((p) => <RankRow key={p.id} p={p} note={col.note(p)} />)}</ul>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** Used if the content API cannot be reached, so the page still works. */
const FALLBACK: HomeSection[] = [
  { id: 'hero', kind: 'hero', title: 'Featured', active: true },
  { id: 'trust', kind: 'trust', title: 'Why Xaritoo', active: true },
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
  const saved = data?.sections ?? (error ? FALLBACK : [FALLBACK[0], FALLBACK[2]]);
  // The service icons always sit right under the banners, as in an app, wherever the list has them.
  const icons = saved.find((s) => s.kind === 'modules');
  const sections = icons ? saved.filter((s) => s !== icons).flatMap((s) => (s.kind === 'hero' ? [s, icons] : [s])) : saved;
  return (
    <>
      <Header />
      <main className="white-page">
        <h1 className="sr-only">{data?.business.name ?? 'Xaritoo'}: food, groceries, shopping and parcel delivery in Nepal</h1>
        {sections.map((s) => {
          switch (s.kind) {
            case 'hero': return <Hero key={s.id} data={data} hits={hits} />;
            case 'modules': return <Modules key={s.id} s={s} data={data} />;
            case 'flash': return <Flash key={s.id} s={s} />;
            case 'offers': return <Offers key={s.id} s={s} hits={hits} data={data} />;
            case 'stores': return <Stores key={s.id} s={s} />;
            case 'products': return <Products key={s.id} s={s} hits={hits} data={data} />;
            case 'strip': return <Strip key={s.id} data={data} />;
            case 'tiles': return <Tiles key={s.id} data={data} />;
            case 'trust': return <Trust key={s.id} />;
            case 'categories': return <Categories key={s.id} s={s} hits={hits} />;
            case 'ranked': return <Ranked key={s.id} s={s} hits={hits} />;
            default: return null;
          }
        })}
        <RecentlyViewed hits={hits} />
      </main>
      <Footer />
    </>
  );
}
