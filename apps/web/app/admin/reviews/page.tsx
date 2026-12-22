'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ErrorNote, PageTitle, Spinner, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { itemPath } from '@/lib/slug';

type Row = { id: number; rating: number; comment: string | null; hidden: boolean; createdAt: string; item: string; itemId: number; store: string; customer: string | null; orderId: number };

/** Product reviews, newest first. Hiding one removes it from the product page and its rating. */
export default function ReviewsAdmin() {
  const [filter, setFilter] = useState<'' | 'false' | 'true'>('');
  const { data, error, reload } = useApi<Row[]>(`/admin/reviews${filter ? `?hidden=${filter}` : ''}`, [filter]);
  const a = useAction();
  return (
    <>
      <PageTitle>Product reviews</PageTitle>
      <p className="mb-4 max-w-2xl text-sm text-slate">Only customers whose order was delivered can review. Hide reviews that are abusive, share personal details or are about something else; low ratings alone are not a reason to hide.</p>
      <div className="mb-3 flex gap-2" role="group" aria-label="Filter">
        {([['', 'All'], ['false', 'Showing'], ['true', 'Hidden']] as const).map(([v, l]) => (
          <button key={v} aria-pressed={filter === v} onClick={() => setFilter(v)} className={`rounded-full px-3 py-1 text-sm font-semibold ${filter === v ? 'bg-ink text-white' : 'bg-white'}`}>{l}</button>
        ))}
      </div>
      {!data ? (error ? <ErrorNote error={error} /> : <Spinner />) : !data.length ? <div className="card text-sm text-slate">No reviews yet.</div> : (
        <ul className="space-y-2">
          {data.map((r) => (
            <li key={r.id} className={`card flex flex-wrap items-start gap-3 ${r.hidden ? 'opacity-60' : ''}`}>
              <div className="min-w-0 flex-1">
                <div className="text-brand">{'★'.repeat(r.rating)}<span className="text-line">{'★'.repeat(5 - r.rating)}</span></div>
                <div className="mt-1 text-sm"><Link className="font-semibold hover:underline" href={itemPath({ id: r.itemId, name: r.item })} target="_blank">{r.item}</Link> <span className="text-slate">from {r.store}</span></div>
                {r.comment && <p className="mt-1">{r.comment}</p>}
                <div className="mt-1 text-xs text-slate">{r.customer ?? 'Customer'}, order #{r.orderId}, {new Date(r.createdAt).toLocaleDateString('en-GB')}</div>
              </div>
              <button className={r.hidden ? 'btn-ghost' : 'btn-ghost text-crimson'} disabled={a.busy}
                onClick={() => a.run(async () => { await api(`/admin/reviews/${r.id}`, { method: 'PATCH', body: { hidden: !r.hidden } }); reload(); })}>
                {r.hidden ? 'Show again' : 'Hide'}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ErrorNote error={a.error} />
    </>
  );
}
