'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

type Biz = { name: string; supportPhone: string; supportEmail: string; address: string };

export default function Footer() {
  const [biz, setBiz] = useState<Biz | null>(null);
  useEffect(() => {
    api<{ business: Biz }>('/settings/public').then((s) => setBiz(s.business)).catch(() => undefined);
  }, []);
  const name = biz?.name ?? 'Xaritoo';
  return (
    <footer className="mt-16 border-t border-stone-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="text-lg font-extrabold" style={{ color: 'var(--brand)' }}>{name}</div>
          <p className="mt-2 max-w-sm text-stone-600">Food, groceries, shopping and parcels delivered by people from your own city.</p>
          {biz?.address && <p className="mt-2 text-stone-500">{biz.address}</p>}
        </div>
        <div className="space-y-2">
          <div className="font-semibold">Order</div>
          <Link className="block text-stone-600 hover:underline" href="/shop">Order now</Link>
          <Link className="block text-stone-600 hover:underline" href="/parcel">Send a parcel</Link>
          <Link className="block text-stone-600 hover:underline" href="/orders">Track my order</Link>
        </div>
        <div className="space-y-2">
          <div className="font-semibold">Work with us</div>
          <Link className="block text-stone-600 hover:underline" href="/vendor">List your store</Link>
          <Link className="block text-stone-600 hover:underline" href="/rider">Become a rider</Link>
          {biz?.supportPhone && <a className="block text-stone-600 hover:underline" href={`tel:${biz.supportPhone}`}>Call {biz.supportPhone}</a>}
          {biz?.supportEmail && <a className="block text-stone-600 hover:underline" href={`mailto:${biz.supportEmail}`}>{biz.supportEmail}</a>}
        </div>
      </div>
      <div className="border-t border-stone-100 py-4 text-center text-xs text-stone-500">© {new Date().getFullYear()} {name}. Made in Nepal.</div>
    </footer>
  );
}
