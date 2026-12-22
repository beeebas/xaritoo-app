'use client';

import { useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { ModuleIcon, deepen } from '@/lib/content';

type Mod = {
  id: number; slug: string; name: string; kind: string; defaultCommissionBp: number; active: boolean; sortOrder: number;
  tagline: string | null; icon: string | null; color: string | null; comingSoon: boolean;
};
const ICONS = ['bowl', 'basket', 'bag', 'box', 'pill', 'tool', 'building', 'tag', 'store', 'bike'];
const KIND: Record<string, string> = { goods: 'Orders from stores', parcel: 'Parcel delivery', booking: 'Bookings', ride: 'Rides' };

function Row({ m, onSaved }: { m: Mod; onSaved: () => void }) {
  const [f, setF] = useState({
    name: m.name, tagline: m.tagline ?? '', icon: m.icon ?? 'store', color: m.color ?? '#ECEFF3',
    pct: String(m.defaultCommissionBp / 100), sortOrder: String(m.sortOrder),
  });
  const a = useAction();
  const dirty = f.name !== m.name || f.tagline !== (m.tagline ?? '') || f.icon !== (m.icon ?? 'store') || f.color.toLowerCase() !== (m.color ?? '#ECEFF3').toLowerCase()
    || Number(f.pct) * 100 !== m.defaultCommissionBp || Number(f.sortOrder) !== m.sortOrder;
  const patch = (body: Record<string, unknown>) => a.run(async () => { await api(`/admin/modules/${m.id}`, { method: 'PATCH', body }); onSaved(); }, 'Saved');
  const status = m.active ? 'Live' : m.comingSoon ? 'Coming soon' : 'Hidden';

  return (
    <li className="card space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full" style={{ background: f.color, color: deepen(f.color) }}>
          <ModuleIcon icon={f.icon} className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-bold">{m.name}</div>
          <div className="text-xs text-slate">{KIND[m.kind] ?? m.kind}, /{m.slug}</div>
        </div>
        <span className={`badge ${m.active ? 'bg-emerald-50 text-emerald-800' : m.comingSoon ? 'bg-amber-50 text-amber-800' : 'bg-stone-100 text-stone-600'}`}>{status}</span>
        <div className="flex gap-1" role="group" aria-label={`${m.name} status`}>
          <button className={`rounded-full px-3 py-1 text-sm font-semibold ${m.active ? 'bg-ink text-white' : 'bg-bg'}`} disabled={a.busy} onClick={() => patch({ active: true })}>Live</button>
          <button className={`rounded-full px-3 py-1 text-sm font-semibold ${!m.active && m.comingSoon ? 'bg-ink text-white' : 'bg-bg'}`} disabled={a.busy} onClick={() => patch({ active: false, comingSoon: true })}>Coming soon</button>
          <button className={`rounded-full px-3 py-1 text-sm font-semibold ${!m.active && !m.comingSoon ? 'bg-ink text-white' : 'bg-bg'}`} disabled={a.busy} onClick={() => patch({ active: false, comingSoon: false })}>Hidden</button>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_2fr]">
        <label className="block"><span className="label">Name</span><input className="input" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="block"><span className="label">Short line for customers</span><input className="input" maxLength={140} value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <span className="label">Icon</span>
          <div className="flex flex-wrap gap-1">
            {ICONS.map((i) => (
              <button key={i} type="button" aria-label={i} aria-pressed={f.icon === i} onClick={() => setF({ ...f, icon: i })}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border ${f.icon === i ? 'border-ink bg-bg' : 'border-line'}`}>
                <ModuleIcon icon={i} className="h-5 w-5" />
              </button>
            ))}
          </div>
        </div>
        <label className="block"><span className="label">Colour</span><input type="color" className="h-9 w-14 rounded border border-line" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} /></label>
        <label className="block"><span className="label">Commission %</span><input className="input w-24" inputMode="decimal" value={f.pct} onChange={(e) => setF({ ...f, pct: e.target.value })} /></label>
        <label className="block"><span className="label">Order</span><input className="input w-20" type="number" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: e.target.value })} /></label>
        <button className="btn-primary" disabled={a.busy || !dirty || !f.name.trim()} onClick={() => patch({
          name: f.name.trim(), tagline: f.tagline.trim(), icon: f.icon, color: f.color.toUpperCase(),
          defaultCommissionBp: Math.round(Number(f.pct) * 100), sortOrder: Number(f.sortOrder) || 0,
        })}>Save</button>
        {a.done && !dirty && <span className="text-sm text-emerald-700">{a.done}</span>}
      </div>
      <ErrorNote error={a.error} />
    </li>
  );
}

export default function ModulesPage() {
  const { data, reload, error } = useApi<Mod[]>('/admin/modules');
  if (!data) return error ? <ErrorNote error={error} /> : <Spinner />;
  return (
    <>
      <PageTitle>Services</PageTitle>
      <p className="mb-4 max-w-2xl text-sm text-slate">
        Live services take orders and show in the menu, home page and footer. Coming soon shows them greyed out so customers know what is next. Hidden removes them everywhere.
        A live service also has to be switched on for each city in Cities and zones. Commission is the default; you can set a different rate per store.
      </p>
      <ul className="space-y-3">{data.map((m) => <Row key={`${m.id}-${m.active}-${m.comingSoon}`} m={m} onSaved={reload} />)}</ul>
    </>
  );
}
