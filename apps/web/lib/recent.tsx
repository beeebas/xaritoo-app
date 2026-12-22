'use client';

import { useEffect, useState } from 'react';
import type { ProductHit } from '@/components/ProductCard';

const KEY = 'xr.viewed.v1';

export function readViewed(): ProductHit[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

/** Remembers a product page visit on this phone or computer (last 20, newest first). Nothing is sent anywhere. */
export function TrackView({ item }: { item: ProductHit }) {
  useEffect(() => {
    try {
      const list = [item, ...readViewed().filter((x) => x.id !== item.id)].slice(0, 20);
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch { /* private mode */ }
  }, [item]);
  return null;
}

export function useViewed() {
  const [list, setList] = useState<ProductHit[]>([]);
  useEffect(() => { setList(readViewed()); }, []);
  return list;
}

export function clearViewed() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
