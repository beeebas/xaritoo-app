'use client';

import Link from 'next/link';
import { use, useState } from 'react';
import { ErrorNote, Spinner } from '@/components/ui';
import { addToCart, setQty, useCart } from '@/lib/cart';
import { useApi } from '@/lib/hooks';
import { money } from '@/lib/format';
import type { Item } from '@/lib/types';

type StoreDetail = { id: number; name: string; address: string; coverUrl: string | null; isOpen: boolean; minOrder: number; prepMinutes: number; categories: { id: number; name: string }[]; items: Item[] };

function ItemCard({ store, item }: { store: StoreDetail; item: Item }) {
  const [variation, setVariation] = useState(item.variations[0]?.name);
  const [addons, setAddons] = useState<string[]>([]);
  const [added, setAdded] = useState(false);
  const base = variation ? item.variations.find((v) => v.name === variation)!.price : item.discountPrice ?? item.price;
  const unit = base + addons.reduce((s, n) => s + (item.addons.find((a) => a.name === n)?.price ?? 0), 0);
  const soldOut = item.stock !== null && item.stock <= 0;

  return (
    <div className="card flex gap-3">
      {item.imageUrl && <img src={item.imageUrl} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />}
      <div className="flex-1 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <b>{item.isVeg === true ? '🟢 ' : item.isVeg === false ? '🔴 ' : ''}{item.name}</b>
            {item.description && <p className="text-xs text-stone-500">{item.description}</p>}
          </div>
          <div className="text-right text-sm font-semibold">
            {money(unit)}
            {!variation && item.discountPrice != null && <div className="text-xs text-stone-400 line-through">{money(item.price)}</div>}
          </div>
        </div>
        {item.variations.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.variations.map((v) => (
              <button key={v.name} className={`badge border ${variation === v.name ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300'}`} onClick={() => setVariation(v.name)}>{v.name}</button>
            ))}
          </div>
        )}
        {item.addons.length > 0 && (
          <div className="flex flex-wrap gap-3 text-xs">
            {item.addons.map((a) => (
              <label key={a.name} className="flex items-center gap-1">
                <input type="checkbox" checked={addons.includes(a.name)} onChange={(e) => setAddons(e.target.checked ? [...addons, a.name] : addons.filter((x) => x !== a.name))} />
                {a.name} +{money(a.price)}
              </label>
            ))}
          </div>
        )}
        <button className="btn-primary" disabled={!store.isOpen || soldOut} onClick={() => {
          addToCart(store, { itemId: item.id, name: item.name + (variation ? ` (${variation})` : ''), unitPrice: unit, variation, addons });
          setAdded(true);
          setTimeout(() => setAdded(false), 1200);
        }}>{soldOut ? 'Sold out' : added ? 'Added ✓' : 'Add'}</button>
      </div>
    </div>
  );
}

export default function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error } = useApi<StoreDetail>(`/stores/${id}`);
  const cart = useCart();
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;

  const groups = [
    ...data.categories.map((c) => ({ name: c.name, items: data.items.filter((i) => i.categoryId === c.id) })),
    { name: 'More', items: data.items.filter((i) => !i.categoryId || !data.categories.some((c) => c.id === i.categoryId)) },
  ].filter((g) => g.items.length);
  const mine = cart?.storeId === data.id ? cart : null;
  const subtotal = mine?.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) ?? 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold">{data.name}</h1>
          <p className="text-sm text-stone-500">{data.address} · about {data.prepMinutes} min to prepare {data.minOrder ? `· min order ${money(data.minOrder)}` : ''}</p>
          {!data.isOpen && <p className="mt-2 rounded bg-amber-50 px-3 py-2 text-sm text-amber-800">This store is closed right now.</p>}
        </div>
        {groups.map((g) => (
          <section key={g.name} className="space-y-3">
            <h2 className="font-bold">{g.name}</h2>
            <div className="grid gap-3 md:grid-cols-2">{g.items.map((i) => <ItemCard key={i.id} store={data} item={i} />)}</div>
          </section>
        ))}
      </div>
      <aside className="card h-fit space-y-3 lg:sticky lg:top-20">
        <h2 className="font-bold">Your cart</h2>
        {!mine ? <p className="text-sm text-stone-500">Add items to start.</p> : (
          <>
            {mine.lines.map((l) => (
              <div key={l.key} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex-1">{l.name}</span>
                <div className="flex items-center gap-1">
                  <button className="btn-ghost px-2 py-0" onClick={() => setQty(l.key, l.quantity - 1)}>−</button>
                  <span className="w-5 text-center">{l.quantity}</span>
                  <button className="btn-ghost px-2 py-0" onClick={() => setQty(l.key, l.quantity + 1)}>+</button>
                </div>
                <span className="w-20 text-right">{money(l.unitPrice * l.quantity)}</span>
              </div>
            ))}
            <div className="flex justify-between border-t pt-2 font-semibold"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <Link href="/checkout" className="btn-primary w-full">Checkout</Link>
          </>
        )}
      </aside>
    </div>
  );
}
