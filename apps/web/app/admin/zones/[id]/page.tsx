'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { ErrorNote, Field, PageTitle, Saved, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { money, toPaisa, toRupees } from '@/lib/format';
import type { Zone } from '@/lib/types';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type ZoneModule = { id: number; slug: string; name: string; kind: string; active: boolean; enabledInZone: boolean };
type ParcelCat = { id: number; name: string; baseFee: number; perKmFee: number; maxWeightKg: number; active: boolean };

export default function ZoneDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const zones = useApi<Zone[]>('/admin/zones');
  const mods = useApi<ZoneModule[]>(`/admin/zones/${id}/modules`);
  const cats = useApi<ParcelCat[]>(`/admin/parcel-categories?zoneId=${id}`);
  const zone = zones.data?.find((z) => z.id === Number(id));
  const [f, setF] = useState<Record<string, string | boolean>>({});
  const [redraw, setRedraw] = useState<[number, number][] | null>(null);
  const [newCat, setNewCat] = useState({ name: '', base: '80', perKm: '15', maxKg: '10' });
  const save = useAction(), m = useAction(), pc = useAction();

  useEffect(() => {
    if (zone) setF({
      name: zone.name, city: zone.city, baseFee: toRupees(zone.deliveryBaseFee), baseKm: String(zone.deliveryBaseKm),
      perKm: toRupees(zone.deliveryPerKmFee), maxKm: String(zone.maxDeliveryKm), riderShare: String(zone.riderShareBp / 100),
      codLimit: toRupees(zone.codLimit), active: zone.active,
    });
  }, [zone]);

  if (!zone) return zones.error ? <ErrorNote error={zones.error} /> : <Spinner />;
  const center = { lat: zone.polygon[0][1], lng: zone.polygon[0][0] };

  const saveZone = () =>
    save.run(async () => {
      await api(`/admin/zones/${id}`, {
        method: 'PATCH',
        body: {
          name: f.name, city: f.city, deliveryBaseFee: toPaisa(f.baseFee as string), deliveryBaseKm: Number(f.baseKm),
          deliveryPerKmFee: toPaisa(f.perKm as string), maxDeliveryKm: Number(f.maxKm), riderShareBp: Math.round(Number(f.riderShare) * 100),
          codLimit: toPaisa(f.codLimit as string), active: f.active,
          ...(redraw && redraw.length >= 3 ? { polygon: redraw } : {}),
        },
      });
      setRedraw(null);
      zones.reload();
    }, 'Saved');

  const input = (k: string, label: string) => (
    <Field label={label}><input className="input" value={String(f[k] ?? '')} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  );

  return (
    <>
      <PageTitle right={<Link href="/admin/zones" className="btn-ghost">All cities</Link>}>{zone.name}</PageTitle>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <MapView
            center={center}
            zoom={12}
            height={380}
            polygons={redraw ? [] : [{ id: zone.id, name: zone.name, points: zone.polygon, highlight: true }]}
            draw={redraw ?? undefined}
            onDraw={redraw ? setRedraw : undefined}
          />
          {redraw ? (
            <p className="text-xs text-stone-500">Click the new corners. {redraw.length} points. Save the zone to apply. <button className="underline" onClick={() => setRedraw(null)}>Cancel</button></p>
          ) : (
            <button className="btn-ghost" onClick={() => setRedraw([])}>Redraw boundary</button>
          )}
        </div>
        <div className="card space-y-3">
          <h2 className="font-semibold">Zone details and delivery fees</h2>
          <div className="grid grid-cols-2 gap-3">
            {input('name', 'Zone name')}{input('city', 'City')}
            {input('baseFee', 'Base fee (Rs)')}{input('baseKm', 'Base covers km')}
            {input('perKm', 'Per extra km (Rs)')}{input('maxKm', 'Max distance km')}
            {input('riderShare', 'Rider share of delivery fee %')}{input('codLimit', 'Cash on delivery limit (Rs, 0 = none)')}
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> City is live</label>
          <div className="flex items-center gap-3"><button className="btn-primary" disabled={save.busy} onClick={saveZone}>Save zone</button><Saved text={save.done} /></div>
          <ErrorNote error={save.error} />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-3 font-semibold">Services in this city</h2>
          {mods.data?.map((mod) => (
            <label key={mod.id} className="flex items-center justify-between border-b border-stone-100 py-2 text-sm">
              <span>{mod.name} {!mod.active && <span className="text-xs text-stone-500">(service turned off platform-wide)</span>}</span>
              <input type="checkbox" checked={mod.enabledInZone} disabled={m.busy} onChange={(e) => m.run(async () => {
                await api(`/admin/zones/${id}/modules`, { body: { module: mod.slug, active: e.target.checked } });
                mods.reload();
              })} />
            </label>
          ))}
          <ErrorNote error={m.error} />
        </div>

        <div className="card">
          <h2 className="mb-3 font-semibold">Parcel prices</h2>
          <table className="tbl">
            <thead><tr><th>Type</th><th>Base</th><th>Per km</th><th>Max kg</th><th>On</th></tr></thead>
            <tbody>
              {cats.data?.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td><td>{money(c.baseFee)}</td><td>{money(c.perKmFee)}</td><td>{c.maxWeightKg}</td>
                  <td><input type="checkbox" checked={c.active} onChange={(e) => pc.run(async () => {
                    await api(`/admin/parcel-categories/${c.id}`, { method: 'PATCH', body: { active: e.target.checked } });
                    cats.reload();
                  })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 grid grid-cols-4 gap-2">
            <input className="input col-span-4" placeholder="New type, e.g. Large box" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} />
            <input className="input" title="Base Rs" value={newCat.base} onChange={(e) => setNewCat({ ...newCat, base: e.target.value })} />
            <input className="input" title="Per km Rs" value={newCat.perKm} onChange={(e) => setNewCat({ ...newCat, perKm: e.target.value })} />
            <input className="input" title="Max kg" value={newCat.maxKg} onChange={(e) => setNewCat({ ...newCat, maxKg: e.target.value })} />
            <button className="btn-ghost" disabled={!newCat.name || pc.busy} onClick={() => pc.run(async () => {
              await api('/admin/parcel-categories', { body: { zoneId: Number(id), name: newCat.name, baseFee: toPaisa(newCat.base), perKmFee: toPaisa(newCat.perKm), maxWeightKg: Number(newCat.maxKg) } });
              setNewCat({ ...newCat, name: '' });
              cats.reload();
            })}>Add</button>
          </div>
          <p className="mt-1 text-xs text-stone-500">Base Rs · per km Rs · max kg</p>
          <ErrorNote error={pc.error} />
        </div>
      </div>
    </>
  );
}
