'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { ErrorNote, Spinner, LoginRequired } from '@/components/ui';
import { api } from '@/lib/api';
import { useApi, useMe } from '@/lib/hooks';
import { dateTime, money, paymentLine, STATUS_LABEL } from '@/lib/format';

type Detail = {
  id: number; code: string; type: string; status: string; paymentMethod: string; paymentStatus: string; createdAt: string;
  subtotal: number; packagingFee: number; deliveryFee: number; discount: number; tip: number; vat: number; total: number; couponCode: string | null;
  dropLine: string; storeId: number | null; scheduledFor?: string | null;
  items: { id: number; name: string; variation: string | null; addons: { name: string; price: number }[]; quantity: number; unitPrice: number; lineTotal: number }[];
};
type Biz = { name: string; address: string; supportPhone: string; supportEmail: string };

/** A printable receipt for one order. Use the browser's Print to save it as a PDF. */
export default function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { me, loading } = useMe();
  const { data, error } = useApi<Detail>(me ? `/orders/${id}` : null, [me?.id]);
  const [biz, setBiz] = useState<Biz | null>(null);
  const [store, setStore] = useState<{ name: string; address: string } | null>(null);
  useEffect(() => { api<{ business: Biz }>('/settings/public').then((s) => setBiz(s.business)).catch(() => undefined); }, []);
  useEffect(() => { if (data?.storeId) api<{ name: string; address: string }>(`/stores/${data.storeId}`).then(setStore).catch(() => undefined); }, [data?.storeId]);
  if (!loading && !me) return <LoginRequired title="Receipt" text="Log in with the account you ordered with to see this order." next={`/orders/${id}`} />;
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between ${strong ? 'border-t border-ink pt-2 text-base font-bold' : ''}`}><span>{label}</span><span className="tabular-nums">{value}</span></div>
  );

  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-4 flex items-center justify-between">
        <Link href={`/orders/${data.id}`} className="text-sm font-semibold text-brand-text hover:underline">Back to order</Link>
        <button className="btn-primary px-5" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <article className="rounded-2xl bg-white p-8 text-[14px] print:rounded-none print:p-0">
        <div className="flex items-start justify-between gap-6 border-b border-line pb-5">
          <div>
            <div className="text-xl font-bold">{biz?.name ?? 'Xaritoo'}</div>
            {biz?.address && <div className="text-slate">{biz.address}</div>}
            {(biz?.supportPhone || biz?.supportEmail) && <div className="text-slate">{[biz?.supportPhone, biz?.supportEmail].filter(Boolean).join(', ')}</div>}
          </div>
          <div className="text-right">
            <h1 className="text-lg font-bold">Receipt</h1>
            <div className="font-mono">{data.code}</div>
            <div className="text-slate">{dateTime(data.createdAt)}</div>
          </div>
        </div>
        <section className="grid gap-4 border-b border-line py-5 sm:grid-cols-2">
          {store && <div><div className="text-xs font-semibold text-slate">Sold by</div><div className="font-semibold">{store.name}</div><div className="text-slate">{store.address}</div></div>}
          <div><div className="text-xs font-semibold text-slate">{data.scheduledFor ? 'Visit address' : 'Delivered to'}</div><div>{data.dropLine}</div></div>
        </section>
        <table className="mt-4 w-full">
          <thead><tr className="border-b border-line text-left text-xs text-slate"><th className="py-2 font-semibold">Item</th><th className="py-2 text-right font-semibold">Qty</th><th className="py-2 text-right font-semibold">Price</th><th className="py-2 text-right font-semibold">Amount</th></tr></thead>
          <tbody>
            {data.items.map((i) => (
              <tr key={i.id} className="border-b border-line/60 align-top">
                <td className="py-2">{i.name}{i.variation ? ` (${i.variation})` : ''}{i.addons?.length ? <div className="text-xs text-slate">+ {i.addons.map((a) => a.name).join(', ')}</div> : null}</td>
                <td className="py-2 text-right tabular-nums">{i.quantity}</td>
                <td className="py-2 text-right tabular-nums">{money(i.unitPrice)}</td>
                <td className="py-2 text-right tabular-nums">{money(i.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto mt-4 max-w-xs space-y-1">
          {row('Items', money(data.subtotal))}
          {data.packagingFee > 0 && row('Packaging', money(data.packagingFee))}
          {data.deliveryFee > 0 && row('Delivery', money(data.deliveryFee))}
          {data.tip > 0 && row('Rider tip', money(data.tip))}
          {data.discount > 0 && row(`Discount${data.couponCode ? ` (${data.couponCode})` : ''}`, `−${money(data.discount)}`)}
          {row('Total', money(data.total), true)}
          <div className="text-xs text-slate">Prices include VAT of {money(data.vat)}.</div>
        </div>
        <p className="mt-6 border-t border-line pt-4 text-xs text-slate">
          {paymentLine(data.paymentMethod, data.paymentStatus)}. Order status: {STATUS_LABEL[data.status] ?? data.status}. Thank you for ordering with {biz?.name ?? 'Xaritoo'}.
        </p>
      </article>
    </div>
  );
}
