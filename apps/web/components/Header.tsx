'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, setTokens } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useLocation, useMe } from '@/lib/hooks';

type PublicSettings = { business: { name: string; logoUrl: string; primaryColor: string } };

export default function Header() {
  const { me } = useMe();
  const cart = useCart();
  const loc = useLocation();
  const [biz, setBiz] = useState<PublicSettings['business'] | null>(null);

  useEffect(() => {
    api<PublicSettings>('/settings/public')
      .then((s) => {
        setBiz(s.business);
        if (s.business.primaryColor) document.documentElement.style.setProperty('--brand', s.business.primaryColor);
        document.title = s.business.name;
      })
      .catch(() => undefined);
  }, []);

  const count = cart?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0;

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-lg font-extrabold" style={{ color: 'var(--brand)' }}>
          {biz?.logoUrl ? <img src={biz.logoUrl} alt="" className="h-8 w-8 rounded" /> : null}
          {biz?.name ?? 'Xaritoo'}
        </Link>
        {loc && (
          <Link href="/shop?pick=1" className="hidden truncate text-sm text-stone-600 hover:underline sm:block">
            📍 {loc.line}
          </Link>
        )}
        <nav className="ml-auto flex items-center gap-3 text-sm">
          <Link href="/shop" className="hidden font-semibold hover:underline sm:inline">Order now</Link>
          <Link href="/parcel" className="hover:underline">Send parcel</Link>
          {me && <Link href="/orders" className="hover:underline">Orders</Link>}
          {me && <Link href="/wallet" className="hover:underline">Wallet</Link>}
          {me?.role === 'vendor' && <Link href="/vendor" className="font-semibold hover:underline">My store</Link>}
          {me?.role === 'rider' && <Link href="/rider" className="font-semibold hover:underline">Rider</Link>}
          {me?.role === 'admin' && <Link href="/admin" className="font-semibold hover:underline">Admin</Link>}
          <Link href="/checkout" className="btn-ghost">🛒 {count}</Link>
          {me ? (
            <button className="text-stone-500 hover:underline" onClick={() => setTokens(null)}>Log out</button>
          ) : (
            <Link href="/login" className="btn-primary">Log in</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
