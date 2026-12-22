'use client';

import Link from 'next/link';
import { IconArrow, IconCart, IconClose, IconStore } from '@/components/icons';
import Cover from '@/components/Cover';
import { bagCount, bagSubtotal, setQty, useBags } from '@/lib/cart';
import { money } from '@/lib/format';

/** The cart, grouped by store. Check out one store, or all of them together. */
export default function CartPage() {
  const bags = useBags();
  const total = bags.reduce((s, b) => s + bagSubtotal(b), 0);
  const count = bagCount(bags);
  const saved = bags.reduce((s, b) => s + b.lines.reduce((t, l) => t + (l.listPrice && l.listPrice > l.unitPrice ? (l.listPrice - l.unitPrice) * l.quantity : 0), 0), 0);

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
                <li key={l.key} className="flex gap-3 px-4 py-4 sm:gap-4 sm:px-5">
                  <Link href={`/item/${l.itemId}`} className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-bg sm:h-20 sm:w-20">
                    {l.imageUrl ? <img src={l.imageUrl.replace('w=800', 'w=200')} alt="" className="h-full w-full object-cover" loading="lazy" /> : <Cover name={l.name.replace(/ \(.*\)$/, '')} size="sm" />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start gap-2">
                      <Link href={`/item/${l.itemId}`} className="line-clamp-2 flex-1 font-medium leading-snug hover:underline">{l.name}</Link>
                      <button className="-mr-1 -mt-1 rounded-full p-1.5 text-slate hover:bg-bg hover:text-ink" onClick={() => setQty(b.storeId, l.key, 0)} aria-label={`Remove ${l.name}`}><IconClose className="h-4 w-4" /></button>
                    </div>
                    {!!l.addons?.length && <div className="text-xs text-slate">+ {l.addons.join(', ')}</div>}
                    <div className="mt-auto flex items-end justify-between gap-3 pt-2">
                      <div className="text-sm">
                        <b className="text-brand-text">{money(l.unitPrice)}</b>
                        {l.listPrice && l.listPrice > l.unitPrice ? <s className="ml-1.5 text-xs text-slate">{money(l.listPrice)}</s> : null}
                      </div>
                      <div className="flex items-center rounded-full border border-line">
                        <button className="h-8 w-8 text-lg leading-none" onClick={() => setQty(b.storeId, l.key, l.quantity - 1)} aria-label={`One less ${l.name}`}>−</button>
                        <span className="w-7 text-center text-sm font-semibold tabular-nums">{l.quantity}</span>
                        <button className="h-8 w-8 text-lg leading-none" onClick={() => setQty(b.storeId, l.key, l.quantity + 1)} aria-label={`One more ${l.name}`}>+</button>
                      </div>
                    </div>
                  </div>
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
        {saved > 0 && <div className="flex justify-between rounded-lg bg-[#FDECEE] px-3 py-2 text-sm font-semibold text-crimson"><span>You save</span><span className="tabular-nums">{money(saved)}</span></div>}
        <p className="text-xs text-slate">Delivery is worked out per store at checkout. Each store sends its own order and rider.</p>
        <Link href="/checkout" className="btn-primary w-full py-3.5 text-base">{bags.length > 1 ? `Check out all ${bags.length} stores` : 'Check out'}</Link>
        <Link href="/" className="flex items-center justify-center gap-1 pt-1 text-sm font-semibold text-brand-text hover:underline">Continue shopping <IconArrow className="h-4 w-4" /></Link>
      </aside>
      <div className="fixed inset-x-3 bottom-[calc(70px+env(safe-area-inset-bottom))] z-30 lg:hidden">
        <Link href="/checkout" className="flex items-center justify-between rounded-2xl bg-brand px-5 py-3.5 text-ink shadow-[0_10px_30px_rgba(250,129,47,.45)]">
          <span className="text-sm">{count} items, <b>{money(total)}</b></span><span className="font-bold">Check out</span>
        </Link>
      </div>
    </div>
  );
}
