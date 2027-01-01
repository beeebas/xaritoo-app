import Link from 'next/link';
import Cover from '@/components/Cover';
import { money } from '@/lib/format';
import type { StoreCard as Store } from '@/lib/types';
import { HeartButton } from '@/lib/favorites';

/** Store tile used on the homepage, shop and search. Every value comes from the API. */
export default function StoreCard({ s }: { s: Store }) {
  const facts = [
    s.isOpen ? (s.etaMinutes != null ? `${s.etaMinutes} min` : 'Open now') : 'Closed now',
    s.deliveryFee != null ? `Delivery ${money(s.deliveryFee)}` : null,
    s.minOrder > 0 ? `Min. ${money(s.minOrder)}` : null,
  ].filter(Boolean);
  return (
    <Link href={`/store/${s.id}`} className="group block">
      <div className="plate relative aspect-[2/1] overflow-hidden rounded-xl">
        {s.coverUrl
          ? <img src={s.coverUrl} alt="" loading="lazy" className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${s.isOpen ? '' : 'grayscale'}`} />
          : <Cover name={s.name} size="lg" />}
        {s.sponsored && !s.isDemo && <span className="absolute left-3 top-3 rounded-md bg-white px-2 py-1 text-[12px] font-semibold text-slate">Sponsored</span>}
        {s.isDemo && <span className="absolute left-3 top-3 rounded-md bg-white px-2 py-1 text-[12px] font-medium text-slate" title="Sample store for previewing Xaritoo">Sample</span>}
        <HeartButton kind="store" id={s.id} name={s.name} size="sm" className="absolute right-3 top-3" />
      </div>
      <div className="mt-3 flex items-start gap-3">
        {s.logoUrl && <img src={s.logoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full border border-line object-cover" loading="lazy" />}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="display truncate text-[24px] group-hover:underline group-hover:underline-offset-4">{s.name}</span>
            {s.rating !== null && <span className="shrink-0 text-sm font-semibold" aria-label={`Rated ${s.rating} out of 5`}><span className="text-brand">★</span> {s.rating}</span>}
          </div>
          <p className="truncate text-[14px] text-slate">{s.address}{s.distanceKm != null ? `, ${s.distanceKm < 10 ? s.distanceKm.toFixed(1) : Math.round(s.distanceKm)} km away` : ''}</p>
          <p className={`mt-0.5 flex flex-wrap gap-x-4 text-[14px] font-medium ${s.isOpen ? 'text-ink' : 'text-slate'}`}>{facts.map((f) => <span key={f}>{f}</span>)}</p>
        </div>
      </div>
    </Link>
  );
}

export function StoreCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-[2/1]" />
      <div className="space-y-2 pt-3">
        <div className="skeleton h-4 w-2/3" />
        <div className="skeleton h-3 w-1/2" />
        <div className="skeleton mt-4 h-3 w-3/4" />
      </div>
    </div>
  );
}
