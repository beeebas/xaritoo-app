'use client';

import Link from 'next/link';
import { IconCart, IconStore } from '@/components/icons';
import { bagCount, bagSubtotal, setQty, useBags } from '@/lib/cart';
import { money } from '@/lib/format';

/** The cart, grouped by store. Check out one store, or all of them together. */
export default function CartPage() {
  const bags = useBags();
  const total = bags.reduce((s, b) => s + bagSubtotal(b), 0);
  const count = bagCount(bags);

  if (!bags.length) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-white p-8 text-center">
        <IconCart className="mx-auto h-10 w-10 text-slate" />
        <h1 className="mt-3 text-lg font-semibold">Your cart is empty</h1>
        <p className="mt-1 text-slate">Add items from any store. You can fill your cart from several stores and check out together.</p>
        <Link href="/" className="btn-primary mt-5 px-6">Start shopping</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4 pb-28 lg:grid-cols-[1fr_340px] lg:pb-0">
      <div className="space-y-4">
        <h1 className="display text-[26px] font-bold">Cart <span className="text-lg font-normal text-slate">{count} item{count === 1 ? '' : 's'} from {bags.length} store{bags.length === 1 ? '' : 's'}</span></h1>
        {bags.map((b) => (
          <section key={b.storeId} className="rounded-2xl bg-white" aria-labelledby={`bag-${b.storeId}`}>
            <div className="flex items-center gap-3 border-b border-line px-5 py-3">
              <IconStore className="h-5 w-5 text-slate" />
              <Link id={`bag-${b.storeId}`} href={`/store/${b.storeId}`} className="flex-1 font-bold hover:underline">{b.storeName}</Link>
              <Link href={`/checkout?stores=${b.storeId}`} className="text-sm font-semibold text-brand-text hover:underline">Check out this store</Link>
            </div>
            <ul className="divide-y divide-line">
              {b.lines.map((l) => (
                <li key={l.key} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{l.name}</div>
                    {!!l.addons?.length && <div className="text-xs text-slate">+ {l.addons.join(', ')}</div>}
                    <div className="mt-0.5 text-sm font-semibold text-brand-text">{money(l.unitPrice)}</div>
                  </div>
                  <div className="flex items-center rounded-lg border border-line">
                    <button className="h-9 w-9 text-lg" onClick={() => setQty(b.storeId, l.key, l.quantity - 1)} aria-label={`One less ${l.name}`}>−</button>
                    <span className="w-8 text-center font-semibold tabular-nums">{l.quantity}</span>
                    <button className="h-9 w-9 text-lg" onClick={() => setQty(b.storeId, l.key, l.quantity + 1)} aria-label={`One more ${l.name}`}>+</button>
                  </div>
                  <div className="w-20 text-right font-semibold tabular-nums">{money(l.unitPrice * l.quantity)}</div>
                </li>
              ))}
            </ul>
            <div className="flex justify-between px-5 py-3 text-sm"><span className="text-slate">Store subtotal</span><b className="tabular-nums">{money(bagSubtotal(b))}</b></div>
          </section>
        ))}
      </div>
      <aside className="h-fit space-y-3 rounded-2xl bg-white p-5 lg:sticky lg:top-24 lg:mt-12">
        <h2 className="text-lg font-bold">Summary</h2>
        <div className="flex justify-between text-sm"><span>Items ({count})</span><span className="tabular-nums">{money(total)}</span></div>
        <p className="text-xs text-slate">Delivery is worked out per store at checkout. Each store sends its own order and rider.</p>
        <Link href="/checkout" className="btn-primary w-full py-3.5 text-base">{bags.length > 1 ? `Check out all ${bags.length} stores` : 'Check out'}</Link>
      </aside>
      <div className="fixed inset-x-3 bottom-[calc(70px+env(safe-area-inset-bottom))] z-30 lg:hidden">
        <Link href="/checkout" className="flex items-center justify-between rounded-2xl bg-brand px-5 py-3.5 text-ink shadow-[0_10px_30px_rgba(250,129,47,.45)]">
          <span className="text-sm">{count} items, <b>{money(total)}</b></span><span className="font-bold">Check out</span>
        </Link>
      </div>
    </div>
  );
}
