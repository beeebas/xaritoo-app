'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useRef, useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import ProductCard, { ProductCardSkeleton, ProductHit } from '@/components/ProductCard';
import {
  IconArrow, IconBag, IconBasket, IconBike, IconBowl, IconBox, IconBuilding, IconPill, IconShield,
  IconStore, IconTag, IconTool, IconWallet,
} from '@/components/icons';
import { api } from '@/lib/api';
import { useLocation } from '@/lib/hooks';
import type { StoreCard as Store } from '@/lib/types';

type Ico = (p: { className?: string }) => ReactNode;

const CATEGORIES: { icon: Ico; label: string; href: string | null; tint: string }[] = [
  { icon: IconBowl, label: 'Food', href: '/shop?module=food', tint: 'bg-[#FFE8D6] text-[#B54708]' },
  { icon: IconBasket, label: 'Grocery', href: '/shop?module=grocery', tint: 'bg-[#DDF3E4] text-[#16704A]' },
  { icon: IconBag, label: 'Shopping', href: '/shop?module=ecommerce', tint: 'bg-[#E3ECFB] text-[#1F4F9A]' },
  { icon: IconBox, label: 'Parcel', href: '/parcel', tint: 'bg-[#F3E5F7] text-[#7A2E8E]' },
  { icon: IconPill, label: 'Pharmacy', href: null, tint: 'bg-bg text-slate' },
  { icon: IconTool, label: 'Services', href: null, tint: 'bg-bg text-slate' },
  { icon: IconTag, label: 'Deals', href: null, tint: 'bg-bg text-slate' },
  { icon: IconBuilding, label: 'Wholesale', href: null, tint: 'bg-bg text-slate' },
];

type Slide = { title: string; text: string; cta: string; href: string; bg: string; fg: string; btn: string; pick: (h: ProductHit[]) => ProductHit[] };
const SLIDES: Slide[] = [
  { title: 'Momo, khaja and dinner from restaurants near you', text: 'Hot food from local kitchens, brought by riders from your city.', cta: 'Order food', href: '/shop?module=food', bg: '#FA812F', fg: '#10284A', btn: 'btn-ink', pick: (h) => h.slice(0, 3) },
  { title: 'Groceries and daily needs without the queue', text: 'Rice, dal, vegetables, snacks and more from your local mart.', cta: 'Shop groceries', href: '/shop?module=grocery', bg: '#16704A', fg: '#FFFFFF', btn: 'btn-primary', pick: (h) => h.slice(3, 6) },
  { title: 'Send a parcel anywhere in town', text: 'Pickup from your door, a code at both ends and live tracking.', cta: 'Book a delivery', href: '/parcel', bg: '#10284A', fg: '#FFFFFF', btn: 'btn-primary', pick: (h) => h.slice(6, 9) },
];

function useHits() {
  const loc = useLocation();
  const [hits, setHits] = useState<ProductHit[] | null>(null);
  useEffect(() => {
    if (!loc) return;
    api<{ items: ProductHit[] }>(`/search?lat=${loc.lat}&lng=${loc.lng}&q=`)
      .then((r) => setHits(r.items.filter((i) => i.imageUrl)))
      .catch(() => setHits([]));
  }, [loc]);
  return hits;
}

function Banner({ hits }: { hits: ProductHit[] | null }) {
  const [i, setI] = useState(0);
  const paused = useRef(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => { if (!paused.current) setI((x) => (x + 1) % SLIDES.length); }, 6000);
    return () => clearInterval(t);
  }, []);
  const s = SLIDES[i];
  const pics = hits ? s.pick(hits) : [];
  return (
    <div
      className="relative overflow-hidden rounded-2xl"
      style={{ background: s.bg, color: s.fg }}
      onMouseEnter={() => { paused.current = true; }}
      onMouseLeave={() => { paused.current = false; }}
      aria-roledescription="carousel"
    >
      <div className="grid min-h-[230px] items-center gap-4 p-6 sm:min-h-[300px] sm:grid-cols-[1.1fr_1fr] sm:p-10">
        <div key={i} className="animate-[fade_.4s_ease]">
          <h2 className="max-w-[18ch] text-[26px] font-bold leading-[1.1] tracking-tight sm:text-[38px]">{s.title}</h2>
          <p className="mt-3 max-w-[40ch] text-[15px] opacity-85 sm:text-base">{s.text}</p>
          <Link href={s.href} className={`${s.btn} mt-5 rounded-full px-6 py-3 text-[15px]`}>{s.cta}</Link>
        </div>
        <div className="relative hidden h-[220px] sm:block">
          {pics.map((p, k) => (
            <img key={p.id} src={p.imageUrl!.replace('w=800', 'w=480')} alt="" loading="lazy"
              className="absolute rounded-2xl object-cover shadow-[0_18px_40px_rgba(0,0,0,.25)]"
              style={[{ width: 200, height: 200, right: 150, top: 10, rotate: '-6deg' }, { width: 170, height: 170, right: 10, top: 0, rotate: '5deg' }, { width: 150, height: 150, right: 60, top: 120, rotate: '-2deg' }][k]} />
          ))}
        </div>
      </div>
      <div className="absolute bottom-4 left-6 flex gap-1.5 sm:left-10">
        {SLIDES.map((x, k) => (
          <button key={x.cta} aria-label={`Show slide ${k + 1}`} aria-current={k === i} onClick={() => setI(k)}
            className={`h-1.5 rounded-full transition-all ${k === i ? 'w-6 bg-current' : 'w-1.5 bg-current opacity-40'}`} />
        ))}
      </div>
    </div>
  );
}

function Panel({ title, action, children, tone = 'white' }: { title: string; action?: ReactNode; children: ReactNode; tone?: 'white' | 'deal' }) {
  return (
    <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6">
      <div className={`overflow-hidden rounded-2xl ${tone === 'deal' ? 'bg-gradient-to-b from-[#FFF0E5] to-white' : 'bg-white'}`}>
        <div className="flex items-center justify-between gap-3 px-4 pb-1 pt-4 lg:px-6 lg:pt-5">
          <h2 className="text-[19px] font-bold tracking-tight lg:text-[22px]">{title}</h2>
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

function Stores() {
  const loc = useLocation();
  const [stores, setStores] = useState<Store[] | null>(null);
  useEffect(() => {
    if (!loc) return;
    api<Store[]>(`/stores?lat=${loc.lat}&lng=${loc.lng}`).then((r) => setStores(r.slice(0, 8))).catch(() => setStores([]));
  }, [loc]);
  if (stores && !stores.length) return null;
  return (
    <Panel title="Popular stores" action={<More href="/shop">All stores</More>}>
      <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
        {(stores ?? Array.from({ length: 4 }, () => null)).map((s, k) => (
          <div key={s?.id ?? k} className="w-[78%] shrink-0 snap-start sm:w-[45%] lg:w-auto">{s ? <StoreCard s={s} /> : <StoreCardSkeleton />}</div>
        ))}
      </div>
    </Panel>
  );
}

export default function Home() {
  const hits = useHits();
  const deals = hits ? hits.filter((h) => h.discountPrice !== null && h.discountPrice < h.price).slice(0, 6) : null;
  const mix = hits ? (() => {
    const seen = new Set<number>(); const first: ProductHit[] = []; const rest: ProductHit[] = [];
    for (const h of hits) (seen.has(h.storeId) ? rest : (seen.add(h.storeId), first)).push(h);
    return [...first, ...rest].slice(0, 18);
  })() : null;
  const grid = 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4';

  return (
    <>
      <Header />
      <main className="pb-10">
        <section className="mx-auto max-w-[1280px] px-3 pt-3 lg:px-6 lg:pt-6">
          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <Banner hits={hits} />
            <div className="hidden grid-rows-2 gap-4 lg:grid">
              <Link href="/vendor" className="group flex flex-col justify-between rounded-2xl bg-white p-5 hover:ring-2 hover:ring-brand">
                <IconStore className="h-8 w-8 text-brand-text" />
                <div>
                  <div className="text-lg font-bold">Sell on Xaritoo</div>
                  <p className="mt-1 text-sm text-slate">Get orders from customers in your city.</p>
                </div>
              </Link>
              <Link href="/rider" className="group flex flex-col justify-between rounded-2xl bg-white p-5 hover:ring-2 hover:ring-brand">
                <IconBike className="h-8 w-8 text-brand-text" />
                <div>
                  <div className="text-lg font-bold">Ride and earn</div>
                  <p className="mt-1 text-sm text-slate">Choose your hours and deliver near home.</p>
                </div>
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6" aria-label="Categories">
          <ul className="grid grid-cols-4 gap-y-4 rounded-2xl bg-white px-2 py-5 sm:grid-cols-8">
            {CATEGORIES.map((c) => {
              const inner = (
                <>
                  <span className={`flex h-14 w-14 items-center justify-center rounded-full ${c.tint}`}><c.icon className="h-7 w-7" /></span>
                  <span className="text-center text-[13px] font-semibold leading-tight">{c.label}</span>
                  {!c.href && <span className="-mt-1 text-[10px] font-medium text-slate">Soon</span>}
                </>
              );
              return (
                <li key={c.label}>
                  {c.href
                    ? <Link href={c.href} className="flex flex-col items-center gap-2 transition-transform active:scale-95">{inner}</Link>
                    : <div className="flex flex-col items-center gap-2 opacity-70" aria-disabled="true">{inner}</div>}
                </li>
              );
            })}
          </ul>
        </section>

        {(!deals || deals.length >= 3) && (
          <Panel title="Today's offers" tone="deal" action={<More href="/shop">Shop more</More>}>
            <ul className={grid}>{deals ? deals.map((p) => <li key={p.id}><ProductCard p={p} /></li>) : Array.from({ length: 6 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>
          </Panel>
        )}

        <Stores />

        <Panel title="Just for you">
          {mix && !mix.length
            ? <p className="px-1 py-6 text-slate">Items will show here as stores add their menus and products. <Link href="/shop" className="link">Browse stores</Link></p>
            : <ul className={grid}>{mix ? mix.map((p) => <li key={p.id}><ProductCard p={p} /></li>) : Array.from({ length: 12 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>}
        </Panel>

        <section className="mx-auto mt-4 max-w-[1280px] px-3 lg:mt-6 lg:px-6">
          <div className="grid gap-4 md:grid-cols-2">
            <Link href="/parcel" className="flex items-center gap-4 rounded-2xl bg-ink p-5 text-white lg:p-7">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-ink"><IconBox className="h-7 w-7" /></span>
              <span className="flex-1">
                <span className="block text-lg font-bold">Send a parcel</span>
                <span className="block text-sm text-white/75">See the price first, then track the rider live.</span>
              </span>
              <IconArrow className="h-5 w-5 shrink-0" />
            </Link>
            <Link href="/vendor" className="flex items-center gap-4 rounded-2xl bg-brand p-5 text-ink lg:hidden">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white"><IconStore className="h-7 w-7" /></span>
              <span className="flex-1">
                <span className="block text-lg font-bold">Sell on Xaritoo</span>
                <span className="block text-sm text-ink/80">Restaurants, marts and shops welcome.</span>
              </span>
              <IconArrow className="h-5 w-5 shrink-0" />
            </Link>
            <div className="hidden items-center gap-6 rounded-2xl bg-white p-7 lg:flex">
              {[
                { icon: IconWallet, t: 'eSewa, Khalti or cash' },
                { icon: IconShield, t: '4-digit delivery code' },
                { icon: IconBike, t: 'Riders from your city' },
              ].map((x) => (
                <div key={x.t} className="flex flex-1 items-center gap-2.5 text-sm font-semibold"><x.icon className="h-6 w-6 shrink-0 text-brand-text" />{x.t}</div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
