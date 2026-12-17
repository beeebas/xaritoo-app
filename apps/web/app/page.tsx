'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { IconArrow, IconBag, IconBasket, IconBike, IconBowl, IconBox, IconPin, IconStore } from '@/components/icons';
import { api } from '@/lib/api';
import { CITIES, saveLocation } from '@/lib/hooks';

const SOON = ['Bike and car rides', 'Pharmacy', 'Hotels and homestays', 'Events and venues', 'Maids and cleaning', 'Home tutors', 'Home repairs', 'Salon at home'];

const STEPS = [
  { title: 'Set your location', text: 'Pick your city or share your location. You only see stores that deliver to you.' },
  { title: 'Order and pay', text: 'Pay with eSewa, Khalti, your Xaritoo wallet, or cash when it arrives.' },
  { title: 'Follow your rider', text: 'Watch the rider on the map, then give your 4-digit code at the door.' },
];

const PROVINCES = [
  { name: 'Bagmati', cities: ['Kathmandu', 'Lalitpur', 'Bhaktapur'] },
  { name: 'Koshi', cities: ['Biratnagar', 'Itahari', 'Dharan', 'Damak', 'Birtamod'] },
  { name: 'Lumbini', cities: ['Butwal', 'Bhairahawa'] },
];

/** The rider travels from the store to your door; this is the page's one moving piece. */
function RouteScene() {
  const [motion, setMotion] = useState<boolean | null>(null);
  useEffect(() => {
    setMotion(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);
  const route = 'M70 300 C 120 250, 150 270, 190 230 S 250 150, 300 160 S 360 120, 372 78';
  return (
    <div className="relative">
      <svg viewBox="0 0 440 380" className="w-full" role="img" aria-label="A rider on the way from a store to a home">
        <rect width="440" height="380" rx="28" fill="var(--ink)" />
        {/* valley contours */}
        <g fill="none" stroke="#ffffff" strokeOpacity=".07" strokeWidth="1.5">
          <path d="M-20 120 C 80 60, 200 140, 460 70" />
          <path d="M-20 170 C 90 110, 220 190, 460 120" />
          <path d="M-20 220 C 100 170, 240 240, 460 180" />
          <path d="M-20 270 C 110 230, 260 290, 460 240" />
          <path d="M-20 320 C 120 290, 280 340, 460 300" />
          <path d="M-20 360 C 130 340, 300 380, 460 350" />
        </g>
        {/* the Himalaya on the horizon */}
        <path d="M0 60 L50 34 L78 48 L118 16 L150 42 L190 26 L236 52 L280 20 L322 44 L360 30 L440 58 L440 0 L0 0Z" fill="#ffffff" fillOpacity=".05" />
        <path d="M108 22 L118 16 L128 24 M270 26 L280 20 L290 28" stroke="#fff" strokeOpacity=".35" strokeWidth="2" fill="none" />

        <path d={route} fill="none" stroke="#ffffff" strokeOpacity=".18" strokeWidth="10" strokeLinecap="round" />
        <path id="xr-route" d={route} fill="none" stroke="var(--marigold)" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />

        {/* store */}
        <g transform="translate(70 300)">
          <circle r="22" fill="var(--brand)" />
          <path d="M-9 -3 -7 -9h14l2 6v10h-18Z M-9 -3h18" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        </g>
        {/* home */}
        <g transform="translate(372 78)">
          <circle className="pin-ping" r="22" fill="var(--marigold)" />
          <circle r="22" fill="var(--marigold)" />
          <path d="M-9 1 0 -8 9 1M-6 -1v9h12v-9" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        </g>
        {/* rider, drawn once we know whether motion is allowed */}
        {motion !== null && <g transform={motion ? undefined : 'translate(268 162)'}>
          {motion && (
            <animateMotion dur="7s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.85;1" calcMode="linear">
              <mpath href="#xr-route" />
            </animateMotion>
          )}
          <circle r="15" fill="#fff" />
          <circle r="15" fill="none" stroke="var(--brand)" strokeWidth="3" />
          <path d="M-7 4a3 3 0 1 0 0 .1M7 4a3 3 0 1 0 0 .1M-7 4 -2 -3h4l5 7M2 -3l-1-4h-3" fill="none" stroke="var(--ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>}
      </svg>

      {/* order ticket */}
      <div className="relative mx-4 -mt-8 rounded-2xl bg-white p-4 shadow-[0_20px_40px_-20px_rgba(22,33,62,.45)] sm:absolute sm:-bottom-6 sm:right-[-12px] sm:mx-0 sm:mt-0 sm:w-72">
        <div className="flex items-center justify-between text-xs text-ink-soft">
          <span>Order #1048</span>
          <span className="rounded-full bg-[#e8f4ee] px-2 py-0.5 font-semibold text-leaf">On the way</span>
        </div>
        <div className="mt-2 font-bold leading-snug">Buff momo and chiya from a café in Thamel</div>
        <div className="mt-3 flex items-end justify-between">
          <div className="text-sm text-ink-soft">Arriving in about <b className="text-ink">9 min</b></div>
          <div className="text-right">
            <div className="text-[11px] text-ink-soft">Your code</div>
            <div className="text-lg font-extrabold tracking-[.2em] text-brand">4821</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const router = useRouter();
  const [city, setCity] = useState(CITIES[0].line);
  const [name, setName] = useState('Xaritoo');
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    api<{ business: { name: string } }>('/settings/public').then((s) => setName(s.business.name)).catch(() => undefined);
  }, []);

  const go = (line: string, to = '/shop') => {
    const c = CITIES.find((x) => x.line === line);
    if (c) saveLocation(c);
    router.push(to);
  };

  const useGps = () => {
    if (!navigator.geolocation) return setGpsError('This browser cannot share your location. Choose your city instead.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        saveLocation({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), line: 'My location' });
        router.push('/shop');
      },
      () => {
        setLocating(false);
        setGpsError('Location access is turned off. Choose your city instead.');
      },
    );
  };

  return (
    <>
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-12 md:grid-cols-[1.05fr_1fr] md:pt-20">
          <div>
            <p className="deva text-2xl font-bold text-brand md:text-3xl">सबै कुरा, तपाईंको ढोकासम्म</p>
            <h1 className="mt-3 text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink md:text-[4.2rem]">
              Food, groceries and parcels across Nepal
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink-soft">
              Order from restaurants and shops in your city, or send a package across town. Riders who live nearby bring it to your door.
            </p>

            <div className="mt-8 max-w-lg rounded-3xl border border-line bg-mist p-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="flex flex-1 items-center gap-2 rounded-2xl bg-white px-4">
                  <IconPin className="h-5 w-5 shrink-0 text-brand" />
                  <span className="sr-only">Your city</span>
                  <select
                    className="w-full cursor-pointer bg-transparent py-3.5 text-base font-semibold text-ink outline-none"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  >
                    {CITIES.map((c) => <option key={c.line}>{c.line}</option>)}
                  </select>
                </label>
                <button className="btn-primary px-7 py-3.5 text-base" onClick={() => go(city)}>
                  Start ordering
                </button>
              </div>
              <button className="px-3 pb-1.5 pt-2.5 text-sm font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline" onClick={useGps} disabled={locating}>
                {locating ? 'Finding you…' : 'Use my current location instead'}
              </button>
            </div>
            {gpsError && <p className="mt-2 text-sm text-red-700">{gpsError}</p>}

            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
              <span>Pay with</span>
              <span className="rounded-full bg-[#eaf6e4] px-3 py-1 font-semibold text-[#3a8a1d]">eSewa</span>
              <span className="rounded-full bg-[#efe9fb] px-3 py-1 font-semibold text-[#5c2d91]">Khalti</span>
              <span className="rounded-full bg-mist px-3 py-1 font-semibold text-ink">Cash on delivery</span>
            </div>
          </div>

          <RouteScene />
        </div>
        <div className="dhaka" />
      </section>

      {/* Services */}
      <section className="mx-auto max-w-6xl px-4 pt-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="max-w-xl text-3xl font-extrabold tracking-tight md:text-4xl">Order what you need today</h2>
          <Link href="/shop" className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
            See stores near you <IconArrow className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-4 md:grid-rows-2">
          <Link href="/shop" className="group relative overflow-hidden rounded-[28px] bg-brand p-7 text-white md:col-span-2 md:row-span-2 md:p-9">
            <IconBowl className="h-12 w-12" />
            <h3 className="mt-16 text-3xl font-extrabold md:mt-28 md:text-4xl">Food</h3>
            <p className="mt-2 max-w-sm text-white/85">Momo, thakali khana, sekuwa, pizza and bakery orders from restaurants near you.</p>
            <span className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand">
              Browse restaurants <IconArrow className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
            <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full border-[18px] border-white/10" />
          </Link>
          <Link href="/shop" className="group rounded-[28px] bg-marigold p-6 text-ink md:col-span-2">
            <div className="flex items-start justify-between">
              <h3 className="text-2xl font-extrabold">Grocery and mart</h3>
              <IconBasket className="h-9 w-9" />
            </div>
            <p className="mt-3 max-w-sm text-ink/80">Rice, dal, vegetables, milk and household needs from your local mart.</p>
          </Link>
          <Link href="/shop" className="group rounded-[28px] bg-ink p-6 text-white">
            <IconBag className="h-9 w-9 text-marigold" />
            <h3 className="mt-6 text-xl font-extrabold">Shop</h3>
            <p className="mt-1 text-sm text-white/70">Clothes, cosmetics, electronics and gifts.</p>
          </Link>
          <Link href="/parcel" className="group rounded-[28px] border-2 border-ink bg-white p-6">
            <IconBox className="h-9 w-9 text-brand" />
            <h3 className="mt-6 text-xl font-extrabold">Parcel</h3>
            <p className="mt-1 text-sm text-ink-soft">A rider picks up and drops off across town.</p>
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[28px] border border-dashed border-line bg-white px-6 py-5">
          <span className="font-semibold">Coming next to {name}</span>
          {SOON.map((s) => (
            <span key={s} className="rounded-full bg-mist px-3 py-1 text-sm text-ink-soft">{s}</span>
          ))}
        </div>
      </section>

      {/* How it works: a real sequence, so it is numbered */}
      <section className="mx-auto mt-24 max-w-6xl px-4">
        <div className="grid gap-12 rounded-[32px] bg-white p-8 md:grid-cols-[0.8fr_2fr] md:p-12">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">How ordering works</h2>
            <p className="mt-3 text-ink-soft">Three steps from craving to doorstep.</p>
          </div>
          <ol className="grid gap-8 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-xl font-extrabold text-marigold">{i + 1}</div>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Cities grouped by province */}
      <section className="mx-auto mt-24 max-w-6xl px-4">
        <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Where we deliver</h2>
        <p className="mt-3 max-w-xl text-ink-soft">Ten cities in three provinces, with more opening every month. Tap your city to see what delivers there.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PROVINCES.map((p) => (
            <div key={p.name} className="rounded-[28px] border border-line bg-white p-6">
              <div className="flex items-baseline justify-between">
                <h3 className="text-xl font-extrabold">{p.name} Province</h3>
                <span className="text-sm text-ink-soft">{p.cities.length} cities</span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {p.cities.map((c) => (
                  <button key={c} onClick={() => go(c)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-brand hover:bg-brand hover:text-white">
                    {c}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Partners */}
      <section className="mx-auto mt-24 grid max-w-6xl gap-4 px-4 md:grid-cols-2">
        <div className="flex flex-col rounded-[32px] bg-ink p-8 text-white md:p-10">
          <IconStore className="h-10 w-10 text-marigold" />
          <h2 className="mt-6 text-3xl font-extrabold tracking-tight">Sell on {name}</h2>
          <p className="mt-3 max-w-md text-white/75">Restaurants, marts and shops get new customers, a live order screen and payouts to their bank account.</p>
          <div className="mt-auto pt-8">
            <Link href="/vendor" className="btn-primary">List your store</Link>
          </div>
        </div>
        <div className="flex flex-col rounded-[32px] border-2 border-ink bg-white p-8 md:p-10">
          <IconBike className="h-10 w-10 text-brand" />
          <h2 className="mt-6 text-3xl font-extrabold tracking-tight">Ride and earn</h2>
          <p className="mt-3 max-w-md text-ink-soft">Choose your own hours, take deliveries near home and keep most of every delivery fee, plus tips.</p>
          <div className="mt-auto pt-8">
            <Link href="/rider" className="btn-ink">Become a rider</Link>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
