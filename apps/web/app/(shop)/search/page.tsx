'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { IconSearch, IconStore } from '@/components/icons';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { useLocation } from '@/lib/hooks';

type StoreHit = { id: number; name: string; address: string; logoUrl: string | null; isOpen: boolean; ratingSum: number; ratingCount: number };
type ItemHit = {
  id: number; storeId: number; storeName: string; storeOpen: boolean; name: string; description: string | null;
  imageUrl: string | null; price: number; discountPrice: number | null;
};
type Result = { stores: StoreHit[]; items: ItemHit[] };

function Results() {
  const params = useSearchParams();
  const q = (params.get('q') ?? '').trim();
  const loc = useLocation();
  const [res, setRes] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loc || !q) return;
    setRes(null);
    setError(null);
    api<Result>(`/search?lat=${loc.lat}&lng=${loc.lng}&q=${encodeURIComponent(q)}`)
      .then(setRes)
      .catch((e: Error) => setError(e.message));
  }, [loc, q]);

  if (!q) {
    return <Empty title="Search Xaritoo" text="Type what you're looking for in the search box above: a dish, a product or a store name." />;
  }
  if (!loc) {
    return (
      <Empty title={`Where should we look for “${q}”?`} text="Results depend on which stores deliver to you. Choose your location first.">
        <Link href="/shop?pick=1" className="btn-primary mt-5">Choose location</Link>
      </Empty>
    );
  }
  if (error) {
    return (
      <Empty title="Search is unavailable here" text={/zone|deliver/i.test(error) ? `We don't deliver to ${loc.line} yet, so there is nothing to search.` : 'The search could not be completed. Check your connection and try again.'}>
        <Link href="/shop?pick=1" className="btn-secondary mt-5">Change location</Link>
      </Empty>
    );
  }

  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-tight">Results for “{q}”</h1>
      <p className="mt-1 text-slate">Stores and items that deliver to {loc.line}.</p>

      {!res ? (
        <div className="mt-8 space-y-3" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-20" />)}
        </div>
      ) : !res.stores.length && !res.items.length ? (
        <Empty title={`No matches for “${q}”`} text="Check the spelling, or try a shorter word like “momo” instead of “buff momo set”." />
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_2fr]">
          <section aria-labelledby="stores-h">
            <h2 id="stores-h" className="flex items-baseline gap-2 font-semibold">Stores <span className="text-sm font-normal text-slate">{res.stores.length}</span></h2>
            {res.stores.length ? (
              <ul className="mt-3 divide-y divide-line rounded-[14px] border border-line bg-white">
                {res.stores.map((s) => (
                  <li key={s.id}>
                    <Link href={`/store/${s.id}`} className="flex items-center gap-3 p-4 hover:bg-bg">
                      {s.logoUrl
                        ? <img src={s.logoUrl} alt="" className="h-10 w-10 rounded-full border border-line object-cover" loading="lazy" />
                        : <span className="flex h-10 w-10 items-center justify-center rounded-full bg-bg text-slate"><IconStore className="h-5 w-5" /></span>}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{s.name}</span>
                        <span className="block truncate text-sm text-slate">{s.address}</span>
                      </span>
                      <span className={`text-xs font-medium ${s.isOpen ? 'text-success' : 'text-slate'}`}>{s.isOpen ? 'Open' : 'Closed'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-slate">No store names match.</p>}
          </section>

          <section aria-labelledby="items-h">
            <h2 id="items-h" className="flex items-baseline gap-2 font-semibold">Items <span className="text-sm font-normal text-slate">{res.items.length}</span></h2>
            {res.items.length ? (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {res.items.map((i) => (
                  <li key={i.id}>
                    <Link href={`/store/${i.storeId}`} className="flex h-full gap-3 rounded-[14px] border border-line bg-white p-3 hover:shadow-[var(--shadow-card)]">
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-[10px] bg-bg">
                        {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium leading-snug">{i.name}</div>
                        <div className="truncate text-sm text-slate">{i.storeName}{!i.storeOpen && ' · closed now'}</div>
                        <div className="mt-1.5 text-sm">
                          {i.discountPrice !== null && i.discountPrice < i.price ? (
                            <><b>{money(i.discountPrice)}</b> <s className="text-slate">{money(i.price)}</s></>
                          ) : <b>{money(i.price)}</b>}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-slate">No items match.</p>}
          </section>
        </div>
      )}
    </div>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto mt-6 flex max-w-lg flex-col items-center rounded-[14px] border border-line bg-white px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-text"><IconSearch className="h-6 w-6" /></span>
      <h1 className="mt-4 text-lg font-semibold">{title}</h1>
      <p className="mt-1 text-slate">{text}</p>
      {children}
    </div>
  );
}

export default function SearchPage() {
  return <Suspense><Results /></Suspense>;
}
