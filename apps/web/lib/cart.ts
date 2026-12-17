'use client';

import { useEffect, useState } from 'react';

export type CartLine = { key: string; itemId: number; name: string; unitPrice: number; quantity: number; variation?: string; addons?: string[] };
export type Cart = { storeId: number; storeName: string; lines: CartLine[] } | null;
const KEY = 'sa_cart';

export function readCart(): Cart {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}
export function writeCart(c: Cart) {
  if (c && c.lines.length) localStorage.setItem(KEY, JSON.stringify(c));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event('cart-changed'));
}

/** Adds a line. A cart holds one store at a time; adding from another store starts a new cart. */
export function addToCart(store: { id: number; name: string }, line: Omit<CartLine, 'key' | 'quantity'>) {
  let c = readCart();
  if (!c || c.storeId !== store.id) c = { storeId: store.id, storeName: store.name, lines: [] };
  const key = `${line.itemId}|${line.variation ?? ''}|${(line.addons ?? []).sort().join(',')}`;
  const existing = c.lines.find((l) => l.key === key);
  if (existing) existing.quantity += 1;
  else c.lines.push({ ...line, key, quantity: 1 });
  writeCart(c);
}

export function setQty(key: string, qty: number) {
  const c = readCart();
  if (!c) return;
  c.lines = c.lines.map((l) => (l.key === key ? { ...l, quantity: qty } : l)).filter((l) => l.quantity > 0);
  writeCart(c);
}

export function useCart() {
  const [cart, setCart] = useState<Cart>(null);
  useEffect(() => {
    setCart(readCart());
    const h = () => setCart(readCart());
    window.addEventListener('cart-changed', h);
    return () => window.removeEventListener('cart-changed', h);
  }, []);
  return cart;
}
