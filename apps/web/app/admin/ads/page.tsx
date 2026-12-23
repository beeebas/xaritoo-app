'use client';

import { useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime } from '@/lib/format';

type Req = { id: number; company: string; contactName: string; phone: string; email: string | null; website: string | null; placements: string[]; budget: string | null; message: string | null; status: string; note: string | null; createdAt: string };
type Promo = { id: number; placement: string; title: string; sponsor: string | null; views: number; clicks: number; startsAt: string | null; endsAt: string | null; active: boolean };

const STATUS: Record<string, { label: string; cls: string }> = {
  new: { label: 'New', cls: 'bg-brand-soft text-brand-text' },
  contacted: { label: 'Contacted', cls: 'bg-[#E4ECF7] text-[#284A7A]' },
  won: { label: 'Won', cls: 'bg-[#E7F6EC] text-success' },
  lost: { label: 'Lost', cls: 'bg-bg text-slate' },
};
const PLACEMENT_NAME: Record<string, string> = { 'home-banner': 'Home page banner', 'side-tiles': 'Side tiles', 'sponsored-store': 'Sponsored store', 'service-spotlight': 'Service spotlight', 'wide-strip': 'Wide strip' };

function ReqCard({ r, reload }: { r: Req; reload: () => void }) {
  const [note, setNote] = useState(r.note ?? '');
  const a = useAction();
  const save = (body: { status?: string; note?: string }) => a.run(async () => { await api(`/admin/ad-requests/${r.id}`, { method: 'PATCH', body }); reload(); }, 'Saved');
  return (
    <li className="rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[16px] font-bold">{r.company}</div>
          <div className="text-sm text-slate">{r.contactName} | <a className="underline" href={`tel:${r.phone}`}>{r.phone}</a>{r.email && <> | <a className="underline" href={`mailto:${r.email}`}>{r.email}</a></>}</div>
          {r.website && <div className="text-sm text-slate">{r.website}</div>}
        </div>
        <div className="text-right">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.label ?? r.status}</span>
          <div className="mt-1 text-xs text-slate">{dateTime(r.createdAt)}</div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">{r.placements.map((p) => <span key={p} className="rounded-full bg-bg px-2.5 py-0.5 text-xs font-semibold">{PLACEMENT_NAME[p] ?? p}</span>)}{r.budget && <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold text-white">{r.budget}</span>}</div>
      {r.message && <p className="mt-2 text-sm">{r.message}</p>}
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <input className="input min-w-[220px] flex-1 py-2" placeholder="Note, like Called, sending rate card" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn-ghost" disabled={a.busy || note === (r.note ?? '')} onClick={() => save({ note })}>Save note</button>
        {Object.keys(STATUS).filter((s) => s !== r.status).map((s) => <button key={s} className="btn-ghost" disabled={a.busy} onClick={() => save({ status: s })}>Mark {STATUS[s].label.toLowerCase()}</button>)}
        <button className="btn-ghost" disabled={a.busy} onClick={() => a.run(async () => {
          await api('/admin/outreach', { body: { company: r.company, contactName: r.contactName, phone: r.phone, email: r.email || undefined, website: r.website || undefined,
            placement: PLACEMENT_NAME[r.placements[0]] ?? undefined, priority: 'High', status: 'replied', nextStep: 'Call with a quote', nextDate: new Date().toISOString().slice(0, 10),
            notes: [r.budget && `Budget: ${r.budget}`, r.message].filter(Boolean).join('\n') || undefined } });
          await api(`/admin/ad-requests/${r.id}`, { method: 'PATCH', body: { status: 'contacted', note: note || 'Added to Outreach' } }); reload();
        }, 'Added to Outreach')}>Add to Outreach</button>
      </div>
      <ErrorNote error={a.error} />
    </li>
  );
}

export default function AdsPage() {
  const reqs = useApi<Req[]>('/admin/ad-requests');
  const promos = useApi<Promo[]>('/admin/promotions');
  const [show, setShow] = useState<string>('open');
  const list = (reqs.data ?? []).filter((r) => show === 'all' || (show === 'open' ? ['new', 'contacted'].includes(r.status) : r.status === show));
  const paid = (promos.data ?? []).filter((p) => p.sponsor);
  const report = (p: Promo) => `${p.sponsor} on Xaritoo: ${p.title}\nPlacement: ${p.placement}\nDates: ${p.startsAt ? new Date(p.startsAt).toLocaleDateString('en-GB') : 'start'} to ${p.endsAt ? new Date(p.endsAt).toLocaleDateString('en-GB') : 'now'}\nViews: ${p.views}\nClicks: ${p.clicks}\nClick rate: ${p.views ? ((p.clicks / p.views) * 100).toFixed(1) : '0.0'}%`;
  return (
    <>
      <PageTitle>Advertisers</PageTitle>
      <p className="-mt-2 mb-5 text-sm text-slate">Requests from the public <a className="underline" href="/advertise" target="_blank">Advertise page</a>. Once a deal is agreed, set up the banner or sponsored store in Banners and ads with the advertiser&rsquo;s name in Sponsor.</p>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Filter requests">
        {[['open', 'Open'], ['won', 'Won'], ['lost', 'Lost'], ['all', 'All']].map(([k, l]) => (
          <button key={k} aria-pressed={show === k} onClick={() => setShow(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${show === k ? 'bg-ink text-white' : 'bg-white'}`}>{l}</button>
        ))}
      </div>
      {!reqs.data ? <Spinner /> : list.length ? <ul className="space-y-3">{list.map((r) => <ReqCard key={r.id} r={r} reload={reqs.reload} />)}</ul>
        : <p className="rounded-2xl bg-white p-5 text-slate">No requests here yet. Share xaritoo.com/advertise with businesses you meet.</p>}

      <h2 className="mb-3 mt-10 text-lg font-bold">Paid campaigns</h2>
      {!promos.data ? <Spinner /> : paid.length ? (
        <div className="overflow-x-auto rounded-2xl bg-white">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left text-slate"><th className="p-3">Advertiser</th><th className="p-3">Campaign</th><th className="p-3 text-right">Views</th><th className="p-3 text-right">Clicks</th><th className="p-3 text-right">Click rate</th><th className="p-3" /></tr></thead>
            <tbody>
              {paid.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="p-3 font-semibold">{p.sponsor}</td><td className="p-3">{p.title}<div className="text-xs text-slate">{p.placement}{p.active ? '' : ' (off)'}</div></td>
                  <td className="p-3 text-right tabular-nums">{p.views}</td><td className="p-3 text-right tabular-nums">{p.clicks}</td>
                  <td className="p-3 text-right tabular-nums">{p.views ? ((p.clicks / p.views) * 100).toFixed(1) : '0.0'}%</td>
                  <td className="p-3"><button className="btn-ghost" onClick={() => navigator.clipboard.writeText(report(p))}>Copy report</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="rounded-2xl bg-white p-5 text-slate">No paid campaigns yet. A banner counts as paid when its Sponsor field has the advertiser&rsquo;s name.</p>}
    </>
  );
}
