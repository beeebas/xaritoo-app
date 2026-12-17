'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { api } from '@/lib/api';
import { CITIES, saveLocation } from '@/lib/hooks';

const LIVE = [
  { icon: '🍜', title: 'Food', text: 'Momo, thakali sets, pizza and more from restaurants near you.', href: '/shop' },
  { icon: '🛒', title: 'Grocery and Mart', text: 'Rice, vegetables, milk and daily needs in under an hour.', href: '/shop' },
  { icon: '🛍️', title: 'Shop', text: 'Clothes, electronics, cosmetics and gifts from local stores.', href: '/shop' },
  { icon: '📦', title: 'Parcel', text: 'A rider picks up and drops your package across town.', href: '/parcel' },
];

const SOON = ['💊 Pharmacy', '🏍️ Bike and car rides', '🧹 Maids and cleaning', '📚 Home tutors', '🔧 Home repairs', '💇 Salon at home', '🎉 Events and venues', '🏨 Hotels and homestays'];

const STEPS = [
  { n: '1', title: 'Pick your city', text: 'Tell us where you are and see the stores that deliver to you.' },
  { n: '2', title: 'Order in a few taps', text: 'Pay with eSewa, Khalti, your wallet or cash when it arrives.' },
  { n: '3', title: 'Track it live', text: 'Watch your rider on the map and share the delivery code at your door.' },
];

export default function Landing() {
  const router = useRouter();
  const [city, setCity] = useState(CITIES[0].line);
  const [name, setName] = useState('Xaritoo');
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    api<{ business: { name: string } }>('/settings/public').then((s) => setName(s.business.name)).catch(() => undefined);
  }, []);

  const start = () => {
    const c = CITIES.find((x) => x.line === city)!;
    saveLocation(c);
    router.push('/shop');
  };

  const useGps = () => {
    if (!navigator.geolocation) return setGpsError('Your browser cannot share location. Pick your city instead.');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        saveLocation({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), line: 'My location' });
        router.push('/shop');
      },
      () => setGpsError('Location permission was blocked. Pick your city instead.'),
    );
  };

  return (
    <>
      <Header />

      <section className="relative overflow-hidden text-white" style={{ background: 'var(--brand)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide opacity-90">Now delivering in Nepal</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight md:text-5xl">Everything you need, brought to your door</h1>
            <p className="mt-4 max-w-md text-lg opacity-95">Order food, groceries and shopping, or send a parcel across town. One app, local riders, fair prices.</p>
            <div className="mt-8 rounded-2xl bg-white p-3 text-stone-900 shadow-lg">
              <div className="flex flex-col gap-2 sm:flex-row">
                <select className="input sm:flex-1" value={city} onChange={(e) => setCity(e.target.value)} aria-label="Your city">
                  {CITIES.map((c) => <option key={c.line}>{c.line}</option>)}
                </select>
                <button className="btn-primary" onClick={start}>Start ordering</button>
              </div>
              <button className="mt-2 text-sm text-stone-600 hover:underline" onClick={useGps}>📍 Use my current location</button>
              {gpsError && <p className="mt-1 text-xs text-red-700">{gpsError}</p>}
            </div>
          </div>
          <div className="hidden grid-cols-2 gap-4 md:grid">
            {LIVE.map((s) => (
              <div key={s.title} className="rounded-2xl bg-white/15 p-5 backdrop-blur">
                <div className="text-4xl">{s.icon}</div>
                <div className="mt-2 font-bold">{s.title}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-extrabold">What you can order today</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LIVE.map((s) => (
            <Link key={s.title} href={s.href} className="card transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="text-4xl">{s.icon}</div>
              <div className="mt-3 text-lg font-bold">{s.title}</div>
              <p className="mt-1 text-sm text-stone-600">{s.text}</p>
            </Link>
          ))}
        </div>
        <div className="mt-8 rounded-2xl border border-dashed border-stone-300 p-5">
          <div className="font-semibold">Coming soon to {name}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {SOON.map((s) => <span key={s} className="badge bg-stone-100 px-3 py-1 text-sm text-stone-700">{s}</span>)}
          </div>
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-2xl font-extrabold">How it works</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white" style={{ background: 'var(--brand)' }}>{s.n}</div>
                <div>
                  <div className="font-bold">{s.title}</div>
                  <p className="mt-1 text-sm text-stone-600">{s.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-2xl font-extrabold">Cities we deliver in</h2>
        <p className="mt-2 text-stone-600">Kathmandu Valley, Koshi and Butwal first, with more cities opening every month.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {CITIES.map((c) => (
            <button key={c.line} className="btn-ghost" onClick={() => { saveLocation(c); router.push('/shop'); }}>{c.line}</button>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2">
        <div className="card p-6">
          <div className="text-3xl">🏪</div>
          <h3 className="mt-2 text-xl font-bold">Grow your store with us</h3>
          <p className="mt-2 text-sm text-stone-600">Restaurants, groceries and shops get new customers, a live order screen and payouts to their bank.</p>
          <Link href="/vendor" className="btn-primary mt-4">List your store</Link>
        </div>
        <div className="card p-6">
          <div className="text-3xl">🏍️</div>
          <h3 className="mt-2 text-xl font-bold">Earn as a rider</h3>
          <p className="mt-2 text-sm text-stone-600">Choose your own hours, take deliveries near you and keep most of every delivery fee plus tips.</p>
          <Link href="/rider" className="btn-primary mt-4">Become a rider</Link>
        </div>
      </section>

      <Footer />
    </>
  );
}
