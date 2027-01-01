'use client';

import Link from 'next/link';
import Cover from '@/components/Cover';
import { HeartButton } from '@/lib/favorites';
import { use, useEffect, useMemo, useState } from 'react';
import { IconCart, IconClose, IconPin, IconSearch, IconStore } from '@/components/icons';
import { ErrorNote } from '@/components/ui';
import { addToCart, setQty, useBags } from '@/lib/cart';
import { itemPath } from '@/lib/slug';
import { useApi } from '@/lib/hooks';
import { money, thumb, priceText } from '@/lib/format';
import type { Item } from '@/lib/types';

type StoreDetail = {
  id: number; name: string; address: string; logoUrl: string | null; coverUrl: string | null; isOpen: boolean; isDemo?: boolean;
  minOrder: number; prepMinutes: number; packagingFee: number; ratingSum: number; ratingCount: number;
  categories: { id: number; name: string }[]; items: Item[]; module?: { slug: string; name: string; kind: string } | null;
};

const pct = (price: number, discount: number | null) => (discount !== null && discount < price ? Math.round((1 - discount / price) * 100) : 0);

function VegMark({ veg }: { veg: boolean | null }) {
  if (veg === null) return null;
  return (
    <span
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border ${veg ? 'border-success' : 'border-error'}`}
      title={veg ? 'Vegetarian' : 'Non-vegetarian'}
      aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'}
    >
      <span className={`h-2 w-2 rounded-full ${veg ? 'bg-success' : 'bg-error'}`} />
    </span>
  );
}

/** Dialog for items with sizes or add-ons. */
function OptionsDialog({ store, item, onClose }: { store: StoreDetail; item: Item; onClose: () => void }) {
  const [variation, setVariation] = useState(item.variations[0]?.name);
  const [addons, setAddons] = useState<string[]>([]);
  const [qty, setQ] = useState(1);
  const base = variation ? item.variations.find((v) => v.name === variation)!.price : item.discountPrice ?? item.price;
  const unit = base + addons.reduce((s, n) => s + (item.addons.find((a) => a.name === n)?.price ?? 0), 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="opt-title" className="max-h-[90vh] w-full overflow-y-auto rounded-t-[20px] bg-white sm:max-w-md sm:rounded-[20px]" onClick={(e) => e.stopPropagation()}>
        {item.imageUrl && <img src={item.imageUrl} alt="" className="aspect-[16/9] w-full object-cover" />}
        <div className="p-5">
          <div className="flex items-start gap-3">
            <h2 id="opt-title" className="flex-1 text-lg font-bold">{item.name}</h2>
            <button className="rounded-[10px] p-1.5 hover:bg-bg" onClick={onClose} aria-label="Close"><IconClose className="h-5 w-5" /></button>
          </div>
          {item.description && <p className="mt-1 text-sm text-slate">{item.description}</p>}

          {item.variations.length > 0 && (
            <fieldset className="mt-5">
              <legend className="text-sm font-semibold">Choose one</legend>
              <div className="mt-2 divide-y divide-line rounded-[10px] border border-line">
                {item.variations.map((v) => (
                  <label key={v.name} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm">
                    <input type="radio" name="variation" checked={variation === v.name} onChange={() => setVariation(v.name)} className="accent-[var(--brand-deep)]" />
                    <span className="flex-1">{v.name}</span>
                    <span className="text-slate">{money(v.price)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {item.addons.length > 0 && (
            <fieldset className="mt-5">
              <legend className="text-sm font-semibold">Add extras <span className="font-normal text-slate">(optional)</span></legend>
              <div className="mt-2 divide-y divide-line rounded-[10px] border border-line">
                {item.addons.map((a) => (
                  <label key={a.name} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm">
                    <input type="checkbox" checked={addons.includes(a.name)} className="accent-[var(--brand-deep)]"
                      onChange={(e) => setAddons(e.target.checked ? [...addons, a.name] : addons.filter((x) => x !== a.name))} />
                    <span className="flex-1">{a.name}</span>
                    <span className="text-slate">+{money(a.price)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="mt-6 flex items-center gap-3">
            <div className="flex items-center rounded-[10px] border border-line">
              <button className="h-11 w-11 text-lg" onClick={() => setQ(Math.max(1, qty - 1))} aria-label="Fewer">−</button>
              <span className="w-8 text-center font-semibold" aria-live="polite">{qty}</span>
              <button className="h-11 w-11 text-lg" onClick={() => setQ(Math.min(20, qty + 1))} aria-label="More">+</button>
            </div>
            <button
              className="btn-primary h-11 flex-1"
              onClick={() => {
                for (let i = 0; i < qty; i++) addToCart(store, { itemId: item.id, name: item.name + (variation ? ` (${variation})` : ''), unitPrice: unit, variation, addons, imageUrl: item.imageUrl });
                onClose();
              }}
            >
              Add {qty} for {money(unit * qty)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ItemRow({ store, item, onOptions }: { store: StoreDetail; item: Item; onOptions: (i: Item) => void }) {
  const [added, setAdded] = useState(false);
  const soldOut = item.stock !== null && item.stock <= 0;
  const off = pct(item.price, item.discountPrice);
  const hasOptions = item.variations.length > 0 || item.addons.length > 0;
  const fromPrice = item.variations.length ? Math.min(...item.variations.map((v) => v.price)) : item.discountPrice ?? item.price;

  const minQty = item.details?.minQty ?? 1;
  const add = () => {
    if (hasOptions) return onOptions(item);
    // Wholesale items go in at their minimum quantity.
    for (let n = 0; n < minQty; n++) addToCart(store, { itemId: item.id, name: item.name, unitPrice: item.discountPrice ?? item.price, imageUrl: item.imageUrl, listPrice: item.discountPrice != null && item.discountPrice < item.price ? item.price : undefined });
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <li className="flex gap-4 border-b border-line py-5">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <VegMark veg={item.isVeg} />
          {off > 0 && <span className="rounded bg-brand-soft px-1.5 py-0.5 text-[11px] font-semibold text-brand-text">{off}% off</span>}
          {item.details?.rx && <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-semibold text-sky-800">Prescription needed</span>}
          {minQty > 1 && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">Min. {minQty}</span>}
          {item.details?.durationMin && <span className="rounded bg-bg px-1.5 py-0.5 text-[11px] font-semibold text-slate">About {item.details.durationMin >= 60 ? `${Math.round(item.details.durationMin / 6) / 10} h` : `${item.details.durationMin} min`}</span>}
        </div>
        <h3 className="mt-1.5 font-semibold leading-snug"><Link href={itemPath(item)} className="hover:underline hover:underline-offset-2">{item.name}</Link></h3>
        <div className="mt-1 text-sm">
          {item.variations.length > 0 && <span className="text-slate">From </span>}
          <b className={fromPrice > 0 ? 'display text-[22px]' : 'text-[14px] font-semibold text-slate'}>{priceText(fromPrice, item.details)}</b>
          {off > 0 && !item.variations.length && <s className="ml-2 text-slate">{money(item.price)}</s>}
        </div>
        {item.description && <p className="mt-2 line-clamp-2 text-sm text-slate">{item.description}</p>}
        {item.stock !== null && item.stock > 0 && item.stock <= 5 && <p className="mt-2 text-xs font-medium text-warning">Only {item.stock} left</p>}
      </div>
      <div className="w-28 shrink-0 sm:w-32">
        <div className="relative">
          <div className="plate aspect-square overflow-hidden rounded-xl">
            {item.imageUrl
              ? <img src={thumb(item.imageUrl, 320)} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
              : <Cover name={item.name} size="sm" />}
          </div>
          <button
            className={`absolute bottom-1.5 right-1.5 inline-flex h-9 items-center justify-center rounded-full px-3.5 text-[14px] font-bold disabled:cursor-not-allowed disabled:bg-white disabled:text-slate ${store.module?.kind === 'booking' ? 'bg-ink text-white hover:bg-[#1c3b66]' : 'bg-brand text-ink hover:bg-brand-deep'}`}
            disabled={!store.isOpen || soldOut}
            onClick={add}
          >
            {soldOut ? 'Sold out' : added ? 'Added' : store.module?.kind === 'booking' ? 'Book' : minQty > 1 ? `Add ${minQty}` : 'Add'}
          </button>
        </div>
        {hasOptions && !soldOut && <div className="mt-1.5 text-center text-[13px] text-slate">Options available</div>}
      </div>
    </li>
  );
}

export default function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, error } = useApi<StoreDetail>(`/stores/${id}`);
  const bags = useBags();
  const [q, setQ] = useState('');
  const [options, setOptions] = useState<Item | null>(null);

  const groups = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    const match = (i: Item) => !term || i.name.toLowerCase().includes(term) || (i.description ?? '').toLowerCase().includes(term);
    const all = [
      ...data.categories.map((c) => ({ id: `c${c.id}`, name: c.name, items: data.items.filter((i) => i.categoryId === c.id && match(i)) })),
      { id: 'more', name: 'More', items: data.items.filter((i) => (!i.categoryId || !data.categories.some((c) => c.id === i.categoryId)) && match(i)) },
    ].filter((g) => g.items.length);
    // Headings help when there is plenty under each. A small range reads better as one list.
    const total = all.reduce((n, g) => n + g.items.length, 0);
    return all.length > 1 && total / all.length < 3 && total <= 30 ? [{ id: 'all', name: 'Everything in store', items: all.flatMap((g) => g.items) }] : all;
  }, [data, q]);

  if (error) return <ErrorNote error={error} />;
  if (!data) {
    return (
      <div aria-busy="true">
        <div className="skeleton h-48 w-full rounded-[20px]" />
        <div className="mt-6 grid gap-3 md:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-36" />)}</div>
      </div>
    );
  }

  const mine = bags.find((b) => b.storeId === data.id) ?? null;
  const count = mine?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0;
  const subtotal = mine?.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) ?? 0;
  const rating = data.ratingCount ? Math.round((data.ratingSum / data.ratingCount) * 10) / 10 : null;
  const belowMin = data.minOrder > 0 && subtotal < data.minOrder;

  return (
    <>
      {/* Store header */}
      <div className="white-page">
        <div className="relative h-44 overflow-hidden rounded-2xl bg-bg bg-cover bg-center sm:h-72" style={data.coverUrl ? { backgroundImage: `url(${data.coverUrl})` } : undefined}>
          {!data.coverUrl && <Cover name={data.name} size="lg" className="opacity-90" />}
        </div>
        <div className="flex flex-wrap items-end gap-4 border-b border-line pb-5">
          {data.logoUrl && <div className="-mt-10 ml-5 flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border-4 border-white bg-bg shadow-[var(--shadow-card)]">
            <img src={data.logoUrl} alt="" className="h-full w-full object-cover" />
          </div>}
          <div className="min-w-0 flex-1 pt-3">
            <div className="flex items-start gap-3"><h1 className="display text-[36px] sm:text-[48px]">{data.name}</h1><HeartButton kind="store" id={data.id} name={data.name} size="sm" className="border border-line shadow-none" /></div>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate"><IconPin className="h-4 w-4" />{data.address}</p>
          </div>
          <dl className="flex w-full flex-wrap gap-x-6 gap-y-2 border-t border-line pt-3 text-sm sm:w-auto sm:border-0">
            <div><dt className="text-slate">Status</dt><dd className={`font-semibold ${data.isOpen ? 'text-success' : 'text-error'}`}>{data.isOpen ? 'Open now' : 'Closed'}</dd></div>
            {data.module?.kind === 'booking'
              ? <div><dt className="text-slate">Visits</dt><dd className="font-semibold">7 am to 8 pm</dd></div>
              : <div><dt className="text-slate">Prep time</dt><dd className="font-semibold">{data.prepMinutes} min</dd></div>}
            {data.minOrder > 0 && <div><dt className="text-slate">Min. order</dt><dd className="font-semibold">{money(data.minOrder)}</dd></div>}
            {rating !== null && <div><dt className="text-slate">Rating</dt><dd className="font-semibold"><span className="text-brand">★</span> {rating} <span className="font-normal text-slate">({data.ratingCount})</span></dd></div>}
          </dl>
        </div>
        {data.isDemo && (
          <p className="border-t border-line bg-bg px-5 py-3 text-sm text-slate sm:px-8">
            This is a sample store that shows how Xaritoo works. You can browse and fill a cart, but it can&apos;t take orders.
          </p>
        )}
      </div>

      <div className={`mt-6 grid gap-8 ${groups.length > 1 ? (mine ? 'lg:grid-cols-[180px_1fr_320px]' : 'lg:grid-cols-[180px_1fr]') : mine ? 'lg:grid-cols-[1fr_320px]' : ''}`}>
        {/* Category index */}
        {groups.length > 1 && <nav aria-label="Menu sections" className="hidden lg:block">
          <ul className="sticky top-36 space-y-0.5 text-[15px]">
            {groups.map((g) => (
              <li key={g.id}><a href={`#${g.id}`} className="block rounded-lg py-2 pr-3 text-slate hover:underline hover:underline-offset-4 hover:text-ink">{g.name} <span className="text-slate/70">{g.items.length}</span></a></li>
            ))}
          </ul>
        </nav>}

        <div className="min-w-0">
          <div className="sticky top-[108px] z-10 -mx-1 bg-white px-1 pb-3 pt-1 lg:top-[112px]">
            <label className="flex h-11 items-center rounded-[10px] border border-line bg-white focus-within:border-brand">
              <IconSearch className="ml-3 h-5 w-5 text-slate" />
              <span className="sr-only">Search this store</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search in ${data.name}`} className="h-full flex-1 bg-transparent px-3 text-sm outline-none" />
            </label>
            <div className={`no-bar mt-2 gap-2 overflow-x-auto lg:hidden ${groups.length > 1 ? 'flex' : 'hidden'}`}>
              {groups.map((g) => <a key={g.id} href={`#${g.id}`} className="whitespace-nowrap rounded-[10px] bg-bg px-3.5 py-1.5 text-sm font-semibold">{g.name}</a>)}
            </div>
          </div>
          {!groups.length ? (
            <p className="rounded-[14px] border border-dashed border-line bg-white p-8 text-center text-slate">Nothing matches “{q}” in this store.</p>
          ) : groups.map((g) => (
            <section key={g.id} id={g.id} className="scroll-mt-48 pb-6">
              <h2 className="display text-[30px]">{g.name}</h2>
              <ul className="grid gap-x-10 pb-3 lg:grid-cols-2">
                {g.items.map((i) => <ItemRow key={i.id} store={data} item={i} onOptions={setOptions} />)}
              </ul>
            </section>
          ))}
        </div>

        {/* Cart */}
        {mine && <aside className="hidden h-fit rounded-xl bg-bg p-5 lg:sticky lg:top-36 lg:block">
          <h2 className="flex items-center gap-2 font-bold"><IconCart className="h-5 w-5" /> Your cart</h2>
            <>
              <ul className="mt-4 space-y-3">
                {mine.lines.map((l) => (
                  <li key={l.key} className="text-sm">
                    <div className="flex justify-between gap-2"><span className="flex-1">{l.name}</span><span className="font-medium">{money(l.unitPrice * l.quantity)}</span></div>
                    <div className="mt-1.5 flex items-center rounded-[8px] border border-line w-fit">
                      <button className="h-7 w-7" onClick={() => setQty(data.id, l.key, l.quantity - 1)} aria-label={`Remove one ${l.name}`}>−</button>
                      <span className="w-6 text-center">{l.quantity}</span>
                      <button className="h-7 w-7" onClick={() => setQty(data.id, l.key, l.quantity + 1)} aria-label={`Add one ${l.name}`}>+</button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex justify-between border-t border-line pt-3 font-semibold"><span>Subtotal</span><span>{money(subtotal)}</span></div>
              {belowMin && <p className="mt-2 text-xs text-warning">Add {money(data.minOrder - subtotal)} more to reach the minimum order.</p>}
              <Link href={`/checkout?stores=${data.id}`} className={`btn-primary mt-4 w-full ${belowMin ? 'pointer-events-none opacity-50' : ''}`} aria-disabled={belowMin}>Go to checkout</Link>
            </>
        </aside>}
      </div>

      {/* Mobile cart bar */}
      {mine && count > 0 && (
        <Link href="/cart" className="fixed inset-x-3 bottom-[calc(70px+env(safe-area-inset-bottom))] z-30 flex items-center justify-between rounded-2xl bg-brand px-5 py-3.5 text-ink shadow-[0_10px_30px_rgba(250,129,47,.45)] lg:hidden">
          <span className="text-sm">{count} {count === 1 ? 'item' : 'items'}, <b>{money(subtotal)}</b></span>
          <span className="font-bold">View cart</span>
        </Link>
      )}

      {options && <OptionsDialog store={data} item={options} onClose={() => setOptions(null)} />}
    </>
  );
}
