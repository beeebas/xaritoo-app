'use client';

import Link from 'next/link';
import { money, thumb } from '@/lib/format';
import { IconStore } from './icons';
import { itemPath } from '@/lib/slug';
import { HeartButton } from '@/lib/favorites';
import Cover from '@/components/Cover';
import { addToCart, setQty, useBags } from '@/lib/cart';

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
export function QuickAdd({ p, wide = false }: { p: ProductHit; wide?: boolean }) {
  const bags = useBags();
  const a = quickAction(p);
  const key = `${p.id}||`;
  const line = bags.find((b) => b.storeId === p.storeId)?.lines.find((l) => l.key === key);
  const pill = `inline-flex h-9 items-center justify-center gap-1 rounded-full text-[13px] font-bold ${wide ? 'w-full' : 'px-3.5'}`;
  if (a.kind === 'closed') return <span className={`${pill} bg-bg text-slate`}>Closed</span>;
  if (a.kind === 'open') return <Link href={itemPath(p)} className={`${pill} border border-ink/15 bg-white text-ink hover:border-ink`}>{a.label}</Link>;
  if (line) {
    return (
      <div className={`inline-flex h-9 items-center justify-between rounded-full bg-ink text-white ${wide ? 'w-full' : ''}`}>
        <button className="h-9 w-9 text-lg leading-none" aria-label={`One less ${p.name}`} onClick={() => setQty(p.storeId, key, line.quantity - (line.quantity <= a.qty ? line.quantity : 1))}>−</button>
        <span className="min-w-5 text-center text-sm font-bold tabular-nums" aria-live="polite">{line.quantity}</span>
        <button className="h-9 w-9 text-lg leading-none" aria-label={`One more ${p.name}`} onClick={() => setQty(p.storeId, key, line.quantity + 1)}>+</button>
      </div>
    );
  }
  const discounted = p.discountPrice !== null && p.discountPrice < p.price;
  return (
    <button
      className={`${pill} bg-brand text-ink shadow-[0_4px_12px_rgba(250,129,47,.30)] transition-transform hover:bg-brand-deep active:scale-95`}
      aria-label={`Add ${p.name} to cart`}
      onClick={() => {
        for (let n = 0; n < a.qty; n++) {
          addToCart({ id: p.storeId, name: p.storeName }, { itemId: p.id, name: p.name, unitPrice: p.discountPrice ?? p.price, imageUrl: p.imageUrl, listPrice: discounted ? p.price : undefined });
        }
      }}
    >
      <Plus />{a.qty > 1 ? `Add ${a.qty}` : 'Add'}
    </button>
  );
}

/**
 * Item tile for discovery rows. The photo and name open the product page; the button adds it
 * to the cart. Every tile has the same rows, so a row of tiles always lines up.
 */
export default function ProductCard({ p, deal = false }: { p: ProductHit; deal?: boolean }) {
  const discounted = p.discountPrice !== null && p.discountPrice < p.price;
  const off = discounted ? Math.round((1 - p.discountPrice! / p.price) * 100) : 0;
  const hasOptions = !!p.variations?.length;
  const from = hasOptions ? Math.min(...p.variations!.map((v) => v.price)) : p.discountPrice ?? p.price;
  const saving = discounted && !hasOptions ? p.price - p.discountPrice! : 0;
  const rating = p.ratingCount ? p.ratingSum! / p.ratingCount : 0;
  return (
    <article className="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-[box-shadow,border-color] hover:border-[#D9DEE6] hover:shadow-[0_8px_24px_rgba(16,40,74,.10)]">
      <Link href={itemPath(p)} className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-brand">
        <div className="relative aspect-square overflow-hidden bg-bg">
          {p.imageUrl
            ? <img src={thumb(p.imageUrl, 480)} alt={p.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" loading="lazy" />
            : <Cover name={p.name} />}
          {off > 0 && <span className="absolute left-2 top-2 rounded-md bg-crimson px-1.5 py-0.5 text-[12px] font-bold leading-tight text-white">-{off}%</span>}
          {p.storeOpen === false && <span className="absolute inset-x-0 bottom-0 bg-ink/75 py-1 text-center text-[11px] font-semibold text-white">Store closed now</span>}
        </div>
        <div className="flex flex-1 flex-col gap-1 px-3 pt-2.5">
          <h3 className="line-clamp-2 min-h-[2.6em] text-[14px] font-medium leading-[1.3] text-ink">{p.name}</h3>
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            {hasOptions && <span className="text-[12px] text-slate">From</span>}
            <span className="text-[18px] font-bold leading-tight tracking-tight text-brand-text">{from === 0 ? 'Price after visit' : money(from)}</span>
            {saving > 0 && <s className="text-[12px] text-slate">{money(p.price)}</s>}
          </div>
          <div className="min-h-[18px] text-[12px] leading-[18px]">
            {deal && saving > 0
              ? <span className="font-semibold text-crimson">Save {money(saving)}</span>
              : deal && off > 0
                ? <span className="font-semibold text-crimson">{off}% off today</span>
                : rating > 0
                  ? <span className="flex items-center gap-1 text-slate" aria-label={`Rated ${rating.toFixed(1)} out of 5 by ${p.ratingCount} customers`}><span className="text-brand">★</span><b className="font-semibold text-ink">{rating.toFixed(1)}</b> ({p.ratingCount})</span>
                  : saving > 0 ? <span className="text-crimson">Save {money(saving)}</span> : null}
          </div>
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-slate"><IconStore className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{p.storeName}</span></span>
        </div>
      </Link>
      <HeartButton kind="item" id={p.id} name={p.name} size="sm" className="absolute right-2 top-2" />
      <div className="px-3 pb-3 pt-2.5"><QuickAdd p={p} wide /></div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-square rounded-2xl" />
      <div className="skeleton mt-2.5 h-3.5 w-4/5" />
      <div className="skeleton mt-1.5 h-3 w-1/2" />
    </div>
  );
}
