'use client';

import Link from 'next/link';
import { money, priceText, thumb } from '@/lib/format';
import { itemPath } from '@/lib/slug';
import { HeartButton } from '@/lib/favorites';
import Cover from '@/components/Cover';
import { addToCart, setQty, useBags } from '@/lib/cart';
import { flyToCart, tilt } from '@/lib/motion';

export type ProductHit = {
  id: number; storeId: number; storeName: string; storeOpen: boolean; name: string;
  imageUrl: string | null; price: number; discountPrice: number | null; variations?: { name: string; price: number }[];
  addons?: { name: string; price: number }[]; details?: { rx?: boolean; minQty?: number; durationMin?: number } | null;
  ratingSum?: number; ratingCount?: number; categoryName?: string | null;
};

/** What the card's button does: add straight to the cart, or open the product to choose first. */
export function quickAction(p: ProductHit): { kind: 'add'; qty: number } | { kind: 'open'; label: string } | { kind: 'closed' } {
  if (p.storeOpen === false) return { kind: 'closed' };
  if (p.details?.durationMin) return { kind: 'open', label: 'Book' };
  if (p.details?.rx) return { kind: 'open', label: 'View' };
  if (p.variations?.length || p.addons?.length) return { kind: 'open', label: 'Choose' };
  return { kind: 'add', qty: Math.max(1, p.details?.minQty ?? 1) };
}

const Plus = () => <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>;

/** Add button, or a quantity stepper once the item is in the cart. */
export function QuickAdd({ p }: { p: ProductHit }) {
  const bags = useBags();
  const a = quickAction(p);
  const key = `${p.id}||`;
  const line = bags.find((b) => b.storeId === p.storeId)?.lines.find((l) => l.key === key);
  if (a.kind === 'closed') return <span className="inline-flex h-10 items-center rounded-full bg-white px-3 text-[13px] font-semibold text-slate">Closed</span>;
  if (a.kind === 'open') return <Link href={itemPath(p)} aria-label={`${a.label} ${p.name}`} className="inline-flex h-10 items-center rounded-full bg-ink px-4 text-[14px] font-semibold text-white hover:bg-[#1c3b66]">{a.label}</Link>;
  if (line) {
    return (
      <div className="inline-flex h-10 items-center rounded-full bg-ink text-white">
        <button className="h-10 w-10 text-lg leading-none" aria-label={`One less ${p.name}`} onClick={() => setQty(p.storeId, key, line.quantity - (line.quantity <= a.qty ? line.quantity : 1))}>−</button>
        <span className="min-w-5 text-center text-[15px] font-bold tabular-nums" aria-live="polite">{line.quantity}</span>
        <button className="h-10 w-10 text-lg leading-none" aria-label={`One more ${p.name}`} onClick={() => setQty(p.storeId, key, line.quantity + 1)}>+</button>
      </div>
    );
  }
  const discounted = p.discountPrice !== null && p.discountPrice < p.price;
  return (
    <button
      className={`inline-flex h-10 items-center justify-center gap-1 rounded-full bg-brand text-[14px] font-bold text-ink transition-transform hover:bg-brand-deep active:scale-90 ${a.qty > 1 ? 'px-3.5' : 'w-10'}`}
      aria-label={`Add ${p.name} to cart`}
      onClick={(e) => {
        flyToCart(e.currentTarget);
        for (let n = 0; n < a.qty; n++) {
          addToCart({ id: p.storeId, name: p.storeName }, { itemId: p.id, name: p.name, unitPrice: p.discountPrice ?? p.price, imageUrl: p.imageUrl, listPrice: discounted ? p.price : undefined });
        }
      }}
    >
      <Plus />{a.qty > 1 ? a.qty : null}
    </button>
  );
}

/** Lowest price a customer can pay for this item. */
export const fromPrice = (p: ProductHit) => (p.variations?.length ? Math.min(...p.variations.map((v) => v.price)) : p.discountPrice ?? p.price);

/** Photo on a tinted plate, then name, price and store. The photo and name open the product page. */
export default function ProductCard({ p, deal = false, showStore = true }: { p: ProductHit; deal?: boolean; showStore?: boolean }) {
  const discounted = p.discountPrice !== null && p.discountPrice < p.price;
  const off = discounted ? Math.round((1 - p.discountPrice! / p.price) * 100) : 0;
  const hasOptions = !!p.variations?.length;
  const saving = discounted && !hasOptions ? p.price - p.discountPrice! : 0;
  const rating = p.ratingCount ? p.ratingSum! / p.ratingCount : 0;
  const unpriced = fromPrice(p) <= 0;
  return (
    <article className="group relative flex h-full w-full flex-col">
      <div className="tilt relative" {...tilt}>
        <Link href={itemPath(p)} tabIndex={-1} aria-hidden data-photo className="plate block aspect-square overflow-hidden rounded-xl">
          {p.imageUrl
            ? <img src={thumb(p.imageUrl, 480)} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />
            : <Cover name={p.name} />}
        </Link>
        {off > 0 && <span className="lift display absolute left-0 top-3 rounded-r-md bg-crimson px-2 py-1 text-[16px] text-white">{off}% off</span>}
        <span className="lift absolute right-2 top-2"><HeartButton kind="item" id={p.id} name={p.name} size="sm" /></span>
        <div className="lift absolute bottom-2 right-2"><QuickAdd p={p} /></div>
      </div>
      <Link href={itemPath(p)} className="flex flex-1 flex-col pt-2.5">
        <h3 className="line-clamp-2 text-[15px] font-medium leading-[1.3] text-ink group-hover:underline group-hover:underline-offset-2">{p.name}</h3>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
          {hasOptions && <span className="text-[13px] text-slate">From</span>}
          <span className={unpriced ? 'text-[14px] font-semibold text-slate' : 'display text-[22px] text-ink'}>{priceText(fromPrice(p), p.details)}</span>
          {saving > 0 && <s className="text-[13px] text-slate">{money(p.price)}</s>}
          {deal && saving > 0 && <span className="text-[13px] font-semibold text-crimson">Save {money(saving)}</span>}
        </div>
        {rating > 0 && <span className="text-[13px] text-slate" aria-label={`Rated ${rating.toFixed(1)} out of 5 by ${p.ratingCount} customers`}><span className="text-brand">★</span> <b className="font-semibold text-ink">{rating.toFixed(1)}</b> ({p.ratingCount})</span>}
        {showStore && <span className="truncate text-[13px] text-slate">{p.storeOpen === false ? `${p.storeName}, closed now` : p.storeName}</span>}
      </Link>
    </article>
  );
}

/** A bookable service as a wide row: what it is, who does it, the price and a Book button. */
export function ServiceRow({ p }: { p: ProductHit }) {
  const unpriced = fromPrice(p) <= 0;
  return (
    <article className="group flex gap-4 sm:gap-5">
      <Link href={itemPath(p)} tabIndex={-1} aria-hidden className="block h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-bg sm:h-36 sm:w-40">
        {p.imageUrl ? <img src={thumb(p.imageUrl, 480)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Cover name={p.name} />}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={itemPath(p)} className="line-clamp-2 text-[16px] font-semibold leading-snug group-hover:underline group-hover:underline-offset-2 sm:text-[17px]">{p.name}</Link>
        <p className="mt-0.5 text-[14px] text-slate">{p.storeName}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <span className={unpriced ? 'text-[14px] font-semibold text-slate' : 'display text-[24px]'}>{priceText(fromPrice(p), p.details)}</span>
          <QuickAdd p={p} />
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden className="w-full">
      <div className="skeleton aspect-square" />
      <div className="skeleton mt-2.5 h-3.5 w-4/5" />
      <div className="skeleton mt-1.5 h-5 w-1/3" />
    </div>
  );
}
