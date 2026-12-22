'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { addToCart, useCart } from '@/lib/cart';
import { money } from '@/lib/format';

type Opt = { name: string; price: number };
type Props = {
  item: { id: number; name: string; price: number; discountPrice: number | null; variations: Opt[]; addons: Opt[]; stock: number | null; details?: { rx?: boolean; minQty?: number; durationMin?: number } };
  store: { id: number; name: string; isOpen: boolean; isDemo?: boolean };
  /** goods or booking; booking items are booked for a time at checkout. */
  kind?: string;
};

/** Price, options, quantity and the add-to-cart buttons on the product page. */
export default function BuyBox({ item, store, kind }: Props) {
  const minQty = item.details?.minQty ?? 1;
  const booking = kind === 'booking';
  const router = useRouter();
  const cart = useCart();
  const [variation, setVariation] = useState(item.variations[0]?.name);
  const [addons, setAddons] = useState<string[]>([]);
  const [qty, setQty] = useState(item.details?.minQty ?? 1);
  const [added, setAdded] = useState(false);

  const soldOut = item.stock !== null && item.stock <= 0;
  const base = variation ? item.variations.find((v) => v.name === variation)!.price : item.discountPrice ?? item.price;
  const unit = base + addons.reduce((s, n) => s + (item.addons.find((a) => a.name === n)?.price ?? 0), 0);
  const off = !item.variations.length && item.discountPrice !== null && item.discountPrice < item.price ? Math.round((1 - item.discountPrice / item.price) * 100) : 0;
  const otherStore = cart && cart.storeId !== store.id && cart.lines.length > 0;
  const blocked = !store.isOpen || soldOut;

  const add = () => {
    for (let i = 0; i < qty; i++) {
      addToCart(store, { itemId: item.id, name: item.name + (variation ? ` (${variation})` : ''), unitPrice: unit, variation, addons });
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[30px] font-bold leading-none text-brand-text">{money(unit)}</span>
        {off > 0 && (
          <>
            <s className="text-lg text-slate">{money(item.price)}</s>
            <span className="rounded-md bg-crimson px-2 py-0.5 text-sm font-bold text-white">-{off}%</span>
          </>
        )}
      </div>
      <p className="mt-1 text-sm text-slate">{booking ? 'Price includes VAT. You choose the visit time at checkout.' : 'Price includes VAT. Delivery fee is shown at checkout.'}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {item.details?.rx && <span className="rounded-md bg-sky-50 px-2.5 py-1 text-sm font-semibold text-sky-800">Prescription needed: you upload a photo at checkout</span>}
        {minQty > 1 && <span className="rounded-md bg-amber-50 px-2.5 py-1 text-sm font-semibold text-amber-900">Minimum order {minQty}</span>}
        {item.details?.durationMin && <span className="rounded-md bg-bg px-2.5 py-1 text-sm font-semibold">About {item.details.durationMin >= 60 ? `${Math.round(item.details.durationMin / 6) / 10} h` : `${item.details.durationMin} min`}</span>}
      </div>

      {item.variations.length > 0 && (
        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">Choose an option</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.variations.map((v) => (
              <button key={v.name} type="button" aria-pressed={variation === v.name} onClick={() => setVariation(v.name)}
                className={`rounded-lg border px-4 py-2 text-sm font-semibold ${variation === v.name ? 'border-brand bg-brand-soft text-brand-text' : 'border-line bg-white hover:border-slate'}`}>
                {v.name} <span className="font-normal text-slate">{money(v.price)}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {item.addons.length > 0 && (
        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">Add extras</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.addons.map((a) => {
              const on = addons.includes(a.name);
              return (
                <button key={a.name} type="button" aria-pressed={on} onClick={() => setAddons(on ? addons.filter((x) => x !== a.name) : [...addons, a.name])}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold ${on ? 'border-brand bg-brand-soft text-brand-text' : 'border-line bg-white hover:border-slate'}`}>
                  {a.name} <span className="font-normal text-slate">+{money(a.price)}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="mt-6 flex items-center gap-3">
        <span className="text-sm font-semibold">Quantity</span>
        <div className="flex items-center rounded-lg border border-line bg-white">
          <button className="h-10 w-10 text-lg disabled:opacity-30" disabled={qty <= minQty} onClick={() => setQty(Math.max(minQty, qty - 1))} aria-label="Fewer">−</button>
          <span className="w-8 text-center font-semibold" aria-live="polite">{qty}</span>
          <button className="h-10 w-10 text-lg" onClick={() => setQty(Math.min(item.stock ?? 999, qty + 1, minQty > 1 ? 999 : 20))} aria-label="More">+</button>
        </div>
        {item.stock !== null && item.stock > 0 && item.stock <= 5 && <span className="text-sm font-semibold text-warning">Only {item.stock} left</span>}
      </div>

      {otherStore && !blocked && (
        <p className="mt-4 rounded-lg bg-bg px-3 py-2 text-sm text-slate">Your cart has items from {cart!.storeName}. Adding this starts a new cart from {store.name}.</p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <button className="btn-secondary h-12 rounded-full text-[15px]" disabled={blocked} onClick={add}>
          {soldOut ? 'Sold out' : !store.isOpen ? (booking ? 'Not taking bookings' : 'Store closed') : added ? 'Added to cart' : 'Add to cart'}
        </button>
        <button className="btn-primary h-12 rounded-full text-[15px]" disabled={blocked} onClick={() => { add(); router.push('/checkout'); }}>
          {booking ? 'Book now' : 'Buy now'}
        </button>
      </div>
      {store.isDemo && <p className="mt-3 text-sm text-slate">This is a sample store for previewing Xaritoo. You can fill a cart, but it can&apos;t take orders.</p>}
    </div>
  );
}
