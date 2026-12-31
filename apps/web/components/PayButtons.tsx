'use client';

import { useApi } from '@/lib/hooks';

const LABEL = { esewa: 'eSewa', khalti: 'Khalti' } as const;
type Gateway = keyof typeof LABEL;

/** Buttons for the online payment methods that are switched on, or a plain note when none is. */
export default function PayButtons({ prefix = '', disabled, none, onPick }: { prefix?: string; disabled?: boolean; none: string; onPick: (g: Gateway) => void }) {
  const { data } = useApi<{ paymentMethods: string[] }>('/settings/public');
  if (!data) return null;
  const on = (['esewa', 'khalti'] as const).filter((g) => data.paymentMethods.includes(g));
  if (!on.length) return <p className="text-sm text-slate">{none}</p>;
  return <div className="flex gap-2">{on.map((g) => <button key={g} type="button" className="btn-primary" disabled={disabled} onClick={() => onPick(g)}>{prefix}{LABEL[g]}</button>)}</div>;
}
