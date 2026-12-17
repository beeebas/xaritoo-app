import Link from 'next/link';
import { money } from '@/lib/format';
import { IconBag } from './icons';

export type ProductHit = {
  id: number; storeId: number; storeName: string; storeOpen: boolean; name: string;
  imageUrl: string | null; price: number; discountPrice: number | null; variations?: { name: string; price: number }[];
};

/** Item tile for discovery rows. Opens the store, where options and add-to-cart live. */
export default function ProductCard({ p }: { p: ProductHit }) {
  const off = p.discountPrice !== null && p.discountPrice < p.price ? Math.round((1 - p.discountPrice / p.price) * 100) : 0;
  const from = p.variations?.length ? Math.min(...p.variations.map((v) => v.price)) : p.discountPrice ?? p.price;
  return (
    <Link href={`/store/${p.storeId}`} className="group flex w-full flex-col">
      <div className="relative aspect-square overflow-hidden rounded-[14px] bg-white">
        {p.imageUrl
          ? <img src={p.imageUrl.replace('w=800', 'w=480')} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]" loading="lazy" />
          : <div className="flex h-full items-center justify-center text-line"><IconBag className="h-10 w-10" /></div>}
        {off > 0 && <span className="absolute left-2 top-2 rounded-md bg-brand px-1.5 py-0.5 text-xs font-bold text-ink">{off}% off</span>}
      </div>
      <div className="mt-2.5 line-clamp-2 text-sm font-medium leading-snug group-hover:underline group-hover:underline-offset-2">{p.name}</div>
      <div className="mt-0.5 truncate text-xs text-slate">{p.storeName}</div>
      <div className="mt-1 text-sm">
        {p.variations?.length ? <span className="text-slate">From </span> : null}
        <b>{money(from)}</b>
        {off > 0 && !p.variations?.length && <s className="ml-1.5 text-xs text-slate">{money(p.price)}</s>}
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-square rounded-[14px]" />
      <div className="skeleton mt-2.5 h-3.5 w-4/5" />
      <div className="skeleton mt-1.5 h-3 w-1/2" />
    </div>
  );
}
