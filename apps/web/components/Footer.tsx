'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Mark } from './icons';

type Biz = { name: string; supportPhone: string; supportEmail: string; address: string };

export default function Footer() {
  const [biz, setBiz] = useState<Biz | null>(null);
  useEffect(() => {
    api<{ business: Biz }>('/settings/public').then((s) => setBiz(s.business)).catch(() => undefined);
  }, []);
  const name = biz?.name ?? 'Xaritoo';
  return (
    <footer className="mt-20 bg-ink text-white/80">
      <div className="dhaka" />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <div className="flex items-center gap-2">
            <Mark className="h-8 w-8" />
            <span className="text-xl font-extrabold text-white">{name}</span>
          </div>
          <p className="mt-4 max-w-sm leading-relaxed">
            Food, groceries, shopping and parcels, delivered by riders who live in your city.
          </p>
          <p className="deva mt-3 text-base text-white/60">तपाईंको शहर, तपाईंको ढोका</p>
          {biz?.address && <p className="mt-3 text-white/60">{biz.address}</p>}
        </div>
        <div className="space-y-3">
          <div className="font-semibold text-white">For customers</div>
          <Link className="block hover:text-white" href="/shop">Order food and groceries</Link>
          <Link className="block hover:text-white" href="/parcel">Send a parcel</Link>
          <Link className="block hover:text-white" href="/orders">Track an order</Link>
        </div>
        <div className="space-y-3">
          <div className="font-semibold text-white">Work with us</div>
          <Link className="block hover:text-white" href="/vendor">List your store</Link>
          <Link className="block hover:text-white" href="/rider">Ride and earn</Link>
          {biz?.supportPhone && <a className="block hover:text-white" href={`tel:${biz.supportPhone}`}>Call {biz.supportPhone}</a>}
          {biz?.supportEmail && <a className="block hover:text-white" href={`mailto:${biz.supportEmail}`}>{biz.supportEmail}</a>}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-5 text-xs text-white/50">
          <span>© {new Date().getFullYear()} {name}</span>
          <span>Made in Nepal</span>
        </div>
      </div>
    </footer>
  );
}
