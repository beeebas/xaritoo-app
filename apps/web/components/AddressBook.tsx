'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Address, NEPAL, addressLine, served, useAddresses } from '@/lib/address';
import { IconClose, IconPin } from './icons';

const EMPTY = { label: 'Home' as Address['label'], name: '', phone: '', province: 'Bagmati', district: 'Kathmandu', city: 'Kathmandu', area: '', house: '', landmark: '' };

function AddressForm({ initial, onSave, onCancel }: { initial?: Partial<Address>; onSave: (a: Address) => void; onCancel?: () => void }) {
  const [f, setF] = useState({ ...EMPTY, ...initial });
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const prov = NEPAL.find((p) => p.province === f.province)!;
  const dist = prov.districts.find((d) => d.name === f.district);

  const pickProvince = (p: string) => {
    const first = NEPAL.find((x) => x.province === p)!.districts.find((d) => d.cities.length);
    setF((x) => ({ ...x, province: p, district: first?.name ?? '', city: first?.cities[0] ?? '' }));
  };
  const pickDistrict = (d: string) => setF((x) => ({ ...x, district: d, city: prov.districts.find((y) => y.name === d)?.cities[0] ?? '' }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ id: (initial?.id as string) ?? String(Date.now()), country: 'Nepal', ...f });
  };

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <label className="block"><span className="label">Full name</span><input required className="input" value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" /></label>
      <label className="block"><span className="label">Mobile number</span><input required className="input" inputMode="tel" pattern="[0-9+ ]{10,15}" placeholder="98XXXXXXXX" value={f.phone} onChange={(e) => set('phone', e.target.value)} autoComplete="tel" /></label>
      <label className="block"><span className="label">Country</span><select className="input" disabled><option>Nepal</option></select></label>
      <label className="block"><span className="label">Province</span>
        <select className="input" value={f.province} onChange={(e) => pickProvince(e.target.value)}>
          {NEPAL.map((p) => <option key={p.province} value={p.province} disabled={!served(p.province)}>{p.province}{served(p.province) ? '' : ' (coming soon)'}</option>)}
        </select>
      </label>
      <label className="block"><span className="label">District</span>
        <select className="input" value={f.district} onChange={(e) => pickDistrict(e.target.value)}>
          {prov.districts.map((d) => <option key={d.name} value={d.name} disabled={!d.cities.length}>{d.name}{d.cities.length ? '' : ' (coming soon)'}</option>)}
        </select>
      </label>
      <label className="block"><span className="label">City</span>
        <select className="input" value={f.city} onChange={(e) => set('city', e.target.value)}>
          {(dist?.cities ?? []).map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="block"><span className="label">Area or tole</span><input required className="input" placeholder="Baneshwor, Lakeside, Traffic Chowk" value={f.area} onChange={(e) => set('area', e.target.value)} /></label>
      <label className="block"><span className="label">House, building, street</span><input required className="input" placeholder="House 12, Shanti Marg" value={f.house} onChange={(e) => set('house', e.target.value)} autoComplete="address-line1" /></label>
      <label className="block sm:col-span-2"><span className="label">Landmark (optional)</span><input className="input" placeholder="Opposite Civil Mall" value={f.landmark} onChange={(e) => set('landmark', e.target.value)} /></label>
      <div className="sm:col-span-2">
        <span className="label">Save as</span>
        <div className="flex gap-2">
          {(['Home', 'Office', 'Other'] as const).map((l) => (
            <button type="button" key={l} onClick={() => set('label', l)} aria-pressed={f.label === l}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${f.label === l ? 'border-brand bg-brand-soft text-brand-text' : 'border-line bg-white text-slate'}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primary flex-1 py-3" type="submit">Save address</button>
        {onCancel && <button className="btn-secondary py-3" type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

/** Delivery address block for checkout: the chosen address, a list to switch between, and a form to add one. */
export default function AddressBook({ onChange }: { onChange: (a: Address | null) => void }) {
  const { list, current, select, remove } = useAddresses();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => { onChange(current); }, [current, onChange]);

  if (!current) {
    return (
      <section className="rounded-xl bg-white p-5">
        <h2 className="text-lg font-bold">Delivery address</h2>
        <p className="mb-4 mt-1 text-sm text-slate">Add where we should bring your order.</p>
        <AddressForm onSave={select} />
      </section>
    );
  }

  return (
    <section className="rounded-xl bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Delivery address</h2>
        <button className="text-sm font-semibold text-brand-text" onClick={() => setOpen(true)}>Change</button>
      </div>
      <div className="mt-3 flex gap-3">
        <IconPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-text" />
        <div className="text-[15px]">
          <div className="font-semibold">{current.name} <span className="font-normal text-slate">{current.phone}</span></div>
          <div className="text-slate">
            <span className="mr-1.5 rounded bg-brand-soft px-1.5 py-0.5 text-xs font-semibold text-brand-text">{current.label}</span>
            {addressLine(current)}, {/province$/i.test(current.province) ? current.province : `${current.province} Province`}
          </div>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center" role="dialog" aria-modal="true" aria-label="Choose delivery address" onClick={() => setOpen(false)}>
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 sm:max-w-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">{adding ? 'New address' : 'My addresses'}</h2>
              <button aria-label="Close" className="rounded-full p-1.5 hover:bg-bg" onClick={() => { setOpen(false); setAdding(false); }}><IconClose className="h-5 w-5" /></button>
            </div>
            {adding ? (
              <AddressForm onSave={(a) => { select(a); setAdding(false); setOpen(false); }} onCancel={() => setAdding(false)} />
            ) : (
              <>
                <ul className="space-y-2">
                  {list.map((a) => (
                    <li key={a.id} className={`flex gap-3 rounded-xl border p-3 ${a.id === current.id ? 'border-brand bg-brand-soft/50' : 'border-line'}`}>
                      <button className="flex-1 text-left text-sm" onClick={() => { select(a); setOpen(false); }}>
                        <div className="font-semibold">{a.label} · {a.name}</div>
                        <div className="text-slate">{addressLine(a)}</div>
                      </button>
                      {a.id !== current.id && <button className="text-xs text-slate hover:text-error" onClick={() => remove(a.id)}>Remove</button>}
                    </li>
                  ))}
                </ul>
                <button className="btn-secondary mt-4 w-full py-3" onClick={() => setAdding(true)}>Add a new address</button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
