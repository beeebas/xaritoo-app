'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import StoreCard, { StoreCardSkeleton } from '@/components/StoreCard';
import ProductCard, { ProductCardSkeleton, ProductHit } from '@/components/ProductCard';
import {
  IconArrow, IconBag, IconBasket, IconBike, IconBowl, IconBuilding, IconPin,
  IconShield, IconStore, IconTool, IconTruck, IconWallet,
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
        <h2 className="display text-[30px] font-bold leading-none md:text-[40px]">{title}</h2>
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
    const [gpsError, setGpsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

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
        <section className="bg-white">
          <div className="mx-auto max-w-[1440px] px-4 pb-14 pt-12 lg:px-8 lg:pb-20 lg:pt-16">
            <h1>
              <span lang="ne" className="display-ne block text-[60px] font-extrabold leading-[0.95] text-ink sm:text-[96px] lg:text-[144px]">सबै कुरा, एउटै ठाउँमा</span>
              <span className="display mt-5 block max-w-[30ch] text-[24px] font-semibold leading-[1.15] text-ink md:text-[32px]">
                Food, groceries, shopping and parcels from shops in your own city, brought by riders who live there.
              </span>
            </h1>

            <div className="mt-12 grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
              <div>
                <h2 className="text-[15px] font-semibold text-slate">Where should we deliver?</h2>
                <ul className="mt-3 flex flex-wrap gap-x-1 gap-y-1">
                  {CITIES.map((c) => (
                    <li key={c.line}>
                      <button
                        className="display rounded-[6px] px-2 py-0.5 text-[30px] font-bold leading-tight text-ink transition-colors hover:bg-brand md:text-[38px]"
                        onClick={() => { saveLocation(c); router.push('/shop'); }}
                      >
                        {c.line}
                      </button>
                    </li>
                  ))}
                </ul>
                <button className="mt-4 inline-flex items-center gap-2 text-[15px] font-semibold text-brand-text underline-offset-4 hover:underline disabled:opacity-60" onClick={useGps} disabled={locating}>
                  <IconPin className="h-5 w-5" />
                  {locating ? 'Finding your location…' : 'Use my current location'}
                </button>
                {gpsError && <p role="alert" className="mt-2 text-sm text-error">{gpsError}</p>}
              </div>

              <ul className="border-t-2 border-ink">
                {ECOSYSTEM.map((e) => {
                  const row = (
                    <>
                      <span className="display w-32 shrink-0 text-[26px] font-bold leading-none">{e.title}</span>
                      <span className="flex-1 text-[15px] leading-snug text-slate">{e.text}</span>
                      {e.href
                        ? <IconArrow className="h-5 w-5 shrink-0 text-ink transition-transform group-hover:translate-x-1" />
                        : <span className="soon shrink-0">Soon</span>}
                    </>
                  );
                  return (
                    <li key={e.title} className="border-b border-line">
                      {e.href
                        ? <Link href={e.href} className="group flex items-center gap-4 px-1 py-4 hover:bg-brand-soft">{row}</Link>
                        : <div className="flex items-center gap-4 px-1 py-4 text-slate/80" aria-disabled="true">{row}</div>}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        <NearbyStores />

        <NearbyItems />

        {/* Delivery */}
        <section className="mx-auto mt-16 max-w-[1440px] px-4 lg:px-8">
          <div className="grid items-center gap-10 rounded-[6px] bg-ink p-8 text-white md:grid-cols-[1.3fr_1fr] md:p-14">
            <div>
              <h2 className="display text-[38px] font-bold leading-none md:text-[56px]">Send a parcel across town</h2>
              <p className="mt-3 max-w-[50ch] text-white/75">
                A rider picks up from your door and drops off at the address you choose. Pickup and drop-off are confirmed with one-time codes, and you can follow the rider live.
              </p>
              <Link href="/parcel" className="btn-primary mt-6">Book a delivery</Link>
            </div>
            <ol className="space-y-5 border-l border-white/20 pl-6">
              {['Enter pickup and drop-off', 'See the price before you book', 'Track the rider until delivery'].map((t, i) => (
                <li key={t} className="flex items-center gap-4">
                  <span className="display w-10 shrink-0 text-[44px] font-bold leading-none text-brand">{i + 1}</span>
                  <span className="text-[17px] text-white/90">{t}</span>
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
              <li key={s} className="rounded-[6px] border border-line bg-white px-4 py-2 text-[15px] text-ink">{s}</li>
            ))}
          </ul>
        </section>

        {/* Partners and business */}
        <section className="mx-auto mt-16 max-w-[1440px] px-4 lg:px-8">
          <div className="grid overflow-hidden rounded-[6px] md:grid-cols-2">
            <div className="flex flex-col bg-brand p-8 md:p-12">
              <h2 className="display text-[36px] font-bold leading-none text-ink md:text-[48px]">Sell on Xaritoo</h2>
              <p className="mb-8 mt-4 max-w-[42ch] text-[17px] leading-relaxed text-ink/85">Restaurants, marts and shops reach new customers, take orders on a live screen and get paid to their bank.</p>
              <Link href="/vendor" className="btn-ink mt-auto self-start px-6 py-3 text-[15px]">List your store</Link>
            </div>
            <div className="flex flex-col border border-line bg-white p-8 md:p-12">
              <h2 className="display text-[36px] font-bold leading-none md:text-[48px]">Ride and earn</h2>
              <p className="mb-8 mt-4 max-w-[42ch] text-[17px] leading-relaxed text-slate">Choose your own hours, take deliveries near home and keep most of every delivery fee.</p>
              <Link href="/rider" className="btn-secondary mt-auto self-start px-6 py-3 text-[15px]">Become a rider</Link>
            </div>
          </div>
          <p className="mt-4 text-[15px] text-slate"><b className="text-ink">Xaritoo Business</b> for wholesale catalogs, bulk pricing and quotations is coming soon.</p>
        </section>

        {/* Trust */}
        <section className="mx-auto mt-16 max-w-[1440px] px-4 lg:px-8" aria-labelledby="trust">
          <h2 id="trust" className="sr-only">Why order with Xaritoo</h2>
          <ul className="grid gap-y-8 border-y border-line py-10 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST.map((t) => (
              <li key={t.title} className="flex gap-3 px-0 lg:border-l lg:border-line lg:px-6 lg:first:border-l-0 lg:first:pl-0">
                <t.icon className="h-6 w-6 shrink-0 text-brand-text" />
                <div>
                  <div className="display text-[22px] font-bold leading-tight">{t.title}</div>
                  <p className="mt-1 text-sm leading-relaxed text-slate">{t.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-slate">
            Android and iPhone apps are in development. Until then, xaritoo.com works in any phone browser.
          </p>
        </section>
      </main>

      <Footer />
    </>
  );
}
