'use client';

import dynamic from 'next/dynamic';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ErrorNote, Field, PageTitle, Spinner, Status, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { money } from '@/lib/format';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Store = { id: number; name: string; address: string; moduleId: number; zoneId: number; status: string; commissionBp: number | null; balance: number; isOpen: boolean; phone: string | null; panVat: string | null; createdAt: string };
type Mod = { id: number; slug: string; name: string; kind: string };
type Zone = { id: number; name: string };

function StoresInner() {
  const [status, setStatus] = useState(useSearchParams().get('status') ?? '');
  const stores = useApi<Store[]>(`/admin/stores${status ? `?status=${status}` : ''}`, [status]);
  const mods = useApi<Mod[]>('/admin/modules');
  const zones = useApi<Zone[]>('/admin/zones');
  const [show, setShow] = useState(false);
  const [f, setF] = useState({ ownerPhone: '', ownerName: '', module: 'food', name: '', address: '', commission: '', selfDelivery: false });
  const [pt, setPt] = useState<{ lat: number; lng: number } | null>(null);
  const a = useAction(), add = useAction();

  const modName = (id: number) => mods.data?.find((m) => m.id === id)?.name ?? id;
  const zoneName = (id: number) => zones.data?.find((z) => z.id === id)?.name ?? id;

  const setStore = (s: Store, body: Record<string, unknown>) =>
    a.run(async () => {
      await api(`/admin/stores/${s.id}`, { method: 'PATCH', body });
      stores.reload();
    });

  return (
    <>
      <PageTitle right={<button className="btn-primary" onClick={() => setShow(!show)}>{show ? 'Close' : 'Add store'}</button>}>Stores</PageTitle>

      {show && (
        <div className="card mb-6 grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Owner mobile"><input className="input" value={f.ownerPhone} onChange={(e) => setF({ ...f, ownerPhone: e.target.value })} /></Field>
              <Field label="Owner name"><input className="input" value={f.ownerName} onChange={(e) => setF({ ...f, ownerName: e.target.value })} /></Field>
              <Field label="Store name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="Type">
                <select className="input" value={f.module} onChange={(e) => setF({ ...f, module: e.target.value })}>
                  {mods.data?.filter((m) => m.kind === 'goods').map((m) => <option key={m.id} value={m.slug}>{m.name}</option>)}
                </select>
              </Field>
              <Field label="Address"><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
              <Field label="Commission % (blank = service default)"><input className="input" value={f.commission} onChange={(e) => setF({ ...f, commission: e.target.value })} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.selfDelivery} onChange={(e) => setF({ ...f, selfDelivery: e.target.checked })} /> Store delivers with its own staff</label>
            <button className="btn-primary" disabled={add.busy || !pt || !f.name || !f.ownerPhone} onClick={() => add.run(async () => {
              await api('/admin/stores', { body: {
                ownerPhone: f.ownerPhone, ownerName: f.ownerName || undefined, module: f.module, name: f.name, address: f.address,
                lat: pt!.lat, lng: pt!.lng, selfDelivery: f.selfDelivery,
                ...(f.commission ? { commissionBp: Math.round(Number(f.commission) * 100) } : {}),
              } });
              setShow(false);
              stores.reload();
            })}>Create store</button>
            <p className="text-xs text-stone-500">The owner logs in with this mobile number and goes straight to their store panel to add the menu.</p>
            <ErrorNote error={add.error} />
          </div>
          <div>
            <MapView center={pt ?? { lat: 27.7172, lng: 85.324 }} zoom={12} pick={pt} onPick={setPt} height={300} />
            <p className="mt-1 text-xs text-stone-500">{pt ? `Location set: ${pt.lat}, ${pt.lng}` : 'Click the store location on the map.'}</p>
          </div>
        </div>
      )}

      <div className="mb-3 flex gap-2">
        {['', 'pending', 'approved', 'suspended', 'rejected'].map((s) => (
          <button key={s} className={s === status ? 'btn-primary' : 'btn-ghost'} onClick={() => setStatus(s)}>{s || 'All'}</button>
        ))}
      </div>
      <ErrorNote error={a.error} />
      {!stores.data ? <Spinner /> : (
        <div className="card overflow-x-auto p-0">
          <table className="tbl">
            <thead><tr><th>Store</th><th>Type</th><th>City</th><th>Status</th><th>Commission</th><th>Balance owed</th><th>Actions</th></tr></thead>
            <tbody>
              {stores.data.map((s) => (
                <tr key={s.id}>
                  <td><b>{s.name}</b><div className="text-xs text-stone-500">{s.address} {s.phone} {s.panVat && `PAN ${s.panVat}`}</div></td>
                  <td>{modName(s.moduleId)}</td>
                  <td>{zoneName(s.zoneId)}</td>
                  <td><Status value={s.status} /></td>
                  <td>
                    <input className="input w-20" defaultValue={s.commissionBp != null ? s.commissionBp / 100 : ''} placeholder="default"
                      onBlur={(e) => e.target.value !== (s.commissionBp != null ? String(s.commissionBp / 100) : '') && e.target.value &&
                        setStore(s, { status: s.status, commissionBp: Math.round(Number(e.target.value) * 100) })} />
                  </td>
                  <td>{money(s.balance)}</td>
                  <td className="space-x-1 whitespace-nowrap">
                    {s.status !== 'approved' && <button className="btn-primary" onClick={() => setStore(s, { status: 'approved' })}>Approve</button>}
                    {s.status === 'pending' && <button className="btn-ghost" onClick={() => setStore(s, { status: 'rejected' })}>Reject</button>}
                    {s.status === 'approved' && <button className="btn-ghost" onClick={() => setStore(s, { status: 'suspended' })}>Suspend</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!stores.data.length && <p className="p-6 text-center text-sm text-stone-500">No stores here.</p>}
        </div>
      )}
    </>
  );
}

export default function StoresPage() {
  return <Suspense><StoresInner /></Suspense>;
}
