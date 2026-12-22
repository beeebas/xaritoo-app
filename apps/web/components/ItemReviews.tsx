'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

type Review = { id: number; rating: number; comment: string | null; variation: string | null; createdAt: string; name: string; verified: boolean };
export type ReviewPage = { summary: { avg: number | null; count: number; stars: number[] }; reviews: Review[]; more: boolean };

export function Stars({ value, size = 'text-base' }: { value: number; size?: string }) {
  return (
    <span className={`${size} leading-none tracking-tight`} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= Math.round(value) ? 'text-brand' : 'text-line'}>★</span>)}
    </span>
  );
}

/** Ratings and reviews on the product page. The first page comes from the server; more load on request. */
export default function ItemReviews({ itemId, first }: { itemId: number; first: ReviewPage }) {
  const [list, setList] = useState(first.reviews);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(first.more);
  const [busy, setBusy] = useState(false);
  const { avg, count, stars } = first.summary;

  return (
    <section id="reviews" className="mt-4 rounded-2xl bg-white p-5 lg:p-7" aria-labelledby="reviews-h">
      <h2 id="reviews-h" className="text-lg font-bold">Ratings and reviews</h2>
      {!count ? (
        <p className="mt-2 text-slate">No reviews yet. Customers can rate this after their order is delivered.</p>
      ) : (
        <div className="mt-4 grid gap-6 md:grid-cols-[240px_1fr]">
          <div>
            <div className="flex items-end gap-2"><span className="text-[44px] font-bold leading-none">{avg}</span><span className="pb-1 text-slate">out of 5</span></div>
            <Stars value={avg ?? 0} size="text-xl" />
            <div className="mt-1 text-sm text-slate">{count} rating{count === 1 ? '' : 's'}</div>
            <ul className="mt-4 space-y-1.5">
              {stars.map((n, k) => (
                <li key={k} className="flex items-center gap-2 text-sm">
                  <span className="w-3 tabular-nums">{5 - k}</span><span className="text-brand">★</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-bg"><span className="block h-full rounded-full bg-brand" style={{ width: `${count ? (n / count) * 100 : 0}%` }} /></span>
                  <span className="w-6 text-right tabular-nums text-slate">{n}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <ul className="divide-y divide-line">
              {list.map((r) => (
                <li key={r.id} className="py-4 first:pt-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars value={r.rating} />
                    <span className="text-sm font-semibold">{r.name}</span>
                    {r.verified && <span className="text-xs font-semibold text-success">Verified purchase</span>}
                    <span className="text-xs text-slate">{new Date(r.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  </div>
                  {r.variation && <div className="mt-1 text-xs text-slate">Option: {r.variation}</div>}
                  {r.comment && <p className="mt-1.5 text-[15px]">{r.comment}</p>}
                </li>
              ))}
            </ul>
            {more && (
              <button className="btn-ghost mt-2" disabled={busy} onClick={async () => {
                setBusy(true);
                try {
                  const next = await api<ReviewPage>(`/items/${itemId}/reviews?page=${page + 1}`);
                  setList((l) => [...l, ...next.reviews]);
                  setPage(page + 1);
                  setMore(next.more);
                } finally { setBusy(false); }
              }}>{busy ? 'Loading…' : 'Show more reviews'}</button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
