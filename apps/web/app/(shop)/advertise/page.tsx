import type { Metadata } from 'next';
import { serverApi } from '@/lib/server';
import { Ridge, TINT } from '@/components/Ridge';
import AdRequestForm from './AdRequestForm';

export const metadata: Metadata = {
  title: 'Advertise on Xaritoo | Reach shoppers across Nepal',
  description: 'Put your brand in front of people ordering food, groceries, shopping, services and hotels on Xaritoo. Home page banners, sponsored stores and service spotlights.',
  alternates: { canonical: '/advertise' },
};

type Reach = { stores: number; cities: number; services: number };

/** Small drawings of where each placement shows, in the site's own layout. */
function Mock({ kind }: { kind: string }) {
  const box = 'rounded-[3px] bg-ink/10';
  const hot = 'rounded-[3px] bg-brand';
  return (
    <div aria-hidden className="grid h-[92px] grid-rows-[10px_1fr] gap-1.5 rounded-lg border border-line bg-white p-2">
      <div className={box} />
      {kind === 'home-banner' && <div className="grid grid-cols-[1fr_2.4fr_1fr] gap-1.5"><div className={box} /><div className={hot} /><div className={box} /></div>}
      {kind === 'side-tiles' && <div className="grid grid-cols-[1fr_2.4fr_1fr] gap-1.5"><div className={box} /><div className={box} /><div className="grid gap-1.5"><div className={hot} /><div className={hot} /></div></div>}
      {kind === 'wide-strip' && <div className="grid grid-rows-3 gap-1.5"><div className={box} /><div className={hot} /><div className={box} /></div>}
      {kind === 'sponsored-store' && <div className="grid grid-cols-3 gap-1.5"><div className={`${hot} relative`}><span className="absolute left-1 top-1 h-1.5 w-4 rounded-sm bg-white" /></div><div className={box} /><div className={box} /></div>}
      {kind === 'service-spotlight' && <div className="grid grid-rows-[1.2fr_1fr] gap-1.5"><div className={hot} /><div className="grid grid-cols-3 gap-1.5"><div className={box} /><div className={box} /><div className={box} /></div></div>}
    </div>
  );
}

const PRODUCTS = [
  { id: 'home-banner', name: 'Home page banner', where: 'The large slide at the top of the home page, seen first by every visitor.', best: 'Launches, seasonal offers, brand campaigns' },
  { id: 'side-tiles', name: 'Side tiles', where: 'The two tiles beside the home banner on computers, and under it on phones.', best: 'A steady presence next to the main slide' },
  { id: 'sponsored-store', name: 'Sponsored store', where: 'Your store shown first in its service and city, marked Sponsored.', best: 'Restaurants, shops and service providers selling on Xaritoo' },
  { id: 'service-spotlight', name: 'Service spotlight', where: 'A banner at the top of one service, such as Food, Pharmacy or Hotels.', best: 'Reaching people who are already shopping your category' },
  { id: 'wide-strip', name: 'Wide strip', where: 'A full-width banner between home page sections.', best: 'Simple, low-cost awareness' },
];

export default async function Advertise() {
  const r = await serverApi<Reach>('/advertise/reach');
  return (
    <div className="mx-auto max-w-5xl space-y-6 py-4">
      <section className="relative mt-14 overflow-hidden rounded-3xl bg-ink px-6 py-10 text-white sm:mt-20 sm:px-10 sm:py-14">
        <Ridge color="#10284A" />
        <svg aria-hidden viewBox="0 0 440 72" className="pointer-events-none absolute -right-10 bottom-0 h-[90px] w-[540px] opacity-[.14]"><path d="M0 72 L58 40 L88 50 L150 8 L186 34 L212 22 L262 52 L300 30 L344 56 L372 46 L440 72 Z" fill="#FA812F" /></svg>
        <p className="relative font-semibold text-brand">Advertise on Xaritoo</p>
        <h1 className="relative mt-2 max-w-[18ch] text-[34px] font-bold leading-[1.1] tracking-tight sm:text-[46px]">Be seen where Nepal shops every day.</h1>
        <p className="relative mt-4 max-w-[56ch] text-[17px] text-white/75">People open Xaritoo to order dinner, groceries, beauty products, home services and hotel rooms. Your brand can be the first thing they see.</p>
        <a href="#request" className="relative mt-7 inline-flex rounded-full bg-brand px-7 py-3.5 font-bold text-ink hover:bg-brand-deep">Ask for a quote</a>
        {r && (
          <dl className="relative mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-white/15 pt-6">
            {[[r.cities, 'cities'], [r.services, 'services'], [r.stores, 'local stores']].map(([n, l]) => (
              <div key={String(l)}><dt className="sr-only">{l}</dt><dd><span className="block text-[30px] font-bold leading-none">{n}</span><span className="text-sm text-white/65">{l}</span></dd></div>
            ))}
          </dl>
        )}
      </section>

      <section aria-labelledby="where">
        <h2 id="where" className="text-[24px] font-bold tracking-tight">Where your ad can appear</h2>
        <p className="mt-1 text-slate">Every placement counts views and clicks, and you get a report at the end of the campaign.</p>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-2xl bg-white p-5">
              <Mock kind={p.id} />
              <h3 className="text-[17px] font-bold">{p.name}</h3>
              <p className="text-sm text-ink/75">{p.where}</p>
              <p className="mt-auto text-sm"><span className="text-slate">Good for </span>{p.best}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative mt-16 rounded-3xl p-6 sm:p-8" style={{ background: TINT.leaf }} aria-labelledby="how">
        <Ridge color={TINT.leaf} />
        <h2 id="how" className="text-[24px] font-bold tracking-tight">How it works</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ['Tell us what you want', 'Pick the placements, your dates and a rough budget in the form below.'],
            ['Get a quote and a plan', 'We call you within two working days with prices and a schedule.'],
            ['Go live and see results', 'Your ad runs on the dates agreed. We send views, clicks and orders when it ends.'],
          ].map(([t, d], k) => (
            <li key={t} className="rounded-2xl bg-white p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{k + 1}</span>
              <h3 className="mt-3 font-bold">{t}</h3>
              <p className="mt-1 text-sm text-ink/75">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="request" className="scroll-mt-24 rounded-3xl bg-white p-6 sm:p-8" aria-labelledby="req">
        <h2 id="req" className="text-[24px] font-bold tracking-tight">Ask for a quote</h2>
        <p className="mt-1 text-slate">No payment now. We reply by phone within two working days.</p>
        <AdRequestForm products={PRODUCTS.map(({ id, name }) => ({ id, name }))} />
      </section>
    </div>
  );
}
