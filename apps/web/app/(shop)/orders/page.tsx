'use client';

import Link from 'next/link';
import { Empty, ErrorNote, PageTitle, Spinner, Status } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { dateTime, money } from '@/lib/format';

type Order = { id: number; code: string; type: string; status: string; total: number; createdAt: string; dropLine: string };

export default function OrdersPage() {
  const { data, error } = useApi<Order[]>('/orders');
  if (error) return <ErrorNote error={error} />;
  if (!data) return <Spinner />;
  return (
    <>
      <PageTitle>My orders</PageTitle>
      {!data.length ? <Empty>No orders yet.</Empty> : (
        <div className="space-y-3">
          {data.map((o) => (
            <Link key={o.id} href={`/orders/${o.id}`} className="card flex items-center justify-between hover:border-stone-400">
              <div>
                <div className="font-semibold">{o.type === 'parcel' ? 'Parcel' : 'Order'} {o.code}</div>
                <div className="text-xs text-stone-500">{dateTime(o.createdAt)} · {o.dropLine}</div>
              </div>
              <div className="text-right"><Status value={o.status} /><div className="mt-1 text-sm font-semibold">{money(o.total)}</div></div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
