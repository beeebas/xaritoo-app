'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { ErrorNote } from '@/components/ui';

const BUDGETS = ['Under Rs 10,000', 'Rs 10,000 to 25,000', 'Rs 25,000 to 50,000', 'Rs 50,000 to 1,00,000', 'Above Rs 1,00,000', 'Not sure yet'];

export default function AdRequestForm({ products }: { products: { id: string; name: string }[] }) {
  const [f, setF] = useState({ company: '', contactName: '', phone: '', email: '', website: '', budget: '', message: '', site: '' });
  const [picked, setPicked] = useState<string[]>(['home-banner']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  if (done) return (
    <div className="mt-5 rounded-2xl bg-[#E7F6EC] p-5 text-success" role="status">
      <b className="block text-[17px]">Thank you, we have your request.</b>
      <span className="text-ink/75">Someone from Xaritoo will call {f.contactName.split(' ')[0]} on {f.phone} within two working days.</span>
    </div>
  );

  return (
    <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr(null);
      try {
        const body = Object.fromEntries(Object.entries({ ...f, placements: picked }).filter(([, v]) => v !== ''));
        await api('/ad-requests', { body }); setDone(true);
      } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
    }}>
      <label className="block"><span className="mb-1 block text-sm font-semibold">Company or brand</span><input className="input" required minLength={2} value={f.company} onChange={set('company')} autoComplete="organization" /></label>
      <label className="block"><span className="mb-1 block text-sm font-semibold">Your name</span><input className="input" required minLength={2} value={f.contactName} onChange={set('contactName')} autoComplete="name" /></label>
      <label className="block"><span className="mb-1 block text-sm font-semibold">Phone</span><input className="input" required inputMode="tel" placeholder="98XXXXXXXX" value={f.phone} onChange={set('phone')} autoComplete="tel" /></label>
      <label className="block"><span className="mb-1 block text-sm font-semibold">Email <span className="font-normal text-slate">(optional)</span></span><input className="input" type="email" value={f.email} onChange={set('email')} autoComplete="email" /></label>
      <label className="block"><span className="mb-1 block text-sm font-semibold">Website or Facebook page <span className="font-normal text-slate">(optional)</span></span><input className="input" value={f.website} onChange={set('website')} /></label>
      <label className="block"><span className="mb-1 block text-sm font-semibold">Budget</span>
        <select className="input" value={f.budget} onChange={set('budget')}><option value="">Choose a range</option>{BUDGETS.map((b) => <option key={b}>{b}</option>)}</select>
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-semibold">Placements you are interested in</legend>
        <div className="flex flex-wrap gap-2">
          {products.map((p) => {
            const on = picked.includes(p.id);
            return <button key={p.id} type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])}
              className={`rounded-full border px-4 py-2 text-sm font-semibold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink'}`}>{p.name}</button>;
          })}
        </div>
      </fieldset>
      <label className="block sm:col-span-2"><span className="mb-1 block text-sm font-semibold">Anything else <span className="font-normal text-slate">(dates, cities, what you sell)</span></span><textarea className="input" rows={3} maxLength={1000} value={f.message} onChange={set('message')} /></label>
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={f.site} onChange={set('site')} />
      <div className="sm:col-span-2">
        <ErrorNote error={err} />
        <button className="btn-primary mt-2 px-8 py-3.5 text-base" disabled={busy || !picked.length}>{busy ? 'Sending…' : 'Send request'}</button>
      </div>
    </form>
  );
}
