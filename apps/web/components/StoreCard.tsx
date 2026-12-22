import Link from 'next/link';
import { money } from '@/lib/format';
import type { StoreCard as Store } from '@/lib/types';
import { IconStore } from './icons';
import { HeartButton } from '@/lib/favorites';

/** Store tile used on the homepage, shop and search. Every value comes from the API. */
export default function StoreCard({ s }: { s: Store }) {
  return (
    <Link
      href={`/store/${s.id}`}
      className={`group flex flex-col overflow-hidden rounded-xl border border-line bg-white transition-shadow hover:shadow-[var(--shadow-card)] ${s.isOpen ? '' : 'opacity-70'}`}
    >
      <div className="relative aspect-[16/9] bg-bg bg-cover bg-center" style={s.coverUrl ? { backgroundImage: `url(${s.coverUrl})` } : undefined}>
        {!s.coverUrl && (
          <div className="flex h-full items-center justify-center text-line">
            <IconStore className="h-12 w-12" />
          </div>
        )}
        <span className={`absolute left-3 top-3 rounded-md px-2 py-1 text-xs font-semibold ${s.isOpen ? 'bg-white text-ink' : 'bg-ink text-white'}`}>
          {s.isOpen ? (s.etaMinutes != null ? `${s.etaMinutes} min` : 'Open now') : 'Closed now'}
        </span>
        {s.sponsored && !s.isDemo && <span className="absolute right-3 top-3 rounded-md bg-white/90 px-2 py-1 text-[11px] font-semibold text-slate">Sponsored</span>}
        {s.isDemo && <span className="absolute right-3 top-3 rounded-md bg-white/90 px-2 py-1 text-[11px] font-medium text-slate" title="Sample store for previewing Xaritoo">Sample</span>}
        <HeartButton kind="store" id={s.id} name={s.name} size="sm" className="absolute bottom-3 right-3" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          {s.logoUrl && <img src={s.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full border border-line object-cover" loading="lazy" />}
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold group-hover:underline group-hover:underline-offset-2">{s.name}</div>
            <div className="truncate text-sm text-slate">{s.address}</div>
          </div>
          {s.rating !== null && (
            <span className="shrink-0 text-sm font-semibold" aria-label={`Rated ${s.rating} out of 5`}>
              <span className="text-brand">★</span> {s.rating}
            </span>
          )}
        </div>
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-3 text-[13px] text-slate">
          {s.distanceKm != null && <span>{s.distanceKm} km away</span>}
          {s.deliveryFee != null && <span>Delivery {money(s.deliveryFee)}</span>}
          {s.minOrder > 0 && <span>Min. {money(s.minOrder)}</span>}
        </div>
      </div>
    </Link>
  );
}

export function StoreCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white" aria-hidden>
      <div className="skeleton aspect-[16/9] rounded-none" />
      <div className="space-y-2 p-4">
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton h-3 w-1/2" />
        <div className="skeleton mt-4 h-3 w-3/4" />
      </div>
    </div>
  );
}
