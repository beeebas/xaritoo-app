'use client';

import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ErrorNote, Spinner } from '@/components/ui';
import { api } from '@/lib/api';

function Return() {
  const params = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const gw = params.get('gw');
    const saved = JSON.parse(sessionStorage.getItem('sa_pay') ?? '{}') as { purpose?: string; orderId?: number };
    const goOn = (r: { orderId: number | null; purpose: string }) =>
      router.replace(r.purpose === 'order' && r.orderId ? `/orders/${r.orderId}` : '/wallet');
    if (params.get('failed') || params.get('status') === 'User canceled') {
      setError('Payment was cancelled or failed. You can try again.');
      return;
    }
    const run = async () => {
      if (gw === 'esewa') return goOn(await api('/payments/esewa/verify', { body: { data: params.get('data') } }));
      if (gw === 'khalti') return goOn(await api('/payments/khalti/verify', { body: { pidx: params.get('pidx') } }));
      throw new Error('Unknown payment response');
    };
    run().catch((e) => setError(e.message));
    void saved;
  }, [params, router]);

  if (error) {
    const saved = typeof window !== 'undefined' ? JSON.parse(sessionStorage.getItem('sa_pay') ?? '{}') : {};
    return (
      <div className="mx-auto max-w-md space-y-3">
        <ErrorNote error={error} />
        {saved.orderId ? <Link className="btn-primary" href={`/orders/${saved.orderId}`}>Back to order</Link> : <Link className="btn-primary" href="/wallet">Back to wallet</Link>}
      </div>
    );
  }
  return <Spinner />;
}

export default function PaymentReturn() {
  return <Suspense><Return /></Suspense>;
}
