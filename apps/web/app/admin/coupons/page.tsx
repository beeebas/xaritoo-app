'use client';

import { useState } from 'react';
import { ErrorNote, Field, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { dateTime, money, toPaisa } from '@/lib/format';

type Coupon = { id: number; code: string; type: string; value: number; maxDiscount: number | null; minOrder: number; perUserLimit: number; firstOrderOnly: boolean; moduleId: number | null; endsAt: string | null; active: boolean; showPublic: boolean; title: string | null };
type Mod = { id: number; slug: string; name: string };

export default function CouponsPage() {
  const coupons = useApi<Coupon[]>('/admin/coupons');
  const mods = useApi<Mod[]>('/admin/modules');
  const [f, setF] = useState({ code: '', type: 'percent', value: '10', max: '100', min: '300', perUser: '1', first: false, module: '', endsAt: '', showPublic: false, title: '' });
  const a = useAction();

  const create = () => a.run(async () => {
    await api('/admin/coupons', { body: {
      code: f.code, type: f.type,
      value: f.type === 'percent' ? Math.round(Number(f.value) * 100) : toPaisa(f.value),
      maxDiscount: f.max ? toPaisa(f.max) : undefined, minOrder: toPaisa(f.min), perUserLimit: Number(f.perUser),
      firstOrderOnly: f.first, module: f.module || undefined, endsAt: f.endsAt || undefined,
      showPublic: f.showPublic, title: f.title.trim() || undefined,
    } });
    setF({ ...f, code: '' });
    coupons.reload();
  }, 'Coupon created');

  return (
    <>
      <PageTitle>Coupons</PageTitle>
      <div className="card mb-6 space-y-3">
        <h2 className="font-semibold">New coupon</h2>
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Code"><input className="input uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
          <Field label="Type">
            <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="percent">Percent off</option><option value="flat">Rupees off</option></select>
          </Field>
          <Field label={f.type === 'percent' ? 'Percent' : 'Rupees off'}><input className="input" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
          <Field label="Max discount (Rs)"><input className="input" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} /></Field>
          <Field label="Minimum order (Rs)"><input className="input" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} /></Field>
          <Field label="Uses per customer"><input className="input" value={f.perUser} onChange={(e) => setF({ ...f, perUser: e.target.value })} /></Field>
          <Field label="Only for service">
            <select className="input" value={f.module} onChange={(e) => setF({ ...f, module: e.target.value })}>
              <option value="">All services</option>{mods.data?.map((m) => <option key={m.id} value={m.slug}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Ends on"><input type="date" className="input" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></Field>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.first} onChange={(e) => setF({ ...f, first: e.target.checked })} /> First order only</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.showPublic} onChange={(e) => setF({ ...f, showPublic: e.target.checked })} /> Show on the Deals page</label>
          {f.showPublic && <input className="input max-w-sm" placeholder="Headline, for example: 10% off your first order" maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}
        </div>
        <button className="btn-primary" disabled={a.busy || !f.code} onClick={create}>Create coupon</button>
        <ErrorNote error={a.error} />
        {a.done && <p className="text-sm text-emerald-700">{a.done}</p>}
      </div>
      {!coupons.data ? <Spinner /> : (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>Code</th><th>Discount</th><th>Min order</th><th>Rules</th><th>Ends</th><th>On Deals page</th><th>On</th></tr></thead>
            <tbody>
              {coupons.data.map((c) => (
                <tr key={c.id}>
                  <td className="font-mono font-bold">{c.code}</td>
                  <td>{c.type === 'percent' ? `${c.value / 100}%` : money(c.value)}{c.maxDiscount ? ` up to ${money(c.maxDiscount)}` : ''}</td>
                  <td>{money(c.minOrder)}</td>
                  <td>{c.perUserLimit}× per user{c.firstOrderOnly ? ', first order' : ''}{c.moduleId ? `, ${mods.data?.find((m) => m.id === c.moduleId)?.name}` : ''}</td>
                  <td>{c.endsAt ? dateTime(c.endsAt) : '—'}</td>
                  <td><input type="checkbox" aria-label={`Show ${c.code} on the Deals page`} checked={c.showPublic} onChange={(e) => a.run(async () => { await api(`/admin/coupons/${c.id}`, { method: 'PATCH', body: { showPublic: e.target.checked } }); coupons.reload(); })} /></td>
                  <td><input type="checkbox" checked={c.active} onChange={(e) => a.run(async () => { await api(`/admin/coupons/${c.id}`, { method: 'PATCH', body: { active: e.target.checked } }); coupons.reload(); })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
