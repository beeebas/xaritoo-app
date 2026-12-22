'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { IconSearch, IconStore } from '@/components/icons';
import { api } from '@/lib/api';
import ProductCard from '@/components/ProductCard';
import { useLocation } from '@/lib/hooks';

type StoreHit = { id: number; name: string; address: string; logoUrl: string | null; isOpen: boolean; ratingSum: number; ratingCount: number };
type ItemHit = {
  id: number; storeId: number; storeName: string; storeOpen: boolean; name: string; description: string | null;
  imageUrl: string | null; price: number; discountPrice: number | null;
};
type Result = { stores: StoreHit[]; items: ItemHit[] };
type Sort = 'best' | 'low' | 'high' | 'off';
const SORTS: { id: Sort; label: string }[] = [{ id: 'best', label: 'Best match' }, { id: 'low', label: 'Price: low to high' }, { id: 'high', label: 'Price: high to low' }, { id: 'off', label: 'Biggest discount' }];
const priceOf = (i: ItemHit) => i.discountPrice ?? i.price;
const offOf = (i: ItemHit) => (i.discountPrice !== null && i.discountPrice < i.price ? 1 - i.discountPrice / i.price : 0);

/** Sort and narrow results in the browser; the list is already limited to what delivers here. */
function Filters({ f, set, count }: { f: { min: string; max: string; sale: boolean; open: boolean }; set: (p: Partial<{ min: string; max: string; sale: boolean; open: boolean }>) => void; count: number }) {
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 text-sm font-bold">Price (Rs)</div>
        <div className="flex items-center gap-2">
          <input className="input" inputMode="numeric" placeholder="Min" aria-label="Minimum price" value={f.min} onChange={(e) => set({ min: e.target.value.replace(/\D/g, '') })} />
          <span className="text-slate">to</span>
          <input className="input" inputMode="numeric" placeholder="Max" aria-label="Maximum price" value={f.max} onChange={(e) => set({ max: e.target.value.replace(/\D/g, '') })} />
        </div>
      </div>
      <div className="space-y-2.5">
        <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={f.sale} onChange={(e) => set({ sale: e.target.checked })} /> On sale only</label>
        <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={f.open} onChange={(e) => set({ open: e.target.checked })} /> Open stores only</label>
      </div>
      <p className="text-xs text-slate" aria-live="polite">{count} item{count === 1 ? '' : 's'} match</p>
    </div>
  );
}

function Results() {
  const params = useSearchParams();
  const q = (params.get('q') ?? '').trim();
  const loc = useLocation();
  const [res, setRes] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>('best');
  const [f, setF] = useState({ min: '', max: '', sale: false, open: false });
  const [showFilters, setShowFilters] = useState(false);
  const setFilter = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const items = useMemo(() => {
    if (!res) return [];
    const min = f.min ? Number(f.min) * 100 : 0;
    const max = f.max ? Number(f.max) * 100 : Infinity;
    const list = res.items.filter((i) => priceOf(i) >= min && priceOf(i) <= max && (!f.sale || offOf(i) > 0) && (!f.open || i.storeOpen));
    if (sort === 'low') list.sort((a, b) => priceOf(a) - priceOf(b));
    if (sort === 'high') list.sort((a, b) => priceOf(b) - priceOf(a));
    if (sort === 'off') list.sort((a, b) => offOf(b) - offOf(a));
    return list;
  }, [res, f, sort]);
  const filtering = !!(f.min || f.max || f.sale || f.open);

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
        <div className="mt-5 space-y-6">
          {res.stores.length > 0 && (
            <section aria-labelledby="stores-h" className="rounded-2xl bg-white p-4">
              <h2 id="stores-h" className="font-bold">Stores <span className="text-sm font-normal text-slate">{res.stores.length}</span></h2>
              <ul className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
                {res.stores.map((s) => (
                  <li key={s.id} className="shrink-0">
                    <Link href={`/store/${s.id}`} className="flex items-center gap-2.5 rounded-full border border-line py-1.5 pl-1.5 pr-4 hover:border-brand">
                      {s.logoUrl
                        ? <img src={s.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" loading="lazy" />
                        : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-bg text-slate"><IconStore className="h-4 w-4" /></span>}
                      <span className="text-sm font-semibold">{s.name}</span>
                      {!s.isOpen && <span className="text-xs text-slate">Closed</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
            <aside className="hidden h-fit rounded-2xl bg-white p-4 lg:block" aria-label="Filters"><Filters f={f} set={setFilter} count={items.length} /></aside>
            <section aria-labelledby="items-h">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 id="items-h" className="mr-auto font-bold">Items <span className="text-sm font-normal text-slate">{items.length}{filtering ? ` of ${res.items.length}` : ''}</span></h2>
                <button className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold lg:hidden ${filtering ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>Filters{filtering ? ' on' : ''}</button>
                <label className="flex items-center gap-2 text-sm"><span className="text-slate">Sort</span>
                  <select className="rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    {SORTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </label>
              </div>
              {showFilters && <div className="mb-4 rounded-2xl bg-white p-4 lg:hidden"><Filters f={f} set={setFilter} count={items.length} /></div>}
              {items.length
                ? <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4 xl:grid-cols-5">{items.map((i) => <li key={i.id}><ProductCard p={i} /></li>)}</ul>
                : <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate">{filtering ? <>No items match these filters. <button className="font-semibold text-brand-text underline" onClick={() => setF({ min: '', max: '', sale: false, open: false })}>Clear filters</button></> : 'No items match.'}</p>}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto mt-6 flex max-w-lg flex-col items-center rounded-2xl bg-white px-6 py-12 text-center">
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
