'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Empty, ErrorNote, Field, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { setQty, useCart, writeCart } from '@/lib/cart';
import { saveLocation, useLocation, useMe } from '@/lib/hooks';
import { money, toPaisa } from '@/lib/format';
import { startPayment } from '@/lib/pay';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false });

type Quote = { subtotal: number; packagingFee: number; deliveryFee: number; discount: number; tip: number; total: number; distanceKm: number; vat: number };
const METHOD_LABEL: Record<string, string> = { cod: 'Cash on delivery', wallet: 'Wallet', esewa: 'eSewa', khalti: 'Khalti' };

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCart();
  const loc = useLocation();
  const { me, loading } = useMe();
  const [methods, setMethods] = useState<string[]>([]);
  const [method, setMethod] = useState('cod');
  const [line, setLine] = useState('');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState('');
  const [tip, setTip] = useState('0');
  const [note, setNote] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [qErr, setQErr] = useState<string | null>(null);
  const [editMap, setEditMap] = useState(false);
  const place = useAction();

  useEffect(() => { if (loc) setLine(loc.line); }, [loc]);
  useEffect(() => {
    api<{ paymentMethods: string[] }>('/settings/public').then((s) => { setMethods(s.paymentMethods); setMethod(s.paymentMethods[0] ?? 'cod'); });
  }, []);

  const body = cart && loc ? {
    storeId: cart.storeId,
    items: cart.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity, variation: l.variation, addons: l.addons })),
    drop: { line: line || loc.line, lat: loc.lat, lng: loc.lng },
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
    return <div className="card mx-auto max-w-md space-y-3 text-center"><p>Log in to check out.</p><Link className="btn-primary" href="/login?next=/checkout">Log in</Link></div>;
  }
  if (!cart) return <Empty>Your cart is empty. <Link className="underline" href="/shop">Find something tasty</Link>.</Empty>;
  if (!loc) return <Empty>Set your delivery location first. <Link className="underline" href="/shop?pick=1">Choose location</Link></Empty>;

  const order = () =>
    place.run(async () => {
      const o = await api('/orders', { body: { ...body, paymentMethod: method } });
      writeCart(null);
      if (method === 'esewa' || method === 'khalti') await startPayment({ purpose: 'order', gateway: method, orderId: o.id });
      else router.push(`/orders/${o.id}`);
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <div className="card space-y-3">
          <h2 className="font-bold">Deliver to</h2>
          <Field label="Address details (house, street, landmark)"><input className="input" value={line} onChange={(e) => setLine(e.target.value)} /></Field>
          <button className="text-sm underline" onClick={() => setEditMap(!editMap)}>{editMap ? 'Done' : 'Move pin on map'}</button>
          {editMap && <MapView center={loc} zoom={16} pick={loc} onPick={(p) => saveLocation({ ...p, line: line || loc.line })} height={260} />}
        </div>
        <div className="card space-y-3">
          <h2 className="font-bold">{cart.storeName}</h2>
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
        <div className="card space-y-3">
          <h2 className="font-bold">Payment</h2>
          <div className="grid grid-cols-2 gap-2">
            {methods.map((m) => (
              <button key={m} className={method === m ? 'btn-primary' : 'btn-ghost'} onClick={() => setMethod(m)}>
                {METHOD_LABEL[m]}{m === 'wallet' && me ? ` (${money(me.walletBalance)})` : ''}
              </button>
            ))}
          </div>
        </div>
      </div>
      <aside className="card h-fit space-y-3">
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
        <button className="btn-primary w-full" disabled={!quote || place.busy} onClick={order}>
          {method === 'esewa' || method === 'khalti' ? `Pay with ${METHOD_LABEL[method]}` : 'Place order'}
        </button>
        <ErrorNote error={place.error} />
      </aside>
    </div>
  );
}
