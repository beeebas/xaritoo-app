'use client';

import { api } from './api';
import { writeCart, type CartLine } from './cart';

type PastLine = { itemId: number; name: string; variation: string | null; addons: { name: string; price: number }[]; quantity: number };
type StoreItem = { id: number; name: string; price: number; discountPrice: number | null; stock: number | null; variations: { name: string; price: number }[]; addons: { name: string; price: number }[] };
type StoreNow = { id: number; name: string; isOpen: boolean; items: StoreItem[] };

/**
 * Fills the cart with a past order at today's prices. Items no longer sold, or options that
 * changed, are left out and reported, so nothing is ordered by surprise.
 */
export async function reorder(order: { storeId: number | null; items: PastLine[] }) {
  if (!order.storeId) throw new Error('Parcels cannot be ordered again');
  const store = await api<StoreNow>(`/stores/${order.storeId}`);
  const byId = new Map(store.items.map((i) => [i.id, i]));
  const lines: CartLine[] = [];
  const missing: string[] = [];
  for (const l of order.items) {
    const it = byId.get(l.itemId);
    const variation = l.variation && it?.variations.find((v) => v.name === l.variation);
    const addons = (l.addons ?? []).map((a) => it?.addons.find((x) => x.name === a.name));
    if (!it || (l.variation && !variation) || addons.some((a) => !a) || (it.stock !== null && it.stock <= 0)) {
      missing.push(l.name);
      continue;
    }
    const base = variation ? variation.price : it.discountPrice ?? it.price;
    const unitPrice = base + addons.reduce((s, a) => s + a!.price, 0);
    const names = addons.map((a) => a!.name);
    lines.push({
      key: `${it.id}|${l.variation ?? ''}|${[...names].sort().join(',')}`,
      itemId: it.id, name: it.name + (l.variation ? ` (${l.variation})` : ''), unitPrice,
      quantity: it.stock !== null ? Math.min(l.quantity, it.stock) : l.quantity,
      ...(l.variation ? { variation: l.variation } : {}), ...(names.length ? { addons: names } : {}),
    });
  }
  if (!lines.length) throw new Error('None of these items are available right now');
  writeCart({ storeId: store.id, storeName: store.name, lines });
  return { missing, storeOpen: store.isOpen };
}
