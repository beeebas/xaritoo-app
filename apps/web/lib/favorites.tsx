'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { IconHeart } from '@/components/icons';
import { api, getTokens } from './api';

type Ids = { stores: Set<number>; items: Set<number> };
let ids: Ids | null = null;
let loading: Promise<void> | null = null;
const EVT = 'favorites-changed';

function load() {
  if (!getTokens()) { ids = { stores: new Set(), items: new Set() }; return Promise.resolve(); }
  loading ??= api<{ stores: number[]; items: number[] }>('/me/favorites/ids')
    .then((r) => { ids = { stores: new Set(r.stores), items: new Set(r.items) }; })
    .catch(() => { ids = { stores: new Set(), items: new Set() }; })
    .finally(() => { loading = null; window.dispatchEvent(new Event(EVT)); });
  return loading;
}

/** Saved state of one store or item, shared by every heart on the page. */
export function useFavorite(kind: 'store' | 'item', id: number) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const sync = () => setSaved(!!ids && (kind === 'store' ? ids.stores : ids.items).has(id));
    const reset = () => { ids = null; load(); };
    window.addEventListener(EVT, sync);
    window.addEventListener('auth-changed', reset);
    if (ids) sync(); else load();
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener('auth-changed', reset); };
  }, [kind, id]);
  return saved;
}

async function toggle(kind: 'store' | 'item', id: number, next: boolean) {
  if (!ids) await load();
  const set = kind === 'store' ? ids!.stores : ids!.items;
  if (next) set.add(id); else set.delete(id);
  window.dispatchEvent(new Event(EVT));
  try {
    await api(`/me/favorites/${kind}/${id}`, { method: next ? 'PUT' : 'DELETE' });
  } catch {
    if (next) set.delete(id); else set.add(id); // put it back if the server said no
    window.dispatchEvent(new Event(EVT));
  }
}

/**
 * Heart button. Works inside a card link: it never opens the card.
 * Signed-out visitors are sent to log in and brought back.
 */
export function HeartButton({ kind, id, name, className = '', size = 'md' }: { kind: 'store' | 'item'; id: number; name: string; className?: string; size?: 'sm' | 'md' }) {
  const saved = useFavorite(kind, id);
  const router = useRouter();
  const [pop, setPop] = useState(false);
  const dim = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      title={saved ? 'Saved' : 'Save'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!getTokens()) { router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`); return; }
        setPop(true);
        setTimeout(() => setPop(false), 250);
        toggle(kind, id, !saved);
      }}
      className={`flex ${dim} items-center justify-center rounded-full bg-white/95 shadow-[0_2px_8px_rgba(16,40,74,.15)] transition-transform ${pop ? 'scale-125' : 'active:scale-90'} ${className}`}
    >
      <IconHeart filled={saved} className={`${size === 'sm' ? 'h-[18px] w-[18px]' : 'h-5 w-5'} ${saved ? 'text-crimson' : 'text-ink'}`} />
    </button>
  );
}
