'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useRef, useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import ProductCard, { ProductCardSkeleton, ProductHit, QuickAdd, ServiceRow, fromPrice } from '@/components/ProductCard';
import Cover from '@/components/Cover';
import Bazaar from '@/components/bazaar/Bazaar';
import { useTravel } from '@/lib/motion';
import { itemPath } from '@/lib/slug';
import { money, priceText, thumb } from '@/lib/format';
import { splitModules, useNearbyStores } from '@/lib/live';
import { api } from '@/lib/api';
import { HomeData, HomeSection, ModuleIcon, Promo, PromoLink, SponsoredTag, inkOn, moduleHref, useHome } from '@/lib/content';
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
    // Items with a photo first; the rest still show, with their initials cover.
    hitsPromise.then((r) => setHits({ ...r, items: [...r.items.filter((i) => i.imageUrl), ...r.items.filter((i) => !i.imageUrl)] }));
  }, [loc]);
  return hits;
}

/** One of the owner's own banners. */
function Slide({ p }: { p: Promo }) {
  const bg = p.bgColor ?? '#FA812F';
  const fg = p.imageUrl ? '#FFFFFF' : p.textColor ?? inkOn(bg);
  return (
    <PromoLink p={p} className="relative flex h-full min-h-[320px] flex-col justify-end overflow-hidden p-6 pb-10 sm:p-9 sm:pb-12" style={{ background: bg, color: fg }}>
      {p.imageUrl && <><img src={p.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /><span className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/30 to-transparent" /></>}
      <div className="relative">
        {p.sponsored && <div className="mb-2"><SponsoredTag light /></div>}
        <h2 className="display max-w-[16ch] text-[40px] sm:text-[54px]">{p.title}</h2>
        {p.subtitle && <p className="mt-2 max-w-[40ch] text-[16px]">{p.subtitle}</p>}
        {p.ctaLabel && p.linkUrl && <span className={`${fg === '#FFFFFF' ? 'btn-primary' : 'btn-ink'} mt-5 px-5 py-3 text-[16px]`}>{p.ctaLabel}</span>}
      </div>
    </PromoLink>
  );
}

function Carousel({ slides }: { slides: Promo[] }) {
  const [i, setI] = useState(0);
  const paused = useRef(false);
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => { if (!paused.current) setI((x) => (x + 1) % slides.length); }, 6000);
    return () => clearInterval(t);
  }, [slides.length]);
  const k = i % slides.length;
  return (
    <div className="relative h-full" aria-roledescription="carousel"
      onMouseEnter={() => { paused.current = true; }} onMouseLeave={() => { paused.current = false; }}
      onFocus={() => { paused.current = true; }} onBlur={() => { paused.current = false; }}>
      <Slide key={slides[k].id} p={slides[k]} />
      {slides.length > 1 && (
        <div className="absolute bottom-4 left-6 flex gap-1.5 sm:left-9" style={{ color: slides[k].imageUrl ? '#fff' : slides[k].textColor ?? inkOn(slides[k].bgColor) }}>
          {slides.map((x, n) => (
            <button key={x.id} aria-label={`Show slide ${n + 1}`} aria-current={n === k} onClick={() => setI(n)}
              className={`h-1.5 rounded-full transition-all ${n === k ? 'w-6 bg-current' : 'w-1.5 bg-current opacity-40'}`} />
          ))}
        </div>
      )}
    </div>
  );
}

/** A real product or service filling a hero panel, with its name and price written on it. */
function Pick({ p, light, className = '' }: { p: ProductHit; light?: boolean; className?: string }) {
  return (
    <Link href={itemPath(p)} className={`group relative block min-h-[220px] overflow-hidden ${light ? 'plate' : 'bg-ink'} ${className}`}>
      <img src={thumb(p.imageUrl, 800)} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-white p-4 text-ink">
        <span className="line-clamp-2 text-[15px] font-medium leading-snug">{p.name}</span>
        <span className="display shrink-0 text-[24px]">{priceText(fromPrice(p), p.details)}</span>
      </span>
    </Link>
  );
}

/** "hair serum, sun care and home help" */
function sentence(words: string[]) {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * Opening of the page. With no banners from the owner it is built from what is really on sale here:
 * one product, one service and the parcel desk, so it can never advertise something nobody sells.
 */
function Hero({ data, hits }: { data: HomeData | null; hits: Hits | null }) {
  const slides = data?.promotions.hero ?? [];
  const side = data?.promotions.side.slice(0, 2) ?? [];
  const pics = (hits?.items ?? []).filter((i) => i.imageUrl && i.storeOpen !== false && fromPrice(i) > 0);
  const service = pics.filter(isService).sort((a, b) => fromPrice(a) - fromPrice(b))[0];
  const product = pics.filter((i) => !isService(i)).sort((a, b) => fromPrice(b) - fromPrice(a))[0];
  const kinds = [...new Set([product, service, ...(hits?.items ?? [])].filter((x): x is ProductHit => !!x).map((i) => i.categoryName?.trim().toLowerCase()).filter((c): c is string => !!c))].slice(0, 4);
  const stores = useNearbyStores();
  const shops = data && stores ? splitModules(data.modules, stores).open.slice(0, 3).map((m) => ({ slug: m.slug, name: m.kind === 'parcel' ? 'Send a parcel' : m.name, href: moduleHref(m) })) : [];
  return (
    <section className="mx-auto max-w-[1320px] lg:px-6 lg:pt-5">
      {slides.length ? <div className="overflow-hidden lg:h-[480px] lg:rounded-2xl"><Carousel slides={slides} /></div> : (
        <div className="relative grid overflow-hidden bg-brand text-ink lg:h-[580px] lg:grid-cols-[5fr_7fr] lg:rounded-2xl">
          <div className="relative z-10 flex flex-col justify-center px-5 pb-1 pt-7 sm:p-9 lg:pl-12 lg:pr-0">
            <p lang="ne" className="display-ne text-[62px] sm:text-[88px] lg:text-[84px] xl:text-[104px]">
              <span className="rise"><span>सबै कुरा,</span></span><span className="rise"><span>एउटै ठाउँमा</span></span>
            </p>
            <p className="mt-3 max-w-[36ch] text-[18px] font-medium leading-snug lg:mt-5 lg:text-[20px]">
              {kinds.length > 1 ? `Shop ${sentence(kinds)} from businesses in your own city.` : 'Shopping, services and delivery from businesses in your own city.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5 lg:mt-7">
              <Link href="/shop" className="btn-ink px-6 py-3 text-[16px]">See all stores</Link>
              <Link href="/search" className="inline-flex items-center px-3 py-3 text-[16px] font-semibold underline underline-offset-4">Browse everything</Link>
            </div>
          </div>
          <Bazaar shops={shops} className="h-[330px] sm:h-[440px] lg:h-full" />
        </div>
      )}
      {(product || service || side.length > 0) && (
        <div className="mt-px grid gap-px overflow-hidden sm:grid-cols-2 lg:mt-5 lg:h-[330px] lg:gap-5">
          {side.length ? side.map((p) => <div key={p.id} className="grid overflow-hidden lg:rounded-2xl"><SideTile p={p} /></div>) : (
            <>
              {product && <Pick p={product} light className="min-h-[300px] lg:rounded-2xl" />}
              {service && <Pick p={service} className="min-h-[300px] lg:rounded-2xl" />}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function SideTile({ p }: { p: Promo }) {
  const bg = p.bgColor ?? '#10284A';
  return (
    <PromoLink p={p} className="relative flex min-h-[170px] flex-col justify-end overflow-hidden p-6"
      style={{ background: p.imageUrl ? `linear-gradient(to top, rgba(16,40,74,.85), rgba(16,40,74,0) 75%), url(${p.imageUrl}) center/cover` : bg, color: p.imageUrl ? '#fff' : p.textColor ?? inkOn(bg) }}>
      {p.sponsored && <span className="absolute right-3 top-3"><SponsoredTag light={!!p.imageUrl} /></span>}
      <div className="display text-[28px]">{p.title}</div>
      {p.subtitle && <p className="mt-1 text-[15px]">{p.subtitle}</p>}
    </PromoLink>
  );
}

const WRAP = 'mx-auto max-w-[1320px] px-4 lg:px-6';

/** A titled part of the page. The page itself is white; a tone turns the section into a full-width band. */
function Panel({ s, action, children, tone }: { s: { id: string; title: string; subtitle?: string }; action?: ReactNode; children: ReactNode; tone?: string }) {
  return (
    <section className={tone ? 'mt-14 py-10 lg:mt-20 lg:py-14' : 'mt-12 lg:mt-16'} style={{ background: tone }} aria-labelledby={`sec-${s.id}`}>
      <div className={WRAP}>
        <div className="mb-5 flex items-end justify-between gap-4 lg:mb-6">
          <div className="min-w-0">
            <h2 id={`sec-${s.id}`} className="display text-[32px] lg:text-[40px]">{s.title}</h2>
            {s.subtitle && <p className="mt-1 text-[15px] text-slate">{s.subtitle}</p>}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

const More = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="shrink-0 pb-1 text-[16px] font-semibold text-brand-text underline-offset-4 hover:underline">{children}</Link>
);

/** Services open in this city, as a board of names. Ones without a store yet are said plainly in one line. */
function Modules({ s, data }: { s: HomeSection; data: HomeData | null }) {
  const stores = useNearbyStores();
  const { open, waiting } = splitModules(data?.modules ?? [], stores);
  if (data && !open.length) return null;
  const count = (id: number) => (stores ?? []).filter((x) => x.moduleId === id).length;
  return (
    <section className={`${WRAP} mt-8 lg:mt-10`} aria-label={s.title}>
      <ul className="no-bar -mx-4 flex gap-3 overflow-x-auto px-4 lg:mx-0 lg:px-0">
        {(data && stores ? open : Array.from({ length: 3 }, () => null)).map((m, k) => (
          <li key={m?.slug ?? k} className="min-w-[230px] flex-1">
            {m ? (
              <Link href={moduleHref(m)} className="group flex h-full items-center gap-4 rounded-xl bg-bg p-5 transition-colors hover:bg-brand-soft">
                <ModuleIcon icon={m.icon} className="h-9 w-9 shrink-0 text-brand-text" />
                <span className="min-w-0">
                  <span className="display block text-[26px] group-hover:underline group-hover:underline-offset-4">{m.kind === 'parcel' ? 'Send a parcel' : m.name}</span>
                  <span className="text-[14px] text-slate">{m.kind === 'parcel' ? 'Door to door' : `${count(m.id)} ${count(m.id) === 1 ? 'store' : 'stores'} near you`}</span>
                </span>
              </Link>
            ) : <span className="skeleton block h-[88px] rounded-xl" />}
          </li>
        ))}
      </ul>
      {stores && waiting.length > 0 && (
        <p className="mt-4 text-[15px] text-slate">
          {sentence(waiting.map((m) => m.name))} {waiting.length === 1 ? 'opens' : 'open'} here once the first stores join. <Link href="/vendor" className="font-semibold text-brand-text underline-offset-4 hover:underline">Add your shop</Link>
        </p>
      )}
    </section>
  );
}

const isService = (p: ProductHit) => !!p.details?.durationMin;
const GRID = 'grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-5 lg:gap-y-9';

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
    <Panel s={s} tone="#FFE8D6" action={<More href="/deals">All deals</More>}>
      <ul className={GRID}>{deals ? deals.map((p) => <li key={p.id} className="stand"><ProductCard p={p} deal /></li>) : Array.from({ length: 6 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>
    </Panel>
  );
}

/** Everything else on sale: goods in a grid, bookable services as rows underneath. */
function Products({ s, hits, data }: { s: HomeSection; hits: Hits | null; data: HomeData | null }) {
  const step = 15;
  const [shown, setShown] = useState(step);
  const [cat, setCat] = useState<string | null>(null);
  const all = hits ? inModule(hits, data, s.module) : null;
  const goods = all?.filter((i) => !isService(i)) ?? null;
  const services = all?.filter(isService).slice(0, 6) ?? [];
  const cats = [...new Set((goods ?? []).map((i) => i.categoryName?.trim()).filter((c): c is string => !!c))];
  const list = goods?.filter((i) => !cat || i.categoryName?.trim() === cat) ?? null;
  const oneStore = new Set((goods ?? []).map((i) => i.storeId)).size === 1 ? goods![0] : null;
  return (
    <>
      {(!goods || goods.length > 0) && (
        <Panel s={oneStore ? { ...s, title: s.title, subtitle: `From ${oneStore.storeName}` } : s} action={<More href={oneStore ? `/store/${oneStore.storeId}` : s.module ? `/shop?module=${s.module}` : '/search'}>{oneStore ? 'Visit store' : 'See all'}</More>}>
          {cats.length > 1 && (
            <div className="no-bar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filter by category">
              {[null, ...cats].map((c) => (
                <button key={c ?? 'all'} aria-pressed={cat === c} onClick={() => { setCat(c); setShown(step); }}
                  className={`h-10 shrink-0 rounded-[10px] border px-4 text-[15px] font-medium transition-colors ${cat === c ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink'}`}>{c ?? 'All'}</button>
              ))}
            </div>
          )}
          <ul className={GRID}>{list ? list.slice(0, shown).map((p) => <li key={p.id} className="stand"><ProductCard p={p} showStore={!oneStore} /></li>) : Array.from({ length: 10 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>
          {list && list.length > shown && (
            <button className="btn-secondary mt-8 w-full py-3 text-[16px] sm:w-auto sm:px-8" onClick={() => setShown((n) => n + step)}>Show {Math.min(step, list.length - shown)} more</button>
          )}
        </Panel>
      )}
      {services.length > 0 && (
        <Panel s={{ id: `${s.id}-services`, title: 'Help at home', subtitle: 'Pick a day and time. You settle the details in chat.' }} tone="#F1F3F6">
          <ul className="grid gap-x-10 gap-y-6 lg:grid-cols-2">{services.map((p) => <li key={p.id}><ServiceRow p={p} /></li>)}</ul>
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
    <section className={`${WRAP} mt-12 lg:mt-16`} aria-labelledby={`sec-${s.id}`}>
      <div>
        <div className="mb-5 flex items-center gap-x-3 sm:gap-x-4">
          <h2 id={`sec-${s.id}`} className="display flex shrink-0 items-center gap-1.5 text-[32px] text-crimson lg:text-[40px]">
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
        <div className="no-bar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-x-5 lg:gap-y-9 lg:overflow-visible lg:px-0">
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
      <div className={`no-bar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 lg:mx-0 lg:grid lg:gap-x-6 lg:gap-y-9 lg:overflow-visible lg:px-0 ${stores && stores.length < 3 ? 'lg:grid-cols-2' : 'lg:grid-cols-3'}`}>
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
    <section className={`${WRAP} mt-12 lg:mt-16`} aria-label="Promotions">
      <div className={`grid gap-4 ${list.length > 1 ? 'md:grid-cols-2' : ''}`}>
        {list.slice(0, 4).map((p) => {
          const bg = p.bgColor ?? '#10284A';
          const fg = p.textColor ?? inkOn(bg);
          return (
            <PromoLink key={p.id} p={p} className="relative flex min-h-[120px] items-center gap-5 overflow-hidden rounded-2xl p-5 lg:p-7" style={{ background: bg, color: fg }}>
              <div className="relative z-10 flex-1">
                {p.sponsored && <div className="mb-1.5"><SponsoredTag light /></div>}
                <div className="display text-[28px] lg:text-[34px]">{p.title}</div>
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
  return (
    <section className="mt-14 bg-ink text-white lg:mt-20">
      <div className={`${WRAP} grid gap-x-16 gap-y-10 py-12 md:grid-cols-2 lg:py-16`}>
        {[
          { href: '/vendor', title: `Sell on ${name}`, text: 'List your shop, restaurant or service and take orders from your whole city. There is no setup fee.', cta: 'Open your shop' },
          { href: '/rider', title: 'Ride and earn', text: 'Deliver near home in the hours you choose. You keep most of every delivery fee, and all of your tips.', cta: 'Become a rider' },
        ].map((x) => (
          <div key={x.href} className="max-w-[46ch]">
            <h2 className="display text-[36px] lg:text-[44px]">{x.title}</h2>
            <p className="mt-2 text-[16px] text-white/80">{x.text}</p>
            <Link href={x.href} className="btn-primary mt-5 px-6 py-3 text-[16px]">{x.cta}</Link>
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
      <ul className="no-bar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 lg:mx-0 lg:gap-5 lg:px-0">
        {list.slice(0, 12).map((p) => <li key={p.id} className="flex w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[18.4%]"><ProductCard p={p} /></li>)}
      </ul>
    </Panel>
  );
}

/** How ordering works, drawn as the road from the shop to the door. The rider moves along it as the page scrolls. */
function Trust() {
  const ref = useTravel<HTMLElement>();
  const points = [
    { t: 'The shop packs it', d: 'You see the moment your order is accepted.' },
    { t: 'The rider sets off', d: 'Follow them on the map, street by street.' },
    { t: 'Give your code, pay at the door', d: 'Only you have the code, and cash is fine.' },
  ];
  return (
    <section ref={ref} className={`${WRAP} mt-14 lg:mt-20`} aria-label="How ordering works">
      <div className="route relative">
        <span className="route-road" aria-hidden /><span className="route-done" aria-hidden />
        <svg className="route-rider" viewBox="0 0 64 48" aria-hidden>
          <rect x="3" y="9" width="17" height="16" rx="2" fill="#FA812F" /><path d="M12 36h26l8-20h6" fill="none" stroke="#10284A" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 27h18l-3 9H12z" fill="#10284A" /><path d="M24 26l4-13 12 6" fill="none" stroke="#1F9E93" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><circle cx="30" cy="7" r="5.5" fill="#10284A" />
          <circle cx="14" cy="39" r="6.5" fill="#fff" stroke="#10284A" strokeWidth="4" /><circle cx="48" cy="39" r="6.5" fill="#fff" stroke="#10284A" strokeWidth="4" />
        </svg>
        <ol className="relative grid gap-y-7 pl-16 sm:grid-cols-3 sm:gap-x-10 sm:pl-0 sm:pt-16">
          {points.map((x) => <li key={x.t} className="relative text-[15px] leading-snug sm:max-w-[34ch]"><b className="display block text-[24px]">{x.t}</b><span className="mt-1 block text-slate">{x.d}</span></li>)}
        </ol>
      </div>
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
    <Panel s={s} tone="#E3F1E6">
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
  const sections = data?.sections ?? (error ? FALLBACK : FALLBACK.slice(0, 2));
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
