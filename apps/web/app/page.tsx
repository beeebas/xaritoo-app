'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import ProductCard, { ProductCardSkeleton, ProductHit } from '@/components/ProductCard';
import {
  IconArrow, IconBag, IconBasket, IconBike, IconBowl, IconBox, IconBuilding, IconPill, IconPin,
  IconShield, IconStore, IconTag, IconTool, IconTruck, IconWallet,
} from '@/components/icons';
import { api } from '@/lib/api';
import { CITIES, saveLocation, useLocation } from '@/lib/hooks';
import type { StoreCard as Store } from '@/lib/types';

type Ico = (p: { className?: string }) => ReactNode;

/** The six Xaritoo ecosystems and what is live today. */
const ECOSYSTEM: { icon: Ico; title: string; text: string; href: string | null }[] = [
  { icon: IconBag, title: 'Shop', text: 'Clothes, cosmetics, electronics and gifts from local stores', href: '/shop?module=ecommerce' },
  { icon: IconBowl, title: 'Food', text: 'Restaurants and cafés near you', href: '/shop?module=food' },
  { icon: IconBasket, title: 'Grocery', text: 'Daily needs from your local mart', href: '/shop?module=grocery' },
  { icon: IconTruck, title: 'Delivery', text: 'Send a parcel across town', href: '/parcel' },
  { icon: IconTool, title: 'Services', text: 'Electricians, cleaners, tutors and more', href: null },
  { icon: IconBuilding, title: 'Business', text: 'Wholesale and bulk buying', href: null },
];

const CATEGORIES: { icon: Ico; label: string; href: string | null }[] = [
  { icon: IconBowl, label: 'Food', href: '/shop?module=food' },
  { icon: IconBasket, label: 'Grocery and mart', href: '/shop?module=grocery' },
  { icon: IconBag, label: 'Shopping', href: '/shop?module=ecommerce' },
  { icon: IconBox, label: 'Parcel', href: '/parcel' },
  { icon: IconPill, label: 'Pharmacy', href: null },
  { icon: IconTag, label: 'Deals', href: null },
];

const SERVICES = ['Electricians', 'Plumbers', 'Home cleaning', 'AC and appliance repair', 'Computer support', 'Home tuition', 'Beauty and salon', 'Moving and shifting', 'Pest control', 'Photography', 'Event management', 'Interior design'];

const TRUST: { icon: Ico; title: string; text: string }[] = [
  { icon: IconWallet, title: 'Pay your way', text: 'eSewa, Khalti, your Xaritoo wallet or cash when it arrives.' },
  { icon: IconShield, title: 'Delivery code', text: 'Your order is handed over only when you give the rider your 4-digit code.' },
  { icon: IconPin, title: 'Live tracking', text: 'Follow your rider on the map from the store to your door.' },
  { icon: IconBike, title: 'Local riders', text: 'Deliveries are made by riders who live in your city.' },
];

function SectionHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[22px] font-bold tracking-tight md:text-[26px]">{title}</h2>
        {sub && <p className="mt-1 text-slate">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** Item rows from stores that deliver to the customer: what is on offer, then a mix across stores. */
function NearbyItems() {
  const loc = useLocation();
  const [hits, setHits] = useState<ProductHit[] | null>(null);
  useEffect(() => {
    if (!loc) return;
    setHits(null);
    api<{ items: ProductHit[] }>(`/search?lat=${loc.lat}&lng=${loc.lng}&q=`)
      .then((r) => setHits(r.items.filter((i) => i.imageUrl)))
      .catch(() => setHits([]));
  }, [loc]);
  if (!loc || (hits && hits.length < 4)) return null;

  const deals = hits ? hits.filter((h) => h.discountPrice !== null && h.discountPrice < h.price).slice(0, 6) : null;
  // one item per store first, so the row shows the variety on offer
  const mix = hits ? (() => {
    const seen = new Set<number>(); const first: ProductHit[] = []; const rest: ProductHit[] = [];
    for (const h of hits) (seen.has(h.storeId) ? rest : (seen.add(h.storeId), first)).push(h);
    return [...first, ...rest].slice(0, 12);
  })() : null;

  const Row = ({ title, sub, list, count }: { title: string; sub: string; list: ProductHit[] | null; count: number }) => (
    <section className="mx-auto mt-16 max-w-[1440px] px-4 lg:px-8">
      <SectionHead title={title} sub={sub} action={<Link href="/shop" className="link inline-flex items-center gap-1 text-sm">Browse stores <IconArrow className="h-4 w-4" /></Link>} />
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
        {list ? list.map((p) => <li key={p.id}><ProductCard p={p} /></li>) : Array.from({ length: count }, (_, i) => <li key={i}><ProductCardSkeleton /></li>)}
      </ul>
    </section>
  );

  return (
    <>
      {(!deals || deals.length >= 3) && <Row title="Offers near you" sub="Discounts from stores that deliver to you." list={deals} count={6} />}
      <Row title="Something for everyone" sub={`Dishes, groceries and products available in ${loc.line}.`} list={mix} count={12} />
    </>
  );
}

function NearbyStores() {
  const loc = useLocation();
  const [stores, setStores] = useState<Store[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!loc) return;
    setStores(null);
    setFailed(null);
    api<Store[]>(`/stores?lat=${loc.lat}&lng=${loc.lng}`)
      .then((r) => setStores(r.slice(0, 8)))
      .catch((e: Error) => setFailed(e.message));
  }, [loc]);

  return (
    <section className="mx-auto mt-16 max-w-[1440px] px-4 lg:px-8" aria-labelledby="nearby-title">
      <SectionHead
        title={loc ? `Stores delivering to ${loc.line}` : 'Stores near you'}
        sub={loc ? 'Open stores first, nearest first.' : undefined}
        action={loc && <Link href="/shop" className="link inline-flex items-center gap-1 text-sm">See all stores <IconArrow className="h-4 w-4" /></Link>}
      />
      <span id="nearby-title" className="sr-only">Stores near you</span>
      <div className="mt-6">
        {!loc ? (
          <div className="flex flex-col items-start gap-4 rounded-[14px] border border-dashed border-line bg-white p-6 sm:flex-row sm:items-center">
            <IconPin className="h-8 w-8 text-brand-text" />
            <p className="flex-1 text-slate">Choose your city to see restaurants, marts and shops that deliver to you.</p>
            <Link href="/shop?pick=1" className="btn-primary">Choose location</Link>
          </div>
        ) : failed ? (
          <div className="rounded-[14px] border border-line bg-white p-6 text-slate">
            {/zone|deliver/i.test(failed)
              ? <>We don&apos;t deliver to {loc.line} yet. <Link href="/shop?pick=1" className="link">Choose another location</Link></>
              : <>Stores could not be loaded. Check your connection and refresh the page.</>}
          </div>
        ) : !stores ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <StoreCardSkeleton key={i} />)}</div>
        ) : !stores.length ? (
          <div className="flex flex-col items-start gap-4 rounded-[14px] border border-dashed border-line bg-white p-6 sm:flex-row sm:items-center">
            <IconStore className="h-8 w-8 text-slate" />
            <p className="flex-1 text-slate">No stores deliver to {loc.line} yet. Run a business here? Be one of the first on Xaritoo.</p>
            <Link href="/vendor" className="btn-secondary">List your store</Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{stores.map((s) => <StoreCard key={s.id} s={s} />)}</div>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  const router = useRouter();
  const [city, setCity] = useState(CITIES[0].line);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const start = () => {
    const c = CITIES.find((x) => x.line === city);
    if (c) saveLocation(c);
    router.push('/shop');
  };
  const useGps = () => {
    if (!navigator.geolocation) return setGpsError('This browser cannot share your location. Choose your city instead.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        saveLocation({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), line: 'My location' });
        router.push('/shop');
      },
      () => { setLocating(false); setGpsError('Location access is turned off. Choose your city instead.'); },
    );
  };

  return (
    <>
      <Header />

      <main>
        {/* Hero */}
        <section className="border-b border-line bg-white">
          <div className="mx-auto grid max-w-[1440px] items-center gap-12 px-4 py-12 lg:grid-cols-[1fr_1.05fr] lg:px-8 lg:py-20">
            <div>
              <p lang="ne" className="text-lg font-semibold text-brand-text">सबै कुरा, एउटै ठाउँमा</p>
              <h1 className="mt-2 text-[36px] font-extrabold leading-[1.08] tracking-[-0.025em] md:text-[56px]">
                Everything you need.<br />One platform.
              </h1>
              <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-slate">
                Shop from local stores, order food and groceries, or send a parcel across town. Delivered by riders from your own city.
              </p>

              <div className="mt-8 max-w-xl rounded-[14px] border border-line bg-white p-2 shadow-[var(--shadow-card)]">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <label className="flex flex-1 items-center gap-2 rounded-[10px] bg-bg px-3">
                    <IconPin className="h-5 w-5 shrink-0 text-brand-text" />
                    <span className="sr-only">Your city</span>
                    <select className="h-12 w-full cursor-pointer bg-transparent text-[15px] font-medium outline-none" value={city} onChange={(e) => setCity(e.target.value)}>
                      {CITIES.map((c) => <option key={c.line}>{c.line}</option>)}
                    </select>
                  </label>
                  <button className="btn-primary h-12 px-6 text-[15px]" onClick={start}>Start shopping</button>
                </div>
              </div>
              <button className="mt-3 text-sm font-medium text-slate underline-offset-4 hover:text-ink hover:underline disabled:opacity-60" onClick={useGps} disabled={locating}>
                {locating ? 'Finding your location…' : 'Use my current location'}
              </button>
              {gpsError && <p role="alert" className="mt-2 text-sm text-error">{gpsError}</p>}
            </div>

            <div className="rounded-[20px] bg-brand-soft p-3 sm:p-4">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {ECOSYSTEM.map((e) => {
                  const body = (
                    <>
                      <div className="flex items-start justify-between">
                        <span className={`flex h-11 w-11 items-center justify-center rounded-[10px] ${e.href ? 'bg-brand text-ink' : 'bg-bg text-slate'}`}>
                          <e.icon className="h-6 w-6" />
                        </span>
                        {!e.href && <span className="soon">Soon</span>}
                      </div>
                      <div className="mt-6 font-semibold">{e.title}</div>
                      <p className="mt-1 text-[13px] leading-snug text-slate">{e.text}</p>
                    </>
                  );
                  return (
                    <li key={e.title}>
                      {e.href ? (
                        <Link href={e.href} className="block h-full rounded-[14px] bg-white p-4 transition-shadow hover:shadow-[var(--shadow-popover)]">{body}</Link>
                      ) : (
                        <div className="h-full rounded-[14px] bg-white/70 p-4" aria-disabled="true">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        {/* Category shortcuts */}
        <section className="mx-auto mt-12 max-w-[1440px] px-4 lg:px-8" aria-label="Categories">
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {CATEGORIES.map((c) => {
              const inner = (
                <>
                  <span className={`flex h-14 w-14 items-center justify-center rounded-[14px] ${c.href ? 'bg-white text-ink shadow-[var(--shadow-card)]' : 'bg-bg text-slate'}`}>
                    <c.icon className="h-7 w-7" />
                  </span>
                  <span className="text-center text-sm font-medium leading-tight">{c.label}</span>
                  {!c.href && <span className="soon">Soon</span>}
                </>
              );
              return (
                <li key={c.label}>
                  {c.href
                    ? <Link href={c.href} className="flex flex-col items-center gap-2 rounded-[14px] p-2 hover:bg-white">{inner}</Link>
                    : <div className="flex flex-col items-center gap-2 p-2 text-slate" aria-disabled="true">{inner}</div>}
                </li>
              );
            })}
          </ul>
        </section>

        <NearbyStores />

        <NearbyItems />

        {/* Delivery */}
        <section className="mx-auto mt-16 max-w-[1440px] px-4 lg:px-8">
          <div className="grid items-center gap-8 rounded-[20px] bg-ink p-8 text-white md:grid-cols-[1.4fr_1fr] md:p-12">
            <div>
              <h2 className="text-[26px] font-bold tracking-tight md:text-[32px]">Send a parcel across town</h2>
              <p className="mt-3 max-w-[50ch] text-white/75">
                A rider picks up from your door and drops off at the address you choose. Pickup and drop-off are confirmed with one-time codes, and you can follow the rider live.
              </p>
              <Link href="/parcel" className="btn-primary mt-6">Book a delivery</Link>
            </div>
            <ol className="space-y-4 text-sm">
              {['Enter pickup and drop-off', 'See the price before you book', 'Track the rider until delivery'].map((t, i) => (
                <li key={t} className="flex items-center gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-ink">{i + 1}</span>
                  <span className="text-white/90">{t}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Services preview */}
        <section className="mx-auto mt-16 max-w-[1440px] px-4 lg:px-8">
          <SectionHead title="Local services" sub="Book trusted professionals near you. This marketplace is being built now." action={<span className="soon">Coming soon</span>} />
          <ul className="mt-6 flex flex-wrap gap-2">
            {SERVICES.map((s) => (
              <li key={s} className="rounded-full border border-line bg-white px-4 py-2 text-sm text-slate">{s}</li>
            ))}
          </ul>
        </section>

        {/* Partners and business */}
        <section className="mx-auto mt-16 grid max-w-[1440px] gap-4 px-4 md:grid-cols-3 lg:px-8">
          <div className="flex flex-col rounded-[14px] border border-line bg-white p-6">
            <IconStore className="h-8 w-8 text-brand-text" />
            <h2 className="mt-4 text-lg font-bold">Your business, growing with Xaritoo</h2>
            <p className="mb-5 mt-2 text-sm leading-relaxed text-slate">Restaurants, marts and shops get new customers, a live order screen and payouts to their bank.</p>
            <Link href="/vendor" className="btn-primary mt-auto self-start">Sell on Xaritoo</Link>
          </div>
          <div className="flex flex-col rounded-[14px] border border-line bg-white p-6">
            <IconBike className="h-8 w-8 text-brand-text" />
            <h2 className="mt-4 text-lg font-bold">Ride and earn</h2>
            <p className="mb-5 mt-2 text-sm leading-relaxed text-slate">Choose your own hours, take deliveries near home and keep most of every delivery fee.</p>
            <Link href="/rider" className="btn-secondary mt-auto self-start">Become a rider</Link>
          </div>
          <div className="flex flex-col rounded-[14px] border border-line bg-bg p-6">
            <div className="flex items-start justify-between"><IconBuilding className="h-8 w-8 text-slate" /><span className="soon">Coming soon</span></div>
            <h2 className="mt-4 text-lg font-bold">Xaritoo Business</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate">Wholesale catalogs, bulk pricing and requests for quotation for retailers and companies.</p>
          </div>
        </section>

        {/* Trust */}
        <section className="mx-auto mt-16 max-w-[1440px] px-4 lg:px-8" aria-labelledby="trust">
          <h2 id="trust" className="sr-only">Why order with Xaritoo</h2>
          <ul className="grid gap-6 rounded-[14px] border border-line bg-white p-6 sm:grid-cols-2 lg:grid-cols-4 lg:p-8">
            {TRUST.map((t) => (
              <li key={t.title} className="flex gap-3">
                <t.icon className="h-6 w-6 shrink-0 text-brand-text" />
                <div>
                  <div className="font-semibold">{t.title}</div>
                  <p className="mt-1 text-sm leading-relaxed text-slate">{t.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-center text-sm text-slate">
            Android and iPhone apps are in development. Until then, xaritoo.com works in any phone browser.
          </p>
        </section>
      </main>

      <Footer />
    </>
  );
}
