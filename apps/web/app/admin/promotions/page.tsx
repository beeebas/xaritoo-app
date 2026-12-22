'use client';

import { useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api, uploadImage } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { inkOn } from '@/lib/content';

type Placement = 'hero' | 'side' | 'strip' | 'module' | 'store';
type Promotion = {
  id: number; placement: Placement; title: string; subtitle: string | null; ctaLabel: string | null; linkUrl: string | null;
  imageUrl: string | null; bgColor: string | null; textColor: string | null; sponsor: string | null; module: string | null;
  storeId: number | null; store: string | null; startsAt: string | null; endsAt: string | null; active: boolean; sortOrder: number;
  views: number; clicks: number; ctr: number | null; state: 'running' | 'scheduled' | 'ended' | 'off';
};
type Mod = { slug: string; name: string; kind: string };
type StoreRow = { id: number; name: string; status: string };

const PLACES: { id: Placement; label: string; help: string }[] = [
  { id: 'hero', label: 'Home: big banner', help: 'Rotates at the top of the home page. Best size 1200 × 600.' },
  { id: 'side', label: 'Home: side tile', help: 'Two tiles beside the big banner on computers. Best size 600 × 600.' },
  { id: 'strip', label: 'Home: promo strip', help: 'Wide banners lower on the home page.' },
  { id: 'module', label: 'Service page banner', help: 'Top of one service, for example Food.' },
  { id: 'store', label: 'Sponsored store', help: 'Puts a store first in listings with a Sponsored label.' },
];
const STATE: Record<Promotion['state'], string> = {
  running: 'bg-emerald-50 text-emerald-800', scheduled: 'bg-sky-50 text-sky-800', ended: 'bg-stone-100 text-stone-600', off: 'bg-stone-100 text-stone-600',
};

type Form = {
  id?: number; placement: Placement; title: string; subtitle: string; ctaLabel: string; linkUrl: string; imageUrl: string;
  bgColor: string; textColor: string; sponsor: string; module: string; storeId: string; startsAt: string; endsAt: string;
  active: boolean; sortOrder: string;
};
const EMPTY: Form = {
  placement: 'hero', title: '', subtitle: '', ctaLabel: '', linkUrl: '', imageUrl: '', bgColor: '#FA812F', textColor: '',
  sponsor: '', module: '', storeId: '', startsAt: '', endsAt: '', active: true, sortOrder: '0',
};
const local = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

function Preview({ f }: { f: Form }) {
  const bg = f.bgColor || '#10284A';
  const fg = f.textColor || inkOn(bg);
  if (f.placement === 'store') return null;
  return (
    <div className="overflow-hidden rounded-2xl" style={{ background: bg, color: fg }}>
      <div className={`flex items-center gap-4 p-5 ${f.placement === 'hero' ? 'min-h-[180px] sm:p-8' : ''}`}>
        <div className="min-w-0 flex-1">
          {f.sponsor && <span className="mb-1.5 inline-block rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold">Sponsored</span>}
          <div className={`font-bold leading-tight ${f.placement === 'hero' ? 'text-[28px]' : 'text-lg'}`}>{f.title || 'Your headline'}</div>
          {f.subtitle && <p className="mt-1.5 text-sm opacity-85">{f.subtitle}</p>}
          {f.ctaLabel && <span className={`mt-3 inline-block rounded-full px-4 py-2 text-sm font-semibold ${fg === '#FFFFFF' ? 'bg-brand text-ink' : 'bg-ink text-white'}`}>{f.ctaLabel}</span>}
        </div>
        {f.imageUrl && <img src={f.imageUrl} alt="" className={`shrink-0 rounded-xl object-cover ${f.placement === 'hero' ? 'h-36 w-48' : 'h-20 w-20'}`} />}
      </div>
    </div>
  );
}

function Editor({ start, mods, stores, onDone }: { start: Form; mods: Mod[]; stores: StoreRow[]; onDone: () => void }) {
  const [f, setF] = useState<Form>(start);
  const a = useAction();
  const set = (patch: Partial<Form>) => setF({ ...f, ...patch });
  const place = PLACES.find((p) => p.id === f.placement)!;
  const save = () => a.run(async () => {
    // Empty fields are sent as null so clearing a field in an edit really clears it.
    const body: Record<string, unknown> = {
      placement: f.placement, title: f.title.trim(), active: f.active, sortOrder: Number(f.sortOrder) || 0,
      subtitle: f.subtitle.trim() || null, ctaLabel: f.ctaLabel.trim() || null, linkUrl: f.linkUrl.trim() || null,
      imageUrl: f.imageUrl || null, bgColor: f.bgColor || null, textColor: f.textColor || null,
      sponsor: f.sponsor.trim() || null, module: f.module || null, storeId: f.storeId ? Number(f.storeId) : null,
      startsAt: f.startsAt ? new Date(f.startsAt).toISOString() : null, endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : null,
    };
    if (f.id) await api(`/admin/promotions/${f.id}`, { method: 'PATCH', body });
    else await api('/admin/promotions', { body });
    onDone();
  });
  return (
    <div className="card mb-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{f.id ? 'Edit banner' : 'New banner or ad'}</h2>
        <button className="text-sm text-slate hover:underline" onClick={onDone}>Cancel</button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="block"><span className="label">Where it shows</span>
            <select className="input" value={f.placement} onChange={(e) => set({ placement: e.target.value as Placement })}>
              {PLACES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <span className="mt-1 block text-xs text-slate">{place.help}</span>
          </label>
          {f.placement === 'module' && (
            <label className="block"><span className="label">Service page</span>
              <select className="input" value={f.module} onChange={(e) => set({ module: e.target.value })}>
                <option value="">Choose a service</option>
                {mods.filter((m) => m.kind !== 'parcel').map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
              </select>
            </label>
          )}
          {f.placement === 'store' && (
            <>
              <label className="block"><span className="label">Store to promote</span>
                <select className="input" value={f.storeId} onChange={(e) => set({ storeId: e.target.value })}>
                  <option value="">Choose a store</option>
                  {stores.filter((s) => s.status === 'approved').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label className="block"><span className="label">Only in this service (optional)</span>
                <select className="input" value={f.module} onChange={(e) => set({ module: e.target.value })}>
                  <option value="">Every listing</option>
                  {mods.filter((m) => m.kind !== 'parcel').map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
                </select>
              </label>
            </>
          )}
          <label className="block"><span className="label">{f.placement === 'store' ? 'Name for your records' : 'Headline'}</span>
            <input className="input" maxLength={90} value={f.title} onChange={(e) => set({ title: e.target.value })} />
          </label>
          {f.placement !== 'store' && (
            <>
              <label className="block"><span className="label">Smaller text</span>
                <input className="input" maxLength={200} value={f.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="label">Button text</span>
                  <input className="input" maxLength={30} placeholder="Order now" value={f.ctaLabel} onChange={(e) => set({ ctaLabel: e.target.value })} />
                </label>
                <label className="block"><span className="label">Opens</span>
                  <input className="input" placeholder="/store/12 or https://…" value={f.linkUrl} onChange={(e) => set({ linkUrl: e.target.value })} />
                </label>
              </div>
              <div className="grid grid-cols-[1fr_auto_auto] items-end gap-3">
                <label className="block"><span className="label">Picture</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm"
                    onChange={async (e) => { const file = e.target.files?.[0]; if (file) await a.run(async () => set({ imageUrl: await uploadImage(file) })); }} />
                </label>
                <label className="block"><span className="label">Background</span><input type="color" className="h-10 w-14 rounded border border-line" value={f.bgColor || '#10284A'} onChange={(e) => set({ bgColor: e.target.value })} /></label>
                <label className="block"><span className="label">Text</span><input type="color" className="h-10 w-14 rounded border border-line" value={f.textColor || inkOn(f.bgColor)} onChange={(e) => set({ textColor: e.target.value })} /></label>
              </div>
              {f.imageUrl && <button className="text-sm text-crimson hover:underline" onClick={() => set({ imageUrl: '' })}>Remove picture</button>}
            </>
          )}
          <label className="block"><span className="label">Advertiser (leave empty for your own banners)</span>
            <input className="input" maxLength={80} placeholder="Shows a Sponsored label when filled" value={f.sponsor} onChange={(e) => set({ sponsor: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="label">Starts (optional)</span><input type="datetime-local" className="input" value={f.startsAt} onChange={(e) => set({ startsAt: e.target.value })} /></label>
            <label className="block"><span className="label">Ends (optional)</span><input type="datetime-local" className="input" value={f.endsAt} onChange={(e) => set({ endsAt: e.target.value })} /></label>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => set({ active: e.target.checked })} /> On</label>
            <label className="flex items-center gap-2 text-sm">Order <input className="input w-20" type="number" value={f.sortOrder} onChange={(e) => set({ sortOrder: e.target.value })} /></label>
          </div>
        </div>
        <div className="space-y-2">
          <div className="text-sm font-semibold text-slate">Preview</div>
          {f.placement === 'store'
            ? <p className="rounded-xl bg-bg p-4 text-sm text-slate">The store shows first in its listings with a small Sponsored label while this runs.</p>
            : <Preview f={f} />}
        </div>
      </div>
      <ErrorNote error={a.error} />
      <button className="btn-primary px-6" disabled={a.busy || !f.title.trim()} onClick={save}>{a.busy ? 'Saving…' : f.id ? 'Save changes' : 'Publish'}</button>
    </div>
  );
}

export default function PromotionsPage() {
  const { data, error, reload } = useApi<Promotion[]>('/admin/promotions');
  const mods = useApi<Mod[]>('/admin/modules');
  const stores = useApi<StoreRow[]>('/admin/stores');
  const [editing, setEditing] = useState<Form | null>(null);
  const [filter, setFilter] = useState<'all' | Promotion['state']>('all');
  const a = useAction();
  if (!data) return error ? <ErrorNote error={error} /> : <Spinner />;

  const toForm = (p: Promotion): Form => ({
    id: p.id, placement: p.placement, title: p.title, subtitle: p.subtitle ?? '', ctaLabel: p.ctaLabel ?? '', linkUrl: p.linkUrl ?? '',
    imageUrl: p.imageUrl ?? '', bgColor: p.bgColor ?? '', textColor: p.textColor ?? '', sponsor: p.sponsor ?? '', module: p.module ?? '',
    storeId: p.storeId ? String(p.storeId) : '', startsAt: local(p.startsAt), endsAt: local(p.endsAt), active: p.active, sortOrder: String(p.sortOrder),
  });
  const list = data.filter((p) => filter === 'all' || p.state === filter);
  const totals = data.reduce((t, p) => ({ views: t.views + p.views, clicks: t.clicks + p.clicks }), { views: 0, clicks: 0 });
  const done = () => { setEditing(null); reload(); };

  return (
    <>
      <PageTitle right={!editing && <button className="btn-primary" onClick={() => setEditing({ ...EMPTY })}>New banner or ad</button>}>Banners and ads</PageTitle>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        {[
          ['Running now', String(data.filter((p) => p.state === 'running').length)],
          ['Scheduled', String(data.filter((p) => p.state === 'scheduled').length)],
          ['Views', totals.views.toLocaleString('en-IN')],
          ['Clicks', `${totals.clicks.toLocaleString('en-IN')}${totals.views ? ` (${((totals.clicks / totals.views) * 100).toFixed(1)}%)` : ''}`],
        ].map(([k, v]) => <div key={k} className="card py-3"><div className="text-xs text-slate">{k}</div><div className="text-xl font-bold">{v}</div></div>)}
      </div>

      {editing && <Editor key={editing.id ?? 'new'} start={editing} mods={mods.data ?? []} stores={stores.data ?? []} onDone={done} />}

      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter">
        {(['all', 'running', 'scheduled', 'ended', 'off'] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)} aria-pressed={filter === s} className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${filter === s ? 'bg-ink text-white' : 'bg-white'}`}>{s}</button>
        ))}
      </div>
      {!list.length ? (
        <div className="card text-sm text-slate">No banners yet. The home page uses its built-in banners until you publish your own.</div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>Banner</th><th>Where</th><th>Status</th><th className="text-right">Views</th><th className="text-right">Clicks</th><th className="text-right">Click rate</th><th /></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <span className="h-9 w-12 shrink-0 rounded bg-cover bg-center" style={{ background: p.imageUrl ? `url(${p.imageUrl}) center/cover` : p.bgColor ?? '#ECEFF3' }} />
                      <div className="min-w-0">
                        <div className="font-semibold">{p.title}</div>
                        <div className="text-xs text-slate">{[p.sponsor && `Sponsored by ${p.sponsor}`, p.store, p.linkUrl].filter(Boolean).join(', ')}</div>
                      </div>
                    </div>
                  </td>
                  <td className="text-sm">{PLACES.find((x) => x.id === p.placement)?.label}{p.module ? ` (${p.module})` : ''}</td>
                  <td>
                    <span className={`badge capitalize ${STATE[p.state]}`}>{p.state}</span>
                    <div className="mt-0.5 text-xs text-slate">{p.state === 'scheduled' ? `From ${when(p.startsAt)}` : p.endsAt ? `Until ${when(p.endsAt)}` : ''}</div>
                  </td>
                  <td className="text-right tabular-nums">{p.views.toLocaleString('en-IN')}</td>
                  <td className="text-right tabular-nums">{p.clicks.toLocaleString('en-IN')}</td>
                  <td className="text-right tabular-nums">{p.ctr === null ? '–' : `${p.ctr}%`}</td>
                  <td className="whitespace-nowrap text-right">
                    <button className="text-sm font-semibold hover:underline" onClick={() => { setEditing(toForm(p)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
                    <button className="ml-3 text-sm hover:underline" disabled={a.busy} onClick={() => a.run(async () => { await api(`/admin/promotions/${p.id}`, { method: 'PATCH', body: { active: !p.active } }); reload(); })}>{p.active ? 'Turn off' : 'Turn on'}</button>
                    <button className="ml-3 text-sm text-crimson hover:underline" disabled={a.busy} onClick={() => { if (confirm(`Delete "${p.title}"? Its view and click counts are deleted too.`)) a.run(async () => { await api(`/admin/promotions/${p.id}`, { method: 'DELETE' }); reload(); }); }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ErrorNote error={a.error} />
    </>
  );
}
