import Link from 'next/link';
import { money } from '@/lib/format';
import { IconBag, IconStore } from './icons';
import { itemPath } from '@/lib/slug';
import { HeartButton } from '@/lib/favorites';

export type ProductHit = {
  id: number; storeId: number; storeName: string; storeOpen: boolean; name: string;
  imageUrl: string | null; price: number; discountPrice: number | null; variations?: { name: string; price: number }[];
  ratingSum?: number; ratingCount?: number;
};

/**
 * Item tile for discovery rows. Opens the product page. Every tile has the same rows
 * (name, price, saving, rating, store) so a row of tiles always lines up.
 */
export default function ProductCard({ p, deal = false }: { p: ProductHit; deal?: boolean }) {
  const discounted = p.discountPrice !== null && p.discountPrice < p.price;
  const off = discounted ? Math.round((1 - p.discountPrice! / p.price) * 100) : 0;
  const hasOptions = !!p.variations?.length;
  const from = hasOptions ? Math.min(...p.variations!.map((v) => v.price)) : p.discountPrice ?? p.price;
  const saving = discounted && !hasOptions ? p.price - p.discountPrice! : 0;
  const rating = p.ratingCount ? p.ratingSum! / p.ratingCount : 0;
  return (
    <Link href={itemPath(p)} className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-[box-shadow,border-color] hover:border-[#D9DEE6] hover:shadow-[0_8px_24px_rgba(16,40,74,.10)] focus-visible:outline-2 focus-visible:outline-brand">
      <div className="relative aspect-square overflow-hidden bg-bg">
        {p.imageUrl
          ? <img src={p.imageUrl.replace('w=800', 'w=480')} alt={p.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" loading="lazy" />
          : <div className="flex h-full items-center justify-center text-line"><IconBag className="h-10 w-10" /></div>}
        {off > 0 && <span className="absolute left-2 top-2 rounded-md bg-crimson px-1.5 py-0.5 text-[12px] font-bold leading-tight text-white">-{off}%</span>}
        {p.storeOpen === false && <span className="absolute inset-x-0 bottom-0 bg-ink/75 py-1 text-center text-[11px] font-semibold text-white">Store closed now</span>}
        <HeartButton kind="item" id={p.id} name={p.name} size="sm" className="absolute right-2 top-2" />
      </div>
      <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2.5">
        <h3 className="line-clamp-2 min-h-[2.6em] text-[14px] font-medium leading-[1.3] text-ink">{p.name}</h3>
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          {hasOptions && <span className="text-[12px] text-slate">From</span>}
          <span className="text-[18px] font-bold leading-tight tracking-tight text-brand-text">{money(from)}</span>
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
        <div className="mt-auto flex items-center gap-1.5 border-t border-line/70 pt-2 text-[12px] text-slate">
          <IconStore className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{p.storeName}</span>
        </div>
      </div>
    </Link>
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
