'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { ErrorNote, Field, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { money, toPaisa } from '@/lib/format';
import type { Zone } from '@/lib/types';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Country = { id: number; code: string; name: string; currency: string; phonePrefix: string; vatRateBp: number; timezone: string };

export default function ZonesPage() {
  const zones = useApi<Zone[]>('/admin/zones');
  const countries = useApi<Country[]>('/admin/countries');
  const [drawing, setDrawing] = useState<[number, number][]>([]);
  const [form, setForm] = useState({ name: '', city: '', countryId: 0, baseFee: '60', baseKm: '3', perKm: '15', maxKm: '10', riderShare: '80', codLimit: '10000' });
  const [newCountry, setNewCountry] = useState({ code: '', name: '', currency: '', phonePrefix: '', vat: '0', timezone: '' });
  const a = useAction(), c = useAction();

  if (!zones.data || !countries.data) return zones.error ? <ErrorNote error={zones.error} /> : <Spinner />;
  const center = drawing[0] ? { lat: drawing[0][1], lng: drawing[0][0] } : zones.data[0]
    ? { lat: zones.data[0].polygon[0][1], lng: zones.data[0].polygon[0][0] } : { lat: 27.7172, lng: 85.324 };

  const create = () =>
    a.run(async () => {
      if (drawing.length < 3) throw new Error('Click at least 3 points on the map to draw the city boundary');
      await api('/admin/zones', {
        body: {
          countryId: form.countryId || countries.data![0].id, name: form.name, city: form.city || form.name, polygon: drawing,
          deliveryBaseFee: toPaisa(form.baseFee), deliveryBaseKm: Number(form.baseKm), deliveryPerKmFee: toPaisa(form.perKm),
          maxDeliveryKm: Number(form.maxKm), riderShareBp: Math.round(Number(form.riderShare) * 100), codLimit: toPaisa(form.codLimit),
        },
      });
      setDrawing([]);
      setForm({ ...form, name: '', city: '' });
      zones.reload();
    }, 'City added. Open it to switch services on.');

  return (
    <>
      <PageTitle>Cities and zones</PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          <MapView
            center={center}
            zoom={drawing.length ? 13 : 7}
            height={460}
            polygons={zones.data.map((z) => ({ id: z.id, name: z.name, points: z.polygon }))}
            draw={drawing}
            onDraw={setDrawing}
          />
          <p className="text-xs text-stone-500">To add a city, click its corners on the map, then fill the form. {drawing.length} points drawn.
            {drawing.length > 0 && <button className="ml-2 underline" onClick={() => setDrawing([])}>Clear</button>}
          </p>
          <div className="card overflow-x-auto p-0">
            <table className="tbl">
              <thead><tr><th>City</th><th>Delivery fee</th><th>Max km</th><th>Rider share</th><th>COD limit</th><th>Status</th></tr></thead>
              <tbody>
                {zones.data.map((z) => (
                  <tr key={z.id}>
                    <td><Link className="font-medium underline" href={`/admin/zones/${z.id}`}>{z.name}</Link></td>
                    <td>{money(z.deliveryBaseFee)} first {z.deliveryBaseKm} km, then {money(z.deliveryPerKmFee)}/km</td>
                    <td>{z.maxDeliveryKm}</td>
                    <td>{z.riderShareBp / 100}%</td>
                    <td>{z.codLimit ? money(z.codLimit) : 'No limit'}</td>
                    <td>{z.active ? 'Live' : 'Off'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card space-y-3">
            <h2 className="font-semibold">Add a city</h2>
            <Field label="Zone name"><input className="input" placeholder="Pokhara" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Country">
              <select className="input" value={form.countryId} onChange={(e) => setForm({ ...form, countryId: Number(e.target.value) })}>
                {countries.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Base fee (Rs)"><input className="input" value={form.baseFee} onChange={(e) => setForm({ ...form, baseFee: e.target.value })} /></Field>
              <Field label="Base covers km"><input className="input" value={form.baseKm} onChange={(e) => setForm({ ...form, baseKm: e.target.value })} /></Field>
              <Field label="Per extra km (Rs)"><input className="input" value={form.perKm} onChange={(e) => setForm({ ...form, perKm: e.target.value })} /></Field>
              <Field label="Max distance km"><input className="input" value={form.maxKm} onChange={(e) => setForm({ ...form, maxKm: e.target.value })} /></Field>
              <Field label="Rider share %"><input className="input" value={form.riderShare} onChange={(e) => setForm({ ...form, riderShare: e.target.value })} /></Field>
              <Field label="Cash limit (Rs, 0 = none)"><input className="input" value={form.codLimit} onChange={(e) => setForm({ ...form, codLimit: e.target.value })} /></Field>
            </div>
            <button className="btn-primary w-full" disabled={a.busy || !form.name} onClick={create}>Add city</button>
            <ErrorNote error={a.error} />
            {a.done && <p className="text-sm text-emerald-700">{a.done}</p>}
          </div>

          <div className="card space-y-3">
            <h2 className="font-semibold">Countries</h2>
            <ul className="text-sm">{countries.data.map((c) => <li key={c.id}>{c.name} · {c.currency} · VAT {c.vatRateBp / 100}% · {c.phonePrefix}</li>)}</ul>
            <details>
              <summary className="cursor-pointer text-sm underline">Add a country</summary>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <input className="input" placeholder="Code (IN)" value={newCountry.code} onChange={(e) => setNewCountry({ ...newCountry, code: e.target.value })} />
                <input className="input" placeholder="Name" value={newCountry.name} onChange={(e) => setNewCountry({ ...newCountry, name: e.target.value })} />
                <input className="input" placeholder="Currency (INR)" value={newCountry.currency} onChange={(e) => setNewCountry({ ...newCountry, currency: e.target.value })} />
                <input className="input" placeholder="Phone prefix (+91)" value={newCountry.phonePrefix} onChange={(e) => setNewCountry({ ...newCountry, phonePrefix: e.target.value })} />
                <input className="input" placeholder="VAT/GST %" value={newCountry.vat} onChange={(e) => setNewCountry({ ...newCountry, vat: e.target.value })} />
                <input className="input" placeholder="Time zone (Asia/Kolkata)" value={newCountry.timezone} onChange={(e) => setNewCountry({ ...newCountry, timezone: e.target.value })} />
              </div>
              <button className="btn-ghost mt-2" disabled={c.busy} onClick={() => c.run(async () => {
                await api('/admin/countries', { body: { ...newCountry, vatRateBp: Math.round(Number(newCountry.vat) * 100), vat: undefined } });
                countries.reload();
              })}>Add country</button>
              <ErrorNote error={c.error} />
            </details>
          </div>
        </div>
      </div>
    </>
  );
}
