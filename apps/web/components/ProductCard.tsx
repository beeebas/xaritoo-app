import Link from 'next/link';
import { money } from '@/lib/format';
import { IconBag } from './icons';
import { itemPath } from '@/lib/slug';
import { HeartButton } from '@/lib/favorites';

export type ProductHit = {
  id: number; storeId: number; storeName: string; storeOpen: boolean; name: string;
  imageUrl: string | null; price: number; discountPrice: number | null; variations?: { name: string; price: number }[];
  ratingSum?: number; ratingCount?: number;
};

/** Item tile for discovery rows. Opens the product page. */
export default function ProductCard({ p }: { p: ProductHit }) {
  const off = p.discountPrice !== null && p.discountPrice < p.price ? Math.round((1 - p.discountPrice / p.price) * 100) : 0;
  const from = p.variations?.length ? Math.min(...p.variations.map((v) => v.price)) : p.discountPrice ?? p.price;
  return (
    <Link href={itemPath(p)} className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-line bg-white transition-shadow hover:shadow-[0_6px_20px_rgba(16,40,74,.10)]">
      <div className="relative aspect-square overflow-hidden bg-bg">
        {p.imageUrl
          ? <img src={p.imageUrl.replace('w=800', 'w=480')} alt={p.name} className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]" loading="lazy" />
          : <div className="flex h-full items-center justify-center text-line"><IconBag className="h-10 w-10" /></div>}
        <HeartButton kind="item" id={p.id} name={p.name} size="sm" className="absolute right-2 top-2" />
      </div>
      <div className="flex flex-1 flex-col p-2.5">
        <div className="line-clamp-2 min-h-[2.6em] text-[14px] leading-[1.3]">{p.name}</div>
        <div className="mt-1.5 text-[17px] font-bold leading-none text-brand-text">
          {p.variations?.length ? <span className="text-xs font-medium text-slate">From </span> : null}{money(from)}
        </div>
        {off > 0 && !p.variations?.length && <div className="mt-1 text-xs"><s className="text-slate">{money(p.price)}</s> <span className="font-semibold text-crimson">-{off}%</span></div>}
        {!!p.ratingCount && (
          <div className="mt-1 flex items-center gap-1 text-[12px] text-slate" aria-label={`Rated ${(p.ratingSum! / p.ratingCount).toFixed(1)} out of 5 by ${p.ratingCount} customers`}>
            <span className="text-brand">★</span><b className="text-ink">{(p.ratingSum! / p.ratingCount).toFixed(1)}</b> ({p.ratingCount})
          </div>
        )}
        <div className="mt-auto truncate pt-1.5 text-[11px] text-slate">{p.storeName}</div>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-square rounded-xl" />
      <div className="skeleton mt-2.5 h-3.5 w-4/5" />
      <div className="skeleton mt-1.5 h-3 w-1/2" />
    </div>
  );
}
