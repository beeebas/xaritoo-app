'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { IconRepeat } from './icons';
import { api } from '@/lib/api';
import { reorder } from '@/lib/reorder';

/** Puts a past order back in the cart at today's prices and opens the cart. */
export default function OrderAgain({ orderId, compact }: { orderId: number; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const go = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    setMsg('');
    try {
      const o = await api<{ storeId: number | null; items: { itemId: number; name: string; variation: string | null; addons: { name: string; price: number }[]; quantity: number }[] }>(`/orders/${orderId}`);
      const r = await reorder(o);
      const only = `stores=${o.storeId}`;
      const notes = [r.missing.length ? `Not available now: ${r.missing.join(', ')}` : '', r.storeOpen ? '' : 'The store is closed right now'].filter(Boolean).join('. ');
      router.push(notes ? `/checkout?${only}&note=${encodeURIComponent(notes)}` : `/checkout?${only}`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not add these items');
      setBusy(false);
    }
  };
  return (
    <span className="inline-flex flex-col items-end">
      <button type="button" onClick={go} disabled={busy}
        className={compact ? 'inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-sm font-semibold hover:border-ink' : 'btn-primary inline-flex items-center gap-2 px-5'}>
        <IconRepeat className="h-4 w-4" />{busy ? 'Adding…' : 'Order again'}
      </button>
      {msg && <span className="mt-1 text-xs text-crimson" role="alert">{msg}</span>}
    </span>
  );
}
