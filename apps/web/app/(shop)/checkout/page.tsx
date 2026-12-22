'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import AddressBook from '@/components/AddressBook';
import { Address, addressLine } from '@/lib/address';
import { Empty, ErrorNote, Field, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { setQty, useCart, writeCart } from '@/lib/cart';
import { CITIES, useMe } from '@/lib/hooks';
import { money, toPaisa } from '@/lib/format';
import { startPayment } from '@/lib/pay';


type Quote = { subtotal: number; packagingFee: number; deliveryFee: number; discount: number; tip: number; total: number; distanceKm: number; vat: number };
const METHOD_LABEL: Record<string, string> = { cod: 'Cash on delivery', wallet: 'Wallet', esewa: 'eSewa', khalti: 'Khalti' };

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCart();
  const [addr, setAddr] = useState<Address | null>(null);
  const onAddr = useCallback((a: Address | null) => setAddr(a), []);
  const city = addr ? CITIES.find((c) => c.line === addr.city) : undefined;
  const { me, loading } = useMe();
  const [methods, setMethods] = useState<string[]>([]);
  const [method, setMethod] = useState('cod');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState('');
  const [tip, setTip] = useState('0');
  const [notice, setNotice] = useState('');
  useEffect(() => { setNotice(new URLSearchParams(window.location.search).get('note') ?? ''); }, []);
  const [note, setNote] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [qErr, setQErr] = useState<string | null>(null);
  const place = useAction();

  useEffect(() => {
    api<{ paymentMethods: string[] }>('/settings/public').then((s) => { setMethods(s.paymentMethods); setMethod(s.paymentMethods[0] ?? 'cod'); });
  }, []);

  const body = cart && addr && city ? {
    storeId: cart.storeId,
    items: cart.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity, variation: l.variation, addons: l.addons })),
    drop: { line: `${addressLine(addr)} (${addr.name}, ${addr.phone})`, lat: city.lat, lng: city.lng },
    couponCode: applied || undefined,
    tip: toPaisa(tip),
    note: note || undefined,
  } : null;

  useEffect(() => {
    if (!body || !me) return;
    setQErr(null);
    api<Quote>('/orders/quote', { body }).then(setQuote).catch((e) => { setQuote(null); setQErr(e.message); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(body), me]);

  if (!loading && !me) {
    return <div className="mx-auto max-w-md space-y-3 rounded-xl bg-white p-8 text-center"><p className="text-lg font-semibold">Log in to place your order</p><p className="text-slate">We send order updates to your phone.</p><Link className="btn-primary w-full py-3" href="/login?next=/checkout">Log in</Link></div>;
  }
  if (!cart) return <Empty>Your cart is empty. <Link className="underline" href="/shop">Find something tasty</Link>.</Empty>;

  const order = () =>
    place.run(async () => {
      const o = await api('/orders', { body: { ...body, paymentMethod: method } });
      writeCart(null);
      if (method === 'esewa' || method === 'khalti') await startPayment({ purpose: 'order', gateway: method, orderId: o.id });
      else router.push(`/orders/${o.id}`);
    });

  return (
    <div className="grid gap-4 pb-24 lg:grid-cols-[1fr_380px] lg:pb-0">
      <h1 className="text-2xl font-bold lg:col-span-2">Checkout</h1>
      {notice && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 lg:col-span-2" role="status">{notice}.</p>}
      <div className="space-y-4">
        <AddressBook onChange={onAddr} />
        <div className="space-y-3 rounded-xl bg-white p-5">
          <h2 className="text-lg font-bold">{cart.storeName}</h2>
          {cart.lines.map((l) => (
            <div key={l.key} className="flex items-center justify-between text-sm">
              <span>{l.name}</span>
              <div className="flex items-center gap-1">
                <button className="btn-ghost px-2 py-0" onClick={() => setQty(l.key, l.quantity - 1)}>−</button>
                <span className="w-6 text-center">{l.quantity}</span>
                <button className="btn-ghost px-2 py-0" onClick={() => setQty(l.key, l.quantity + 1)}>+</button>
              </div>
            </div>
          ))}
          <Field label="Note for the store"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
        <div className="space-y-3 rounded-xl bg-white p-5">
          <h2 className="text-lg font-bold">Payment</h2>
          <div className="grid grid-cols-2 gap-2">
            {methods.map((m) => (
              <button key={m} className={method === m ? 'btn-primary' : 'btn-ghost'} onClick={() => setMethod(m)}>
                {METHOD_LABEL[m]}{m === 'wallet' && me ? ` (${money(me.walletBalance)})` : ''}
              </button>
            ))}
          </div>
        </div>
      </div>
      <aside className="h-fit space-y-3 rounded-xl bg-white p-5 lg:sticky lg:top-24">
        <h2 className="text-lg font-bold">Order summary</h2>
        <div className="flex gap-2">
          <input className="input uppercase" placeholder="Coupon code" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
          <button className="btn-ghost" onClick={() => setApplied(coupon.trim().toUpperCase())}>Apply</button>
        </div>
        <Field label="Tip for rider (Rs)"><input className="input" value={tip} onChange={(e) => setTip(e.target.value)} /></Field>
        <ErrorNote error={qErr} />
        {quote && (
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span>Items</span><span>{money(quote.subtotal)}</span></div>
            {quote.packagingFee > 0 && <div className="flex justify-between"><span>Packaging</span><span>{money(quote.packagingFee)}</span></div>}
            <div className="flex justify-between"><span>Delivery ({quote.distanceKm} km)</span><span>{money(quote.deliveryFee)}</span></div>
            {quote.tip > 0 && <div className="flex justify-between"><span>Tip</span><span>{money(quote.tip)}</span></div>}
            {quote.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>−{money(quote.discount)}</span></div>}
            <div className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span>{money(quote.total)}</span></div>
            <div className="text-xs text-stone-500">Prices include VAT ({money(quote.vat)}).</div>
          </div>
        )}
        {!addr && <p className="text-sm text-slate">Add a delivery address to see your total.</p>}
        <button className="btn-primary w-full py-3.5 text-base" disabled={!quote || place.busy} onClick={order}>
          {method === 'esewa' || method === 'khalti' ? `Pay with ${METHOD_LABEL[method]}` : 'Place order'}
        </button>
        <ErrorNote error={place.error} />
      </aside>
    </div>
  );
}
