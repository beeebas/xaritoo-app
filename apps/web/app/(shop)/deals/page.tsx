'use client';

import { PageHead, TINT } from '@/components/Ridge';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import ProductCard, { ProductCardSkeleton, ProductHit } from '@/components/ProductCard';
import { Empty } from '@/components/ui';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { useLocation } from '@/lib/hooks';

type Deal = ProductHit & { percentOff: number };
type Coupon = {
  code: string; title: string | null; type: 'percent' | 'flat'; value: number; maxDiscount: number | null;
  minOrder: number; firstOrderOnly: boolean; endsAt: string | null; module: string | null;
};

function couponLine(c: Coupon) {
  const off = c.type === 'percent' ? `${c.value / 100}% off` : `${money(c.value)} off`;
  const parts = [off];
  if (c.maxDiscount) parts.push(`up to ${money(c.maxDiscount)}`);
  if (c.minOrder) parts.push(`on orders over ${money(c.minOrder)}`);
  return parts.join(' ');
}

function CouponCard({ c }: { c: Coupon }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(c.code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  return (
    <li className="flex items-stretch overflow-hidden rounded-xl border border-dashed border-brand bg-white">
      <div className="flex-1 p-4">
        <div className="font-bold">{c.title || couponLine(c)}</div>
        <p className="mt-0.5 text-sm text-slate">
          {c.title ? `${couponLine(c)}. ` : ''}
          {c.module ? `${c.module} only. ` : ''}
          {c.firstOrderOnly ? 'First order only. ' : ''}
          {c.endsAt ? `Ends ${new Date(c.endsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}.` : ''}
        </p>
      </div>
      <button onClick={copy} className="flex w-28 shrink-0 flex-col items-center justify-center border-l border-dashed border-brand bg-brand-soft px-2 text-center" aria-label={`Copy code ${c.code}`}>
        <span className="font-mono text-[15px] font-bold tracking-wider">{c.code}</span>
        <span className="text-xs font-semibold text-brand-text" aria-live="polite">{copied ? 'Copied' : 'Tap to copy'}</span>
      </button>
    </li>
  );
}

export default function DealsPage() {
  const loc = useLocation();
  const [data, setData] = useState<{ items: Deal[]; coupons: Coupon[] } | null>(null);
  const [min, setMin] = useState(0);
  useEffect(() => {
    if (!loc) return;
    api<{ items: Deal[]; coupons: Coupon[] }>(`/deals?lat=${loc.lat}&lng=${loc.lng}`).then(setData).catch(() => setData({ items: [], coupons: [] }));
  }, [loc]);
  const shown = useMemo(() => data?.items.filter((d) => d.percentOff >= min) ?? null, [data, min]);

  return (
    <div className="white-page space-y-8 py-2">
      <PageHead title="Deals near you" text="Price cuts from stores in your city, biggest saving first." tint={TINT.apricot}>
        {data && data.items.length > 0 && (
          <ul className="flex flex-wrap gap-2 text-sm">
            <li className="rounded-full bg-white px-3.5 py-1.5"><b>{data.items.length}</b> items on sale</li>
            <li className="rounded-full bg-white px-3.5 py-1.5">Up to <b className="text-crimson">{Math.max(...data.items.map((d) => d.percentOff))}% off</b></li>
            {!!data.coupons.length && <li className="rounded-full bg-white px-3.5 py-1.5"><b>{data.coupons.length}</b> checkout {data.coupons.length === 1 ? 'code' : 'codes'}</li>}
          </ul>
        )}
      </PageHead>

      {!!data?.coupons.length && (
        <section aria-labelledby="codes">
          <h2 id="codes" className="display mb-4 text-[30px]">Codes to use at checkout</h2>
          <ul className="grid gap-3 md:grid-cols-2">{data.coupons.map((c) => <CouponCard key={c.code} c={c} />)}</ul>
        </section>
      )}

      <section aria-labelledby="items">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="items" className="display text-[30px]">Discounted items</h2>
          <div className="flex gap-2" role="group" aria-label="Minimum discount">
            {[0, 10, 20, 30].map((n) => (
              <button key={n} onClick={() => setMin(n)} aria-pressed={min === n}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${min === n ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-ink'}`}>
                {n ? `${n}%+ off` : 'All'}
              </button>
            ))}
          </div>
        </div>
        {!shown ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-5 lg:gap-y-9">{Array.from({ length: 12 }, (_, k) => <li key={k}><ProductCardSkeleton /></li>)}</ul>
        ) : !shown.length ? (
          <Empty>No discounts {min ? `of ${min}% or more ` : ''}near you right now. <Link className="link" href="/shop">Browse stores</Link></Empty>
        ) : (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-5 lg:gap-y-9">{shown.map((p) => <li key={p.id}><ProductCard p={p} deal /></li>)}</ul>
        )}
      </section>
    </div>
  );
}
