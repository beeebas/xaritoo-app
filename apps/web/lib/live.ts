'use client';

import { useEffect, useState } from 'react';
import { api } from './api';
import { useLocation } from './hooks';
import type { PublicModule } from './content';
import type { StoreCard } from './types';

/** Marks "could not be loaded", which counts every service as open. */
const NONE_KNOWN: StoreCard[] = [];
const cache = new Map<string, Promise<StoreCard[]>>();

/** Stores that deliver to the customer's city. One request per city, shared by the menu and the home page. */
export function useNearbyStores() {
  const loc = useLocation();
  const [stores, setStores] = useState<StoreCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!loc) return;
    let on = true;
    const key = `${loc.lat},${loc.lng}`;
    if (!cache.has(key)) {
      const p = api<StoreCard[]>(`/stores?lat=${loc.lat}&lng=${loc.lng}`);
      p.catch(() => cache.delete(key));
      cache.set(key, p);
    }
    cache.get(key)!.then((r) => { if (on) setStores(r); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [loc]);
  return failed ? NONE_KNOWN : stores;
}

/**
 * Splits services into those a customer can use here now and those still waiting for a first store.
 * Until the stores are known, everything counts as open, so nothing vanishes if the request fails.
 */
export function splitModules<M extends Pick<PublicModule, 'id' | 'kind'> & { active?: boolean }>(mods: M[], stores: StoreCard[] | null) {
  const has = new Set((stores ?? []).map((s) => s.moduleId));
  const open = (m: M) => m.active !== false && (m.kind === 'parcel' || !stores || stores === NONE_KNOWN || has.has(m.id));
  return { open: mods.filter(open), waiting: mods.filter((m) => !open(m)) };
}
