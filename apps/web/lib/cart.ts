'use client';

import { useEffect, useState } from 'react';

export type CartLine = { key: string; itemId: number; name: string; unitPrice: number; quantity: number; variation?: string; addons?: string[]; imageUrl?: string | null; listPrice?: number };
/** Items from one store. The cart can hold several of these at once. */
export type Bag = { storeId: number; storeName: string; lines: CartLine[] };

const KEY = 'xr_cart_v2';
const OLD_KEY = 'sa_cart';

export function readBags(): Bag[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return (JSON.parse(raw) as Bag[]).filter((b) => b && b.lines?.length);
    // Carts saved before multi-store carts held a single store.
    const old = JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null') as Bag | null;
    if (old?.lines?.length) {
      localStorage.setItem(KEY, JSON.stringify([old]));
      localStorage.removeItem(OLD_KEY);
      return [old];
    }
  } catch { /* broken storage: start empty */ }
  return [];
}

function save(bags: Bag[]) {
  const kept = bags.filter((b) => b.lines.length);
  if (kept.length) localStorage.setItem(KEY, JSON.stringify(kept));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event('cart-changed'));
}

const lineKey = (l: { itemId: number; variation?: string; addons?: string[] }) => `${l.itemId}|${l.variation ?? ''}|${[...(l.addons ?? [])].sort().join(',')}`;

/** Adds one of a line to its store's bag, keeping other stores' items. */
export function addToCart(store: { id: number; name: string }, line: Omit<CartLine, 'key' | 'quantity'>) {
  const bags = readBags();
  let bag = bags.find((b) => b.storeId === store.id);
  if (!bag) { bag = { storeId: store.id, storeName: store.name, lines: [] }; bags.push(bag); }
  const key = lineKey(line);
  const existing = bag.lines.find((l) => l.key === key);
  if (existing) existing.quantity += 1;
  else bag.lines.push({ ...line, key, quantity: 1 });
  save(bags);
}

export function setQty(storeId: number, key: string, qty: number) {
  const bags = readBags();
  const bag = bags.find((b) => b.storeId === storeId);
  if (!bag) return;
  bag.lines = bag.lines.map((l) => (l.key === key ? { ...l, quantity: qty } : l)).filter((l) => l.quantity > 0);
  save(bags);
}

/** Replaces one store's bag (used by Order again). */
export function putBag(bag: Bag) {
  save([...readBags().filter((b) => b.storeId !== bag.storeId), bag]);
}

/** Removes the bags of stores that were just ordered from. */
export function removeBags(storeIds: number[]) {
  save(readBags().filter((b) => !storeIds.includes(b.storeId)));
}

export function useBags() {
  const [bags, setBags] = useState<Bag[]>([]);
  useEffect(() => {
    setBags(readBags());
    const h = () => setBags(readBags());
    window.addEventListener('cart-changed', h);
    window.addEventListener('storage', h);
    return () => { window.removeEventListener('cart-changed', h); window.removeEventListener('storage', h); };
  }, []);
  return bags;
}

export const bagCount = (bags: Bag[]) => bags.reduce((n, b) => n + b.lines.reduce((m, l) => m + l.quantity, 0), 0);
export const bagSubtotal = (b: Bag) => b.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
