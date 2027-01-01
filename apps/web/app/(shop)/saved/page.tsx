'use client';

import { PageHead, TINT } from '@/components/Ridge';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ProductCard, { ProductHit } from '@/components/ProductCard';
import StoreCard from '@/components/StoreCard';
import { ErrorNote, Spinner } from '@/components/ui';
import { IconHeart } from '@/components/icons';
import { useApi, useMe } from '@/lib/hooks';
import type { StoreCard as Store } from '@/lib/types';

type Saved = { stores: (Omit<Store, 'distanceKm' | 'deliveryFee' | 'etaMinutes' | 'deliverable'> & { rating: number | null })[]; items: ProductHit[] };

export default function SavedPage() {
  const router = useRouter();
  const { me, loading } = useMe();
  const [tab, setTab] = useState<'items' | 'stores'>('items');
  const { data, error } = useApi<Saved>(me ? '/me/favorites' : null, [me?.id]);
  useEffect(() => { if (!loading && !me) router.replace('/login?next=/saved'); }, [loading, me, router]);
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;
  const counts = { items: data.items.length, stores: data.stores.length };

  return (
    <div className="white-page space-y-8 py-2">
      <PageHead title="Saved" text="Things you tapped the heart on, ready for next time." tint={TINT.rose}>
        <div className="flex gap-2" role="tablist">
          {(['items', 'stores'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? 'bg-ink text-white' : 'bg-white text-ink'}`}>
              {t === 'items' ? 'Items' : 'Stores'} <span className="tabular-nums opacity-70">{counts[t]}</span>
            </button>
          ))}
        </div>
      </PageHead>
      {!counts[tab] ? (
        <div className="rounded-2xl bg-white p-8 text-center">
          <IconHeart className="mx-auto h-10 w-10 text-crimson" />
          <p className="mt-3 text-lg font-semibold">Nothing saved yet</p>
          <p className="mt-1 text-slate">Tap the heart on any {tab === 'items' ? 'item' : 'store'} to keep it here for next time.</p>
          <Link href="/" className="btn-primary mt-5 px-6">Start browsing</Link>
        </div>
      ) : tab === 'items' ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-5 lg:gap-y-9">{data.items.map((p) => <li key={p.id}><ProductCard p={p} /></li>)}</ul>
      ) : (
        <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {data.stores.map((s) => <li key={s.id}><StoreCard s={s as unknown as Store} /></li>)}
        </ul>
      )}
    </div>
  );
}
