/** Paisa to "Rs 1,234" (or 1,234.50). */
export function money(paisa: number | null | undefined, currency = 'NPR'): string {
  const v = (paisa ?? 0) / 100;
  const s = v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return currency === 'NPR' ? `Rs ${s}` : `${currency} ${s}`;
}

/** Rupees typed by a person to paisa. */
export const toPaisa = (rupees: string | number) => Math.round(Number(rupees || 0) * 100);
export const toRupees = (paisa: number | null | undefined) => ((paisa ?? 0) / 100).toString();
/** Basis points to percent and back. */
export const bpToPct = (bp: number | null | undefined) => ((bp ?? 0) / 100).toString();
export const pctToBp = (pct: string | number) => Math.round(Number(pct || 0) * 100);

export const dateTime = (s: string) =>
  new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export const STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Waiting for payment',
  placed: 'Placed',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  picked_up: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
};

export const STATUS_COLOR: Record<string, string> = {
  pending_payment: 'bg-amber-100 text-amber-800',
  placed: 'bg-sky-100 text-sky-800',
  accepted: 'bg-indigo-100 text-indigo-800',
  preparing: 'bg-indigo-100 text-indigo-800',
  ready: 'bg-violet-100 text-violet-800',
  picked_up: 'bg-blue-100 text-blue-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-stone-200 text-stone-700',
  rejected: 'bg-red-100 text-red-800',
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  suspended: 'bg-red-100 text-red-800',
};

const PAY: Record<string, string> = { cod: 'Cash on delivery', wallet: 'Wallet', esewa: 'eSewa', khalti: 'Khalti' };
/** "Cash on delivery, not paid yet" / "eSewa, paid". */
export function paymentLine(method: string, status: string) {
  const m = PAY[method] ?? method;
  if (status === 'paid') return `${m}, paid`;
  if (status === 'refunded') return `${m}, refunded`;
  return method === 'cod' ? `${m}, collect at the door` : `${m}, not paid yet`;
}

/** "just now", "4 min", "1 h 12 min". */
export function ago(iso: string, now = Date.now()) {
  const min = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** A smaller copy of a product photo where the host supports it (Unsplash's w= size); other URLs pass through. Empty for no photo. */
export function thumb(url: string | null | undefined, width: number) {
  if (!url) return '';
  return url.includes('w=800') ? url.replace('w=800', `w=${width}`) : url;
}

/** Price text for an item. 0 means the business confirms the price in the order chat. */
export function priceText(price: number, details?: { durationMin?: number } | null) {
  if (price > 0) return money(price);
  const d = details?.durationMin ?? 0;
  return d >= 720 ? 'Rate in chat' : d > 0 ? 'Price after visit' : 'Price in chat';
}
