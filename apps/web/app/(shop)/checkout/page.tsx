'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import AddressBook from '@/components/AddressBook';
import { Address, addressLine } from '@/lib/address';
import { ErrorNote, Field, useAction, LoginRequired } from '@/components/ui';
import { uploadImage, api } from '@/lib/api';
import { Bag, removeBags, setQty, useBags } from '@/lib/cart';
import { CITIES, useMe } from '@/lib/hooks';
import { money, toPaisa } from '@/lib/format';
import { startPayment } from '@/lib/pay';

type Quote = { isBooking?: boolean; isStay?: boolean; needsPrescription?: string[]; subtotal: number; packagingFee: number; deliveryFee: number; discount: number; tip: number; total: number; distanceKm: number; vat: number };
const METHOD_LABEL: Record<string, string> = { cod: 'Cash on delivery', wallet: 'Wallet', esewa: 'eSewa', khalti: 'Khalti' };
const ONLINE = ['esewa', 'khalti'];

/** Visit slots every 30 minutes, 7:00 to 20:00 Nepal time. */
const SLOTS = Array.from({ length: 27 }, (_, i) => `${String(7 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const slotLabel = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${m}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
/** A Nepal date and time (UTC+5:45) as an ISO instant, whatever the phone's own time zone. */
const nepalTime = (day: string, time: string) => new Date(`${day}T${time}:00+05:45`).toISOString();
const slotOpen = (day: string, time: string) => new Date(nepalTime(day, time)).getTime() >= Date.now() + 60 * 60_000;
function nextDays(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.now() + 345 * 60_000 + i * 86_400_000);
    const value = d.toISOString().slice(0, 10);
    const label = new Date(`${value}T12:00:00+05:45`);
    return {
      value, day: label.getUTCDate(),
      week: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : label.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Asia/Kathmandu' }),
      month: label.toLocaleDateString('en-GB', { month: 'short', timeZone: 'Asia/Kathmandu' }),
    };
  }).filter((d) => SLOTS.some((t) => slotOpen(d.value, t)));
}

type Drop = { line: string; lat: number; lng: number };
/** What a store section reports up: its order body when ready, its quote and what is still missing. */
type BagState = { body: Record<string, unknown> | null; quote: Quote | null; error: string | null; missing: string | null };

/**
 * One store's part of the checkout: its items, note, visit time or prescription when needed,
 * and its own price quote. The page places one order per store.
 */
function BagSection({ bag, drop, coupon, tip, onState }: {
  bag: Bag; drop: Drop | null; coupon?: string; tip?: number; onState: (storeId: number, s: BagState) => void;
}) {
  const [note, setNote] = useState('');
  const [visitDay, setVisitDay] = useState('');
  const [visitTime, setVisitTime] = useState('');
  const [rxUrl, setRxUrl] = useState('');
  const rxUpload = useAction();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);

  const body = useMemo(() => (drop ? {
    storeId: bag.storeId,
    items: bag.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity, variation: l.variation, addons: l.addons })),
    drop, couponCode: coupon || undefined, tip: tip || undefined, note: note || undefined,
    scheduledFor: visitDay && visitTime ? nepalTime(visitDay, visitTime) : undefined,
    prescriptionUrl: rxUrl || undefined,
  } : null), [bag, drop, coupon, tip, note, visitDay, visitTime, rxUrl]);

  useEffect(() => {
    if (!body) { setQuote(null); return; }
    let live = true;
    setError(null);
    api<Quote>('/orders/quote', { body }).then((q) => live && setQuote(q)).catch((e: Error) => { if (live) { setQuote(null); setError(e.message); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(body)]);

  const missing = quote?.isBooking && !(visitDay && visitTime) ? `Choose a visit time for ${bag.storeName}`
    : quote?.needsPrescription?.length && !rxUrl ? `Upload the prescription for ${bag.storeName}` : null;
  useEffect(() => { onState(bag.storeId, { body, quote, error, missing }); }, [bag.storeId, body, quote, error, missing, onState]);

  return (
    <section className="space-y-3 rounded-xl bg-white p-5" aria-labelledby={`co-${bag.storeId}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={`co-${bag.storeId}`} className="text-lg font-bold">{bag.storeName}</h2>
        {quote && <span className="text-sm text-slate">{quote.isStay ? 'Hotel stay' : quote.isBooking ? 'Provider visits you' : `Delivery ${money(quote.deliveryFee)}`}</span>}
      </div>
      {bag.lines.map((l) => (
        <div key={l.key} className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 flex-1">{l.name}{l.addons?.length ? <span className="text-slate"> + {l.addons.join(', ')}</span> : null}</span>
          <div className="flex items-center gap-1">
            <button className="btn-ghost px-2 py-0" onClick={() => setQty(bag.storeId, l.key, l.quantity - 1)} aria-label={`One less ${l.name}`}>−</button>
            <span className="w-7 text-center tabular-nums">{l.quantity}</span>
            <button className="btn-ghost px-2 py-0" onClick={() => setQty(bag.storeId, l.key, l.quantity + 1)} aria-label={`One more ${l.name}`}>+</button>
          </div>
          <span className="w-20 text-right tabular-nums">{money(l.unitPrice * l.quantity)}</span>
        </div>
      ))}
      <Field label={quote?.isBooking ? 'Note for the provider (what needs doing)' : 'Note for the store'}><input className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></Field>

      {quote?.isBooking && (
        <div className="space-y-3 border-t border-line pt-3">
          <h3 className="font-bold">{quote.isStay ? 'When will you check in?' : 'When should they come?'}</h3>
          <p className="text-sm text-slate">{quote.isStay
            ? 'Pick your arrival day and time, up to 30 days ahead. Set the quantity to the number of nights. The hotel confirms the room and rate in the chat.'
            : 'Visits between 7 am and 8 pm, up to 30 days ahead. The provider confirms the time when they accept.'}</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Day">
            {nextDays(14).map((d) => (
              <button key={d.value} role="radio" aria-checked={visitDay === d.value} onClick={() => { setVisitDay(d.value); setVisitTime(''); }}
                className={`flex w-16 shrink-0 flex-col items-center rounded-xl border py-2 ${visitDay === d.value ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>
                <span className="text-xs">{d.week}</span><span className="text-lg font-bold leading-tight">{d.day}</span><span className="text-[11px] opacity-75">{d.month}</span>
              </button>
            ))}
          </div>
          {visitDay && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" role="radiogroup" aria-label="Time">
              {SLOTS.filter((t) => slotOpen(visitDay, t)).map((t) => (
                <button key={t} role="radio" aria-checked={visitTime === t} onClick={() => setVisitTime(t)}
                  className={`rounded-lg border py-2 text-sm font-semibold ${visitTime === t ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}>{slotLabel(t)}</button>
              ))}
            </div>
          )}
        </div>
      )}

      {!!quote?.needsPrescription?.length && (
        <div className="space-y-3 border-t border-line pt-3">
          <h3 className="font-bold">Prescription</h3>
          <p className="text-sm text-slate">{quote.needsPrescription.join(', ')} {quote.needsPrescription.length > 1 ? 'need' : 'needs'} a doctor&rsquo;s prescription. Upload a clear photo; the pharmacist checks it before sending your order.</p>
          {rxUrl ? (
            <div className="flex items-center gap-3">
              <img src={rxUrl} alt="Your prescription" className="h-20 w-20 rounded-lg border border-line object-cover" />
              <button className="text-sm font-semibold text-crimson hover:underline" onClick={() => setRxUrl('')}>Remove</button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-line px-4 py-6 text-sm font-semibold hover:border-brand">
              {rxUpload.busy ? 'Uploading…' : 'Take or choose a photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) rxUpload.run(async () => setRxUrl(await uploadImage(f))); }} />
            </label>
          )}
          <ErrorNote error={rxUpload.error} />
        </div>
      )}
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          <span className="min-w-0 flex-1">{error}</span>
          <button className="rounded-full border border-red-300 bg-white px-4 py-1.5 font-semibold text-red-800 hover:bg-red-100" onClick={() => removeBags([bag.storeId])}>Remove from cart</button>
        </div>
      )}
    </section>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const allBags = useBags();
  const [only, setOnly] = useState<number[] | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setNotice(p.get('note') ?? '');
    const ids = (p.get('stores') ?? '').split(',').map(Number).filter(Boolean);
    setOnly(ids.length ? ids : []);
  }, []);
  const bags = useMemo(() => (only && only.length ? allBags.filter((b) => only.includes(b.storeId)) : allBags), [allBags, only]);

  const [addr, setAddr] = useState<Address | null>(null);
  const onAddr = useCallback((a: Address | null) => setAddr(a), []);
  const city = addr ? CITIES.find((c) => c.line === addr.city) : undefined;
  const drop = useMemo<Drop | null>(() => (addr && city ? { line: `${addressLine(addr)} (${addr.name}, ${addr.phone})`, lat: city.lat, lng: city.lng } : null), [addr, city]);
  const { me, loading } = useMe();
  const [methods, setMethods] = useState<string[]>([]);
  const [method, setMethod] = useState('cod');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState('');
  const [tip, setTip] = useState('0');
  const [states, setStates] = useState<Record<number, BagState>>({});
  const onState = useCallback((id: number, s: BagState) => setStates((x) => ({ ...x, [id]: s })), []);
  const place = useAction();
  const several = bags.length > 1;

  useEffect(() => {
    api<{ paymentMethods: string[] }>('/settings/public').then((s) => { setMethods(s.paymentMethods); setMethod(s.paymentMethods[0] ?? 'cod'); });
  }, []);
  // Online payment pays for one order, so it is only offered for a single store.
  useEffect(() => { if (several && ONLINE.includes(method)) setMethod(methods.find((m) => !ONLINE.includes(m)) ?? 'cod'); }, [several, method, methods]);

  if (!loading && !me) {
    return <LoginRequired title="Log in to place your order" text="Your cart is saved. We send order updates to your phone." next="/checkout" />;
  }
  if (only === null) return null;
  if (!bags.length) return <div className="mx-auto max-w-md rounded-2xl bg-white p-8 text-center"><h1 className="text-lg font-semibold">Nothing to check out</h1><p className="mt-1 text-slate">Your cart is empty.</p><Link className="btn-primary mt-5 px-6" href="/">Start shopping</Link></div>;

  const list = bags.map((b) => states[b.storeId]).filter(Boolean);
  const quotes = list.map((s) => s.quote);
  const allQuoted = list.length === bags.length && quotes.every(Boolean);
  const sum = (k: keyof Quote) => quotes.reduce((t, q) => t + ((q?.[k] as number) ?? 0), 0);
  const missing = list.map((s) => s.missing).filter(Boolean) as string[];
  const anyBooking = quotes.some((q) => q?.isBooking);
  const cta = ONLINE.includes(method) ? `Pay with ${METHOD_LABEL[method]}` : anyBooking && !several ? (quotes.every((q) => q?.isStay) ? 'Book stay' : 'Book visit') : several ? `Place ${bags.length} orders` : 'Place order';

  const order = () => place.run(async () => {
    const placed: { id: number; storeId: number }[] = [];
    try {
      for (const b of bags) {
        const s = states[b.storeId];
        try {
          const o = await api<{ id: number }>('/orders', { body: { ...s.body, paymentMethod: method } });
          placed.push({ id: o.id, storeId: b.storeId });
        } catch (e) {
          // Say plainly which orders went through, so nothing is ordered twice.
          const why = e instanceof Error ? e.message : 'could not be placed';
          throw new Error(placed.length ? `${placed.length} of ${bags.length} orders were placed and are in My orders. ${b.storeName}: ${why}` : `${b.storeName}: ${why}`);
        }
      }
    } finally {
      if (placed.length) removeBags(placed.map((p) => p.storeId));
    }
    if (ONLINE.includes(method)) await startPayment({ purpose: 'order', gateway: method as 'esewa' | 'khalti', orderId: placed[0].id });
    else router.push(placed.length === 1 ? `/orders/${placed[0].id}?placed=1` : '/orders');
  });

  return (
    <div className="grid gap-4 pb-40 lg:grid-cols-[1fr_380px] lg:pb-0">
      <h1 className="text-2xl font-bold lg:col-span-2">Checkout{several ? <span className="ml-2 text-base font-normal text-slate">{bags.length} stores, one order each</span> : null}</h1>
      {notice && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 lg:col-span-2" role="status">{notice}.</p>}
      <div className="min-w-0 space-y-4">
        <AddressBook onChange={onAddr} />
        {bags.map((b, i) => (
          <BagSection key={b.storeId} bag={b} drop={drop} onState={onState}
            coupon={i === 0 ? applied : undefined} tip={i === 0 && !several ? toPaisa(tip) : undefined} />
        ))}
        <div className="space-y-3 rounded-xl bg-white p-5">
          <h2 className="text-lg font-bold">Payment</h2>
          <div className="grid grid-cols-2 gap-2">
            {methods.map((m) => {
              const off = several && ONLINE.includes(m);
              return (
                <button key={m} disabled={off} title={off ? 'Pay online when checking out one store at a time' : undefined}
                  className={method === m ? 'btn-primary' : 'btn-ghost disabled:opacity-40'} onClick={() => setMethod(m)}>
                  {METHOD_LABEL[m]}{m === 'wallet' && me ? ` (${money(me.walletBalance)})` : ''}
                </button>
              );
            })}
          </div>
          {several && methods.some((m) => ONLINE.includes(m)) && <p className="text-xs text-slate">eSewa and Khalti pay for one store at a time. To pay online, check out each store separately from the cart.</p>}
        </div>
      </div>
      <aside className="h-fit space-y-3 rounded-xl bg-white p-5 lg:sticky lg:top-24">
        <h2 className="text-lg font-bold">Order summary</h2>
        <div className="flex gap-2">
          <input className="input uppercase" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
          <button className="btn-ghost" onClick={() => setApplied(coupon.trim().toUpperCase())}>Apply</button>
        </div>
        {several && applied && <p className="text-xs text-slate">The code applies to {bags[0].storeName}.</p>}
        {!several && !anyBooking && <Field label="Tip for rider (Rs)"><input className="input" value={tip} onChange={(e) => setTip(e.target.value)} /></Field>}
        {allQuoted && (
          <div className="space-y-1 text-sm">
            {several && bags.map((b) => <div key={b.storeId} className="flex justify-between text-slate"><span className="truncate pr-2">{b.storeName}</span><span className="tabular-nums">{money(states[b.storeId]?.quote?.total)}</span></div>)}
            <div className={`flex justify-between ${several ? 'border-t border-line pt-2' : ''}`}><span>Items</span><span>{money(sum('subtotal'))}</span></div>
            {sum('packagingFee') > 0 && <div className="flex justify-between"><span>Packaging</span><span>{money(sum('packagingFee'))}</span></div>}
            {anyBooking && quotes.every((q) => q?.isBooking)
              ? <div className="flex justify-between"><span>Visit charge</span><span>Included</span></div>
              : <div className="flex justify-between"><span>Delivery{several ? ` (${bags.length} riders)` : ''}</span><span>{money(sum('deliveryFee'))}</span></div>}
            {sum('tip') > 0 && <div className="flex justify-between"><span>Tip</span><span>{money(sum('tip'))}</span></div>}
            {sum('discount') > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{money(sum('discount'))}</span></div>}
            <div className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span>{money(sum('total'))}</span></div>
            <div className="text-xs text-slate">Prices include VAT ({money(sum('vat'))}).</div>
          </div>
        )}
        {!addr && <p className="text-sm text-slate">Add a delivery address to see your total.</p>}
        {missing.map((m) => <p key={m} className="text-sm text-amber-800">{m}.</p>)}
        <button className="btn-primary w-full py-3.5 text-base" disabled={!allQuoted || place.busy || missing.length > 0} onClick={order}>
          {cta}
        </button>
        <ErrorNote error={place.error} />
        <p className="text-center text-xs text-slate">Pay on arrival or online. Your rider asks for a 4-digit code at the door.</p>
      </aside>
      <div className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom))] z-30 border-t border-line bg-white/95 px-3 py-2.5 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><div className="text-xs text-slate">Total</div><div className="text-[18px] font-bold leading-tight tabular-nums">{allQuoted ? money(sum('total')) : '...'}</div></div>
          <button className="btn-primary px-6 py-3 text-base" disabled={!allQuoted || place.busy || missing.length > 0} onClick={order}>{cta}</button>
        </div>
      </div>
    </div>
  );
}
