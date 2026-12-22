'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import type { HomeSection, SectionKind } from '@/lib/content';

type Layout = { announcement: { active: boolean; text: string; linkUrl: string }; sections: HomeSection[] };
type Mod = { slug: string; name: string; kind: string; active: boolean };

const KINDS: { kind: SectionKind; label: string; help: string; module?: boolean; limit?: boolean }[] = [
  { kind: 'hero', label: 'Big banner', help: 'Carousel of your Hero banners, with the two Side banners beside it on computers.' },
  { kind: 'modules', label: 'Service circles', help: 'One circle per service. Switched-off services marked Coming soon show greyed out.' },
  { kind: 'flash', label: 'Flash Sale', help: 'Biggest discounts near the customer, with a countdown. Without an end time it restarts at midnight every day.', limit: true },
  { kind: 'offers', label: 'Offers row', help: 'Items with a sale price.', module: true, limit: true },
  { kind: 'stores', label: 'Stores row', help: 'Nearby stores. Sponsored stores come first.', module: true, limit: true },
  { kind: 'products', label: 'Products grid', help: 'A mix of items from different stores.', module: true, limit: true },
  { kind: 'strip', label: 'Promo strip', help: 'Your Strip banners, side by side.' },
  { kind: 'tiles', label: 'Parcel and Sell tiles', help: 'Links to send a parcel and to sell on the site.' },
  { kind: 'trust', label: 'Trust row', help: 'Payment options, delivery code and local riders.' },
  { kind: 'categories', label: 'Shop by category', help: 'Picture tiles for the item categories stores use, such as Momo or Vegetables.' },
  { kind: 'ranked', label: 'Loved nearby', help: 'A feature card with Top rated and Biggest savings lists.' },
];
const meta = (k: SectionKind) => KINDS.find((x) => x.kind === k)!;

export default function AdminHome() {
  const { data, error, reload } = useApi<Layout>('/admin/home');
  const mods = useApi<Mod[]>('/admin/modules');
  const [form, setForm] = useState<Layout | null>(null);
  const [adding, setAdding] = useState<SectionKind>('stores');
  const a = useAction();
  useEffect(() => { if (data) setForm(JSON.parse(JSON.stringify(data))); }, [data]);
  if (!form) return error ? <ErrorNote error={error} /> : <Spinner />;

  const dirty = JSON.stringify(form) !== JSON.stringify(data);
  const set = (i: number, patch: Partial<HomeSection>) =>
    setForm({ ...form, sections: form.sections.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: -1 | 1) => {
    const next = [...form.sections];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setForm({ ...form, sections: next });
  };
  const remove = (i: number) => setForm({ ...form, sections: form.sections.filter((_, k) => k !== i) });
  const add = () => {
    const base = adding;
    let id: string = base;
    for (let n = 2; form.sections.some((s) => s.id === id); n++) id = `${base}-${n}`;
    const m = meta(adding);
    setForm({ ...form, sections: [...form.sections, { id, kind: adding, title: m.label, active: true, ...(m.limit ? { limit: 8 } : {}) }] });
  };
  const save = () => a.run(async () => {
    const clean = {
      announcement: form.announcement,
      sections: form.sections.map((s) => ({
        id: s.id, kind: s.kind, title: s.title, active: s.active,
        ...(s.subtitle ? { subtitle: s.subtitle } : {}),
        ...(s.module && meta(s.kind).module ? { module: s.module } : {}),
        ...(s.limit && meta(s.kind).limit ? { limit: Number(s.limit) } : {}),
        ...(s.kind === 'flash' && s.endsAt ? { endsAt: s.endsAt } : {}),
      })),
    };
    await api('/admin/home', { method: 'PUT', body: clean });
    await reload();
  }, 'Home page saved. It is live now.');

  return (
    <>
      <PageTitle right={<Link href="/" target="_blank" className="btn-ghost">Open home page</Link>}>Home page</PageTitle>
      <p className="mb-4 max-w-2xl text-sm text-slate">
        Choose what customers see on the home page and in what order. Banners and ads are managed in <Link className="link" href="/admin/promotions">Banners and ads</Link>; service names, colours and icons in <Link className="link" href="/admin/modules">Services</Link>.
      </p>

      <section className="card mb-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold">Announcement bar</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.announcement.active} onChange={(e) => setForm({ ...form, announcement: { ...form.announcement, active: e.target.checked } })} /> Show</label>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_260px]">
          <label className="block"><span className="label">Message</span>
            <input className="input" maxLength={200} value={form.announcement.text} onChange={(e) => setForm({ ...form, announcement: { ...form.announcement, text: e.target.value } })} />
          </label>
          <label className="block"><span className="label">Link (optional)</span>
            <input className="input" placeholder="/deals" value={form.announcement.linkUrl} onChange={(e) => setForm({ ...form, announcement: { ...form.announcement, linkUrl: e.target.value } })} />
          </label>
        </div>
        {form.announcement.active && form.announcement.text && (
          <div className="rounded-lg bg-ink px-3 py-1.5 text-center text-[13px] text-white/90">{form.announcement.text}</div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Sections, top to bottom</h2>
        <ol className="space-y-2">
          {form.sections.map((s, i) => {
            const m = meta(s.kind);
            return (
              <li key={s.id} className={`rounded-xl border border-line p-3 ${s.active ? 'bg-white' : 'bg-bg opacity-75'}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex flex-col">
                    <button className="px-1 text-slate hover:text-ink disabled:opacity-30" aria-label={`Move ${s.title} up`} disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
                    <button className="px-1 text-slate hover:text-ink disabled:opacity-30" aria-label={`Move ${s.title} down`} disabled={i === form.sections.length - 1} onClick={() => move(i, 1)}>▼</button>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate">{m.label}</div>
                    <input className="input mt-1" value={s.title} maxLength={60} aria-label="Section title" onChange={(e) => set(i, { title: e.target.value })} />
                  </div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.active} onChange={(e) => set(i, { active: e.target.checked })} /> Show</label>
                  <button className="text-sm text-crimson hover:underline" onClick={() => remove(i)}>Remove</button>
                </div>
                <div className="mt-2 grid gap-2 pl-7 md:grid-cols-3">
                  <input className="input" placeholder="Small line under the title (optional)" maxLength={140} value={s.subtitle ?? ''} onChange={(e) => set(i, { subtitle: e.target.value })} />
                  {m.module && (
                    <select className="input" value={s.module ?? ''} onChange={(e) => set(i, { module: e.target.value || undefined })} aria-label="Service">
                      <option value="">All services</option>
                      {(mods.data ?? []).filter((x) => x.kind !== 'parcel').map((x) => <option key={x.slug} value={x.slug}>{x.name}{x.active ? '' : ' (off)'}</option>)}
                    </select>
                  )}
                  {s.kind === 'flash' && (
                    <label className="flex items-center gap-2 text-sm text-slate">Ends
                      <input className="input" type="datetime-local" value={s.endsAt ? new Date(new Date(s.endsAt).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}
                        onChange={(e) => set(i, { endsAt: e.target.value ? new Date(e.target.value).toISOString() : undefined })} />
                    </label>
                  )}
                  {m.limit && (
                    <label className="flex items-center gap-2 text-sm text-slate">Show up to
                      <input className="input w-20" type="number" min={1} max={48} value={s.limit ?? 8} onChange={(e) => set(i, { limit: Number(e.target.value) })} />
                    </label>
                  )}
                </div>
                <p className="mt-1.5 pl-7 text-xs text-slate">{m.help}</p>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <select className="input w-auto" value={adding} onChange={(e) => setAdding(e.target.value as SectionKind)} aria-label="Section type to add">
            {KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
          </select>
          <button className="btn-ghost" onClick={add}>Add section</button>
        </div>
      </section>

      <div className="sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 border-t border-line bg-bg/95 py-3 backdrop-blur">
        <button className="btn-primary px-6" disabled={a.busy || !dirty} onClick={save}>{a.busy ? 'Saving…' : 'Save and publish'}</button>
        {dirty && <button className="btn-ghost" onClick={() => setForm(JSON.parse(JSON.stringify(data)))}>Discard changes</button>}
        {a.done && !dirty && <span className="text-sm text-emerald-700">{a.done}</span>}
        <ErrorNote error={a.error} />
      </div>
    </>
  );
}
