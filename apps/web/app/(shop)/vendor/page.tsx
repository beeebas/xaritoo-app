'use client';

import OrderChat from '@/components/OrderChat';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Empty, ErrorNote, Field, PageTitle, Saved, Spinner, Status, useAction, LoginRequired } from '@/components/ui';
import { api, apiBase, getTokens, setTokens, uploadImage, VENDOR_STORE_KEY } from '@/lib/api';
import { useApi, useMe } from '@/lib/hooks';
import { ago, dateTime, money, paymentLine, toPaisa, toRupees } from '@/lib/format';
import { chime } from '@/lib/chime';
import { useHome } from '@/lib/content';
import type { Item } from '@/lib/types';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Store = { id: number; moduleId: number; name: string; status: string; isOpen: boolean; minOrder: number; prepMinutes: number; packagingFee: number; logoUrl: string | null; coverUrl: string | null; balance: number; selfDelivery: boolean };
type Order = { id: number; code: string; status: string; total: number; subtotal: number; paymentMethod: string; paymentStatus: string; note: string | null; createdAt: string; riderId: number | null; scheduledFor?: string | null; prescriptionUrl?: string | null; dropLine?: string; store?: { id: number; name: string; city: string; selfDelivery: boolean } | null; items: { id: number; name: string; variation: string | null; quantity: number; addons: { name: string }[] }[] };
type Cat = { id: number; name: string };
type MyStore = { id: number; name: string; city: string; status: string; isOpen: boolean; selfDelivery: boolean };

function Apply({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ module: 'food', name: '', address: '', phone: '', panVat: '' });
  const [pt, setPt] = useState<{ lat: number; lng: number } | null>(null);
  const a = useAction();
  return (
    <div className="card grid gap-4 lg:grid-cols-2">
      <h1 className="text-xl font-bold lg:col-span-2">Open your store on Xaritoo</h1>
      <div className="space-y-3">
        <Field label="Type">
          <select className="input" value={f.module} onChange={(e) => setF({ ...f, module: e.target.value })}>
            <option value="food">Restaurant</option><option value="grocery">Grocery</option><option value="ecommerce">Shop</option>
            <option value="pharmacy">Pharmacy</option><option value="services">Home services</option><option value="wholesale">Wholesale</option>
          </select>
        </Field>
        <Field label="Store name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Address"><input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="Store phone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="PAN or VAT number"><input className="input" value={f.panVat} onChange={(e) => setF({ ...f, panVat: e.target.value })} /></Field>
        <button className="btn-primary" disabled={a.busy || !pt || !f.name} onClick={() => a.run(async () => { await api('/vendor/apply', { body: { ...f, ...pt } }); onDone(); })}>Send for approval</button>
        <ErrorNote error={a.error} />
      </div>
      <div><MapView center={pt ?? { lat: 27.7172, lng: 85.324 }} zoom={12} pick={pt} onPick={setPt} height={340} /><p className="mt-1 text-xs text-stone-500">Click your store location.</p></div>
    </div>
  );
}

type Summary = {
  today: { orders: number; delivered: number; cancelled: number; sales: number };
  week: { orders: number; sales: number };
  days: { date: string; orders: number; sales: number }[];
  topItems: { name: string; qty: number }[];
  balance: number;
};

function SummaryBar({ reloadKey, scope }: { reloadKey: number; scope: string }) {
  const sum = useApi<Summary>(`/vendor/summary?store=${scope}`, [reloadKey]);
  const d = sum.data;
  const max = Math.max(1, ...(d?.days.map((x) => x.sales) ?? [0]));
  return (
    <div className="mb-5 grid gap-3 lg:grid-cols-[repeat(4,1fr)_1.4fr]">
      {[
        ['Orders today', d ? String(d.today.orders) : '…', d ? `${d.today.delivered} delivered${d.today.cancelled ? `, ${d.today.cancelled} cancelled` : ''}` : ''],
        ['Sales today', d ? money(d.today.sales) : '…', 'Delivered orders, before commission'],
        ['Last 7 days', d ? money(d.week.sales) : '…', d ? `${d.week.orders} orders` : ''],
        ['Balance', d ? money(d.balance) : '…', 'Paid out by Xaritoo'],
      ].map(([k, v, h]) => (
        <div key={k} className="rounded-2xl border border-line bg-white p-4">
          <div className="text-xs font-semibold text-slate">{k}</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">{v}</div>
          <div className="mt-0.5 text-xs text-slate">{h}</div>
        </div>
      ))}
      <div className="rounded-2xl border border-line bg-white p-4">
        <div className="flex items-baseline justify-between text-xs font-semibold text-slate"><span>Sales by day</span>{d?.topItems[0] && <span>Best seller: {d.topItems[0].name}</span>}</div>
        <div className="mt-2 flex h-16 items-end gap-1.5" role="img" aria-label={d ? `Sales for the last 7 days: ${d.days.map((x) => money(x.sales)).join(', ')}` : 'Loading'}>
          {(d?.days ?? Array.from({ length: 7 }, () => ({ date: '', orders: 0, sales: 0 }))).map((x, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1" title={x.date ? `${x.date}: ${money(x.sales)}, ${x.orders} orders` : undefined}>
              <div className={`w-full rounded-t ${i === 6 ? 'bg-brand' : 'bg-brand/35'}`} style={{ height: `${Math.max(3, (x.sales / max) * 52)}px` }} />
              <span className="text-[10px] text-slate">{x.date ? new Date(x.date).toLocaleDateString('en-GB', { weekday: 'narrow' }) : ''}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const LANES: { title: string; statuses: string[]; empty: string }[] = [
  { title: 'New', statuses: ['placed'], empty: 'New orders appear here with a sound.' },
  { title: 'Preparing', statuses: ['accepted', 'preparing'], empty: 'Nothing cooking.' },
  { title: 'Ready and on the way', statuses: ['ready', 'picked_up'], empty: 'Nothing waiting for a rider.' },
];

function OrderCard({ o, store, showStore = false, act, busy, now }: { o: Order; store: Store; showStore?: boolean; act: (o: Order, action: string, body?: Record<string, unknown>) => void; busy: boolean; now: number }) {
  const selfDelivery = o.store?.selfDelivery ?? store.selfDelivery;
  const [ask, setAsk] = useState<'reject' | 'deliver' | null>(null);
  const [text, setText] = useState('');
  const [chat, setChat] = useState(false);
  const age = (now - new Date(o.createdAt).getTime()) / 60000;
  const late = o.status === 'placed' && age >= 3;
  return (
    <div className={`space-y-2 rounded-xl border bg-white p-4 ${late ? 'border-crimson shadow-[0_0_0_2px_rgba(200,16,46,.15)]' : 'border-line'}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-mono text-[15px] font-bold">{o.code}</div>
          {showStore && o.store && <div className="text-xs font-semibold text-brand-text">{o.store.name}, {o.store.city}</div>}
          <div className="text-xs text-slate">{paymentLine(o.paymentMethod, o.paymentStatus)}</div>
        </div>
        <div className="text-right">
          <Status value={o.status} />
          <div className={`mt-1 text-xs tabular-nums ${late ? 'font-semibold text-crimson' : 'text-slate'}`}>{ago(o.createdAt, now)}{late ? ', waiting' : ''}</div>
        </div>
      </div>
      <ul className="space-y-0.5 text-sm">
        {o.items.map((i) => (
          <li key={i.id}><b className="tabular-nums">{i.quantity} ×</b> {i.name}{i.variation ? ` (${i.variation})` : ''}{i.addons.length ? <span className="text-slate"> + {i.addons.map((x) => x.name).join(', ')}</span> : null}</li>
        ))}
      </ul>
      {o.scheduledFor && (
        <p className="rounded-lg bg-sky-50 px-2.5 py-1.5 text-sm font-semibold text-sky-900">
          Visit: {new Date(o.scheduledFor).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kathmandu' })}
          {o.dropLine ? <span className="block font-normal">{o.dropLine}</span> : null}
        </p>
      )}
      {o.prescriptionUrl && (
        <a href={o.prescriptionUrl} target="_blank" rel="noopener" className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-sm font-semibold text-sky-900">
          <img src={o.prescriptionUrl} alt="" className="h-10 w-10 rounded object-cover" />Check the prescription before accepting
        </a>
      )}
      {o.note && <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-sm">Customer note: {o.note}</p>}
      <div className="flex items-center justify-between border-t border-line pt-2 text-sm"><span className="text-slate">Items</span><b className="tabular-nums">{money(o.subtotal)}</b></div>
      {ask ? (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); act(o, ask, ask === 'reject' ? { reason: text.trim() || 'Not available right now' } : { otp: text.trim() }); setAsk(null); setText(''); }}>
          <input autoFocus className="input" value={text} onChange={(e) => setText(e.target.value)}
            placeholder={ask === 'reject' ? 'Reason the customer will see, for example: Out of momo' : 'Delivery code from the customer'}
            inputMode={ask === 'deliver' ? 'numeric' : undefined} maxLength={ask === 'deliver' ? 4 : 200} />
          <div className="flex gap-2">
            <button className={ask === 'reject' ? 'btn-ghost text-crimson' : 'btn-primary'} disabled={busy || (ask === 'deliver' && text.trim().length !== 4)}>{ask === 'reject' ? 'Reject order' : 'Mark delivered'}</button>
            <button type="button" className="btn-ghost" onClick={() => { setAsk(null); setText(''); }}>Back</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {o.status === 'placed' && <><button className="btn-primary flex-1" disabled={busy} onClick={() => act(o, 'accept')}>Accept</button><button className="btn-ghost" disabled={busy} onClick={() => setAsk('reject')}>Reject</button></>}
          {o.status === 'accepted' && <button className="btn-ghost" disabled={busy} onClick={() => act(o, 'preparing')}>Start preparing</button>}
          {['accepted', 'preparing'].includes(o.status) && <button className="btn-primary flex-1" disabled={busy} onClick={() => act(o, 'ready')}>Ready for pickup</button>}
          {selfDelivery && ['accepted', 'preparing', 'ready'].includes(o.status) && <button className="btn-ghost" disabled={busy} onClick={() => setAsk('deliver')}>Delivered</button>}
          {!selfDelivery && ['accepted', 'preparing', 'ready'].includes(o.status) && <span className="text-xs text-slate">{o.riderId ? 'Rider assigned' : 'Finding a rider'}</span>}
          {o.status === 'picked_up' && <span className="text-xs text-slate">Rider is on the way to the customer</span>}
          <button className="btn-ghost ml-auto" aria-expanded={chat} onClick={() => setChat((c) => !c)}>{chat ? 'Hide chat' : 'Chat with customer'}</button>
        </div>
      )}
      {chat && <OrderChat orderId={o.id} title="Chat with the customer" hint={o.scheduledFor ? 'Agree the work and the price before you start.' : undefined} />}
    </div>
  );
}

function Orders({ store, mine }: { store: Store; mine: MyStore[] }) {
  const many = mine.length > 1;
  const [allStores, setAllStores] = useState(true);
  const scope = many && allStores ? 'all' : String(store.id);
  const watch = many && allStores ? mine.map((m) => m.id) : [store.id];
  const orders = useApi<Order[]>(`/vendor/orders?status=placed,accepted,preparing,ready,picked_up&store=${scope}`);
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const a = useAction();
  const known = useRef<Set<number> | null>(null);

  useEffect(() => {
    const t = getTokens();
    if (!t) return;
    const s = io(apiBase(), { auth: { token: t.accessToken }, transports: ['websocket', 'polling'] });
    s.on('connect', () => { for (const id of watch) s.emit('store.watch', id); });
    s.on('order.updated', () => { orders.reload(); setTick((x) => x + 1); });
    const poll = setInterval(orders.reload, 20_000);
    const clock = setInterval(() => setNow(Date.now()), 30_000);
    return () => { s.disconnect(); clearInterval(poll); clearInterval(clock); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  // Sound and tab title for orders that are new since the last look.
  useEffect(() => {
    if (!orders.data) return;
    const placed = orders.data.filter((o) => o.status === 'placed');
    const fresh = placed.filter((o) => known.current && !known.current.has(o.id));
    if (fresh.length) chime();
    known.current = new Set(orders.data.map((o) => o.id));
    const base = `${store.name} | Xaritoo`;
    document.title = placed.length ? `(${placed.length}) New order${placed.length > 1 ? 's' : ''} | ${base}` : base;
  }, [orders.data, store.name]);

  const act = (o: Order, action: string, body: Record<string, unknown> = {}) => a.run(async () => {
    await api(`/vendor/orders/${o.id}/${action}`, { body });
    await orders.reload();
    setTick((x) => x + 1);
  });

  return (
    <>
      {many && (
        <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Which orders to show">
          <span className="text-sm text-slate">Show orders from</span>
          <button className={`rounded-full px-4 py-1.5 text-sm font-semibold ${allStores ? 'bg-ink text-white' : 'bg-white'}`} aria-pressed={allStores} onClick={() => setAllStores(true)}>All {mine.length} stores</button>
          <button className={`rounded-full px-4 py-1.5 text-sm font-semibold ${!allStores ? 'bg-ink text-white' : 'bg-white'}`} aria-pressed={!allStores} onClick={() => setAllStores(false)}>{store.name}, {mine.find((m) => m.id === store.id)?.city}</button>
        </div>
      )}
      <SummaryBar reloadKey={tick} scope={scope} />
      <ErrorNote error={a.error} />
      {!orders.data ? <Spinner /> : (
        <div className="grid gap-4 lg:grid-cols-3">
          {LANES.map((lane) => {
            const list = orders.data!.filter((o) => lane.statuses.includes(o.status)).sort((x, y) => x.id - y.id);
            return (
              <section key={lane.title} aria-labelledby={`lane-${lane.title}`} className="rounded-2xl bg-white/60 p-2">
                <h2 id={`lane-${lane.title}`} className="flex items-center justify-between px-2 pb-2 pt-1 text-sm font-bold">
                  {lane.title}<span className="rounded-full bg-white px-2 py-0.5 text-xs tabular-nums">{list.length}</span>
                </h2>
                <div className="space-y-3">
                  {list.length ? list.map((o) => <OrderCard key={o.id} o={o} store={store} showStore={many} act={act} busy={a.busy} now={now} />)
                    : <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-sm text-slate">{lane.empty}</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {!store.isOpen && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Your store is closed, so customers cannot order. Tap Closed at the top to open it.</p>}
    </>
  );
}

const blankItem = { name: '', description: '', price: '', discountPrice: '', categoryId: '', stock: '', isVeg: '', variations: '', addons: '', imageUrl: '', images: [] as string[], brand: '', unit: '', origin: '', highlights: '', specs: '', rx: false, minQty: '', durationMin: '' };
/** "Half:150, Full:250" <-> [{name, price}] with prices in paisa. */
const parseOpts = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const [n, p] = x.split(':'); return { name: n.trim(), price: toPaisa(p) }; });
const showOpts = (o: { name: string; price: number }[]) => o.map((x) => `${x.name}:${x.price / 100}`).join(', ');
/** One fact per line, "Label: value". */
const parseSpecs = (s: string) => s.split('\n').map((x) => x.split(':')).filter((x) => x.length > 1 && x[0].trim()).map(([l, ...v]) => ({ label: l.trim(), value: v.join(':').trim() })).filter((x) => x.value);
const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

function Menu({ moduleId }: { moduleId: number }) {
  const kind = useHome().data?.modules.find((m) => m.id === moduleId)?.slug;
  const items = useApi<Item[]>('/vendor/items');
  const cats = useApi<Cat[]>('/vendor/categories');
  const [f, setF] = useState(blankItem);
  const [editing, setEditing] = useState<number | null>(null);
  const [cat, setCat] = useState('');
  const a = useAction();

  const save = () => a.run(async () => {
    const body = {
      name: f.name, description: f.description || undefined, price: toPaisa(f.price),
      discountPrice: f.discountPrice ? toPaisa(f.discountPrice) : null, categoryId: f.categoryId ? Number(f.categoryId) : undefined,
      stock: f.stock === '' ? null : Number(f.stock), isVeg: f.isVeg === '' ? undefined : f.isVeg === 'veg',
      variations: parseOpts(f.variations), addons: parseOpts(f.addons), imageUrl: f.imageUrl || undefined, images: f.images, available: true,
      details: {
        brand: f.brand || undefined, unit: f.unit || undefined, origin: f.origin || undefined, highlights: lines(f.highlights).slice(0, 8), specs: parseSpecs(f.specs).slice(0, 12),
        rx: f.rx || undefined, minQty: Number(f.minQty) > 1 ? Number(f.minQty) : undefined, durationMin: Number(f.durationMin) >= 10 ? Number(f.durationMin) : undefined,
      },
    };
    if (editing) await api(`/vendor/items/${editing}`, { method: 'PATCH', body });
    else await api('/vendor/items', { body });
    setF(blankItem);
    setEditing(null);
    items.reload();
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead><tr><th>Item</th><th>Price</th><th>Stock</th><th>On</th><th /></tr></thead>
          <tbody>
            {items.data?.map((i) => (
              <tr key={i.id}>
                <td><b>{i.name}</b><div className="text-xs text-stone-500">{cats.data?.find((c) => c.id === i.categoryId)?.name}{i.variations.length ? ` · ${showOpts(i.variations)}` : ''}</div></td>
                <td>{money(i.discountPrice ?? i.price)}</td>
                <td>{i.stock ?? '∞'}</td>
                <td><input type="checkbox" checked={i.available} onChange={(e) => a.run(async () => { await api(`/vendor/items/${i.id}`, { method: 'PATCH', body: { available: e.target.checked } }); items.reload(); })} /></td>
                <td><button className="text-sm underline" onClick={() => { setEditing(i.id); setF({
                  name: i.name, description: i.description ?? '', price: toRupees(i.price), discountPrice: i.discountPrice != null ? toRupees(i.discountPrice) : '',
                  categoryId: i.categoryId ? String(i.categoryId) : '', stock: i.stock == null ? '' : String(i.stock),
                  isVeg: i.isVeg == null ? '' : i.isVeg ? 'veg' : 'nonveg', variations: showOpts(i.variations), addons: showOpts(i.addons), imageUrl: i.imageUrl ?? '', images: i.images ?? [],
                  brand: i.details?.brand ?? '', unit: i.details?.unit ?? '', origin: i.details?.origin ?? '',
                  highlights: (i.details?.highlights ?? []).join('\n'), specs: (i.details?.specs ?? []).map((x) => `${x.label}: ${x.value}`).join('\n'),
                  rx: !!i.details?.rx, minQty: i.details?.minQty ? String(i.details.minQty) : '', durationMin: i.details?.durationMin ? String(i.details.durationMin) : '',
                }); }}>Edit</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.data?.length && <p className="p-6 text-center text-sm text-stone-500">Add your first item.</p>}
      </div>
      <div className="space-y-4">
        <div className="card space-y-3">
          <b>{editing ? 'Edit item' : 'Add item'}</b>
          <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Price (Rs)"><input className="input" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
            <Field label="Offer price (Rs)"><input className="input" value={f.discountPrice} onChange={(e) => setF({ ...f, discountPrice: e.target.value })} /></Field>
            <Field label="Category">
              <select className="input" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
                <option value="">None</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Stock (blank = unlimited)"><input className="input" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} /></Field>
          </div>
          <Field label="Veg / non-veg">
            <select className="input" value={f.isVeg} onChange={(e) => setF({ ...f, isVeg: e.target.value })}><option value="">Not food</option><option value="veg">Veg</option><option value="nonveg">Non-veg</option></select>
          </Field>
          <Field label="Sizes or options" hint="Example: Half:150, Full:250 (replaces the price)"><input className="input" value={f.variations} onChange={(e) => setF({ ...f, variations: e.target.value })} /></Field>
          <Field label="Add-ons" hint="Example: Extra cheese:50, Achar:20"><input className="input" value={f.addons} onChange={(e) => setF({ ...f, addons: e.target.value })} /></Field>
          <Field label="Description" hint="Shown on the product page and in Google. Say what it is, what's in it and who it's for."><textarea className="input" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Brand"><input className="input" value={f.brand} onChange={(e) => setF({ ...f, brand: e.target.value })} /></Field>
            <Field label="Pack size"><input className="input" placeholder="500 g jar" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
          </div>
          <Field label="Made in or grown in"><input className="input" placeholder="Ilam, Koshi Province" value={f.origin} onChange={(e) => setF({ ...f, origin: e.target.value })} /></Field>
          {kind === 'pharmacy' && (
            <label className="flex items-start gap-2 rounded-lg bg-sky-50 p-3 text-sm"><input type="checkbox" className="mt-1" checked={f.rx} onChange={(e) => setF({ ...f, rx: e.target.checked })} />
              <span><b>Prescription only.</b> Customers must upload a prescription photo before they can order this.</span></label>
          )}
          {kind === 'wholesale' && <Field label="Minimum order quantity" hint="Customers cannot order fewer than this"><input className="input" inputMode="numeric" value={f.minQty} onChange={(e) => setF({ ...f, minQty: e.target.value.replace(/\D/g, '') })} /></Field>}
          {kind === 'services' && <Field label="How long the visit takes (minutes)"><input className="input" inputMode="numeric" placeholder="60" value={f.durationMin} onChange={(e) => setF({ ...f, durationMin: e.target.value.replace(/\D/g, '') })} /></Field>}
          <Field label="Highlights" hint="One per line, up to 8"><textarea className="input" rows={3} value={f.highlights} onChange={(e) => setF({ ...f, highlights: e.target.value })} /></Field>
          <Field label="Specifications" hint="One per line, like Warranty: 1 year"><textarea className="input" rows={3} value={f.specs} onChange={(e) => setF({ ...f, specs: e.target.value })} /></Field>
          <Field label="Main photo">
            <div className="flex items-center gap-3">
              {f.imageUrl && <img src={f.imageUrl} alt="" className="h-16 w-16 rounded-lg object-cover" />}
              <input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if (file) await a.run(async () => setF({ ...f, imageUrl: await uploadImage(file) })); }} />
            </div>
          </Field>
          <Field label="More photos" hint="Up to 7. Customers swipe through them on the product page.">
            <div className="space-y-2">
              {f.images.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {f.images.map((src, k) => (
                    <li key={src + k} className="relative">
                      <img src={src} alt="" className="h-16 w-16 rounded-lg object-cover" />
                      <button type="button" aria-label={`Remove photo ${k + 2}`} className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs text-white" onClick={() => setF({ ...f, images: f.images.filter((_, j) => j !== k) })}>×</button>
                    </li>
                  ))}
                </ul>
              )}
              {f.images.length < 7 && (
                <input type="file" accept="image/*" multiple onChange={async (e) => {
                  const files = [...(e.target.files ?? [])].slice(0, 7 - f.images.length);
                  if (files.length) await a.run(async () => { const urls: string[] = []; for (const file of files) urls.push(await uploadImage(file)); setF((cur) => ({ ...cur, images: [...cur.images, ...urls].slice(0, 7) })); });
                  e.target.value = '';
                }} />
              )}
            </div>
          </Field>
          <div className="flex gap-2">
            <button className="btn-primary" disabled={a.busy || !f.name || !f.price} onClick={save}>{editing ? 'Save' : 'Add item'}</button>
            {editing && <button className="btn-ghost" onClick={() => { setEditing(null); setF(blankItem); }}>Cancel</button>}
          </div>
          <ErrorNote error={a.error} />
        </div>
        <div className="card space-y-2">
          <b>Categories</b>
          <div className="flex flex-wrap gap-1 text-sm">{cats.data?.map((c) => <span key={c.id} className="badge bg-stone-100">{c.name}</span>)}</div>
          <div className="flex gap-2"><input className="input" placeholder="New category" value={cat} onChange={(e) => setCat(e.target.value)} />
            <button className="btn-ghost" disabled={!cat} onClick={() => a.run(async () => { await api('/vendor/categories', { body: { name: cat } }); setCat(''); cats.reload(); })}>Add</button></div>
        </div>
      </div>
    </div>
  );
}

function StoreSettings({ store, reload }: { store: Store; reload: () => void }) {
  const [f, setF] = useState({ name: store.name, minOrder: toRupees(store.minOrder), prepMinutes: String(store.prepMinutes), packagingFee: toRupees(store.packagingFee), logoUrl: store.logoUrl ?? '', coverUrl: store.coverUrl ?? '' });
  const a = useAction();
  const img = (k: 'logoUrl' | 'coverUrl') => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await a.run(async () => setF({ ...f, [k]: await uploadImage(file) }));
  };
  return (
    <div className="card max-w-xl space-y-3">
      <Field label="Store name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Min order (Rs)"><input className="input" value={f.minOrder} onChange={(e) => setF({ ...f, minOrder: e.target.value })} /></Field>
        <Field label="Prep minutes"><input className="input" value={f.prepMinutes} onChange={(e) => setF({ ...f, prepMinutes: e.target.value })} /></Field>
        <Field label="Packaging fee (Rs)"><input className="input" value={f.packagingFee} onChange={(e) => setF({ ...f, packagingFee: e.target.value })} /></Field>
      </div>
      <Field label="Logo"><input type="file" accept="image/*" onChange={img('logoUrl')} /></Field>
      <Field label="Cover photo"><input type="file" accept="image/*" onChange={img('coverUrl')} /></Field>
      <button className="btn-primary" disabled={a.busy} onClick={() => a.run(async () => {
        await api('/vendor/store', { method: 'PATCH', body: { name: f.name, minOrder: toPaisa(f.minOrder), prepMinutes: Number(f.prepMinutes), packagingFee: toPaisa(f.packagingFee), logoUrl: f.logoUrl || undefined, coverUrl: f.coverUrl || undefined } });
        reload();
      }, 'Saved')}>Save</button> <Saved text={a.done} />
      <ErrorNote error={a.error} />
    </div>
  );
}

export default function VendorPage() {
  const { me, loading, reload: reloadMe } = useMe();
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => { try { setPicked(localStorage.getItem(VENDOR_STORE_KEY)); } catch { /* ignore */ } }, []);
  const store = useApi<Store>(me ? '/vendor/store' : null, [me?.id, picked]);
  const mine = useApi<MyStore[]>(me ? '/vendor/stores' : null, [me?.id]);
  const pick = (id: string) => { try { localStorage.setItem(VENDOR_STORE_KEY, id); } catch { /* ignore */ } setPicked(id); };
  const [tab, setTab] = useState<'orders' | 'menu' | 'store'>('orders');
  const a = useAction();

  if (loading) return <Spinner />;
  if (!me) return <LoginRequired title="Sell on Xaritoo" text="Log in or create an account, then tell us about your store. No setup fee; we approve new stores within a day." next="/vendor" />;
  // A store picked under another login is not this account's: forget it and load the first store.
  if (store.error && picked) { try { localStorage.removeItem(VENDOR_STORE_KEY); } catch { /* ignore */ } setTimeout(() => setPicked(null)); return <Spinner />; }
  if (store.error) return <Apply onDone={store.reload} />;
  if (!store.data) return <Spinner />;
  const s = store.data;

  if (s.status !== 'approved') {
    return <Empty>Your store <b>{s.name}</b> is {s.status === 'pending' ? 'waiting for approval. We will call you soon.' : s.status}.</Empty>;
  }
  if (me.role !== 'vendor' && me.role !== 'admin') {
    // Approved after this login: get a fresh token that carries the vendor role.
    return <div className="card space-y-2"><p>Your store is approved.</p><button className="btn-primary" onClick={() => { setTokens(null); location.href = '/login?next=/vendor'; }}>Log in again to open it</button></div>;
  }

  return (
    <>
      <PageTitle right={
        <div className="flex items-center gap-3">
          <button className={s.isOpen ? 'btn-primary' : 'btn-ghost'} disabled={a.busy} onClick={() => a.run(async () => { await api('/vendor/store', { method: 'PATCH', body: { isOpen: !s.isOpen } }); store.reload(); reloadMe(); })}>
            <span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-full ${s.isOpen ? 'bg-emerald-600' : 'bg-stone-400'}`} aria-hidden />{s.isOpen ? 'Open' : 'Closed'}
          </button>
        </div>
      }>{s.name}</PageTitle>
      {(mine.data?.length ?? 0) > 1 && (
        <label className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">Store</span>
          <select className="input w-auto min-w-[260px] py-2" value={String(s.id)} onChange={(e) => pick(e.target.value)}>
            {mine.data!.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.city}{m.isOpen ? '' : ' (closed)'}</option>)}
          </select>
          <span className="text-slate">Menu, settings and Open/Closed apply to this store.</span>
        </label>
      )}
      <div className="mb-4 flex gap-2">
        {(['orders', 'menu', 'store'] as const).map((t) => <button key={t} className={tab === t ? 'btn-primary' : 'btn-ghost'} onClick={() => setTab(t)}>{t === 'orders' ? 'Live orders' : t === 'menu' ? 'Menu' : 'Store settings'}</button>)}
      </div>
      {tab === 'orders' && <Orders key={s.id} store={s} mine={mine.data ?? []} />}
      {tab === 'menu' && <Menu key={s.id} moduleId={s.moduleId} />}
      {tab === 'store' && <StoreSettings key={s.id} store={s} reload={store.reload} />}
    </>
  );
}
