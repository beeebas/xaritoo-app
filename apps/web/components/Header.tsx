'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, setTokens } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useLocation, useMe } from '@/lib/hooks';
import { IconCart, IconPin, Mark } from './icons';

type PublicSettings = { business: { name: string; logoUrl: string; primaryColor: string } };

export default function Header() {
  const { me } = useMe();
  const cart = useCart();
  const loc = useLocation();
  const [biz, setBiz] = useState<PublicSettings['business'] | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api<PublicSettings>('/settings/public')
      .then((s) => {
        setBiz(s.business);
        if (s.business.primaryColor) document.documentElement.style.setProperty('--brand', s.business.primaryColor);
      })
      .catch(() => undefined);
  }, []);

  const count = cart?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0;
  const links = [
    { href: '/shop', label: 'Order', show: true },
    { href: '/parcel', label: 'Send a parcel', show: true },
    { href: '/orders', label: 'My orders', show: !!me },
    { href: '/wallet', label: 'Wallet', show: !!me },
    { href: '/vendor', label: 'My store', show: me?.role === 'vendor' },
    { href: '/rider', label: 'Rider app', show: me?.role === 'rider' },
    { href: '/admin', label: 'Admin', show: me?.role === 'admin' },
  ].filter((l) => l.show);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2" aria-label="Home">
          {biz?.logoUrl ? <img src={biz.logoUrl} alt="" className="h-8 w-8 rounded-lg" /> : <Mark className="h-8 w-8" />}
          <span className="text-xl font-extrabold tracking-tight text-ink">{biz?.name ?? 'Xaritoo'}</span>
        </Link>

        {loc && (
          <Link
            href="/shop?pick=1"
            className="ml-2 hidden max-w-[220px] items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-sm text-ink-soft hover:text-ink md:flex"
            title="Change delivery location"
          >
            <IconPin className="h-4 w-4 shrink-0 text-brand" />
            <span className="truncate">{loc.line}</span>
          </Link>
        )}

        <nav className="ml-auto hidden items-center gap-1 text-sm font-medium lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-3 py-2 text-ink-soft hover:bg-mist hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-2">
          <Link href="/checkout" className="relative flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white hover:border-ink" aria-label={`Basket, ${count} items`}>
            <IconCart className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{count}</span>
            )}
          </Link>
          {me ? (
            <button className="hidden rounded-full px-3 py-2 text-sm text-ink-soft hover:bg-mist sm:block" onClick={() => setTokens(null)}>Log out</button>
          ) : (
            <Link href="/login" className="btn-ink">Log in</Link>
          )}
          <button
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line lg:hidden"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h10" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-line bg-white px-4 py-2 lg:hidden">
          {loc && (
            <Link href="/shop?pick=1" onClick={() => setOpen(false)} className="flex items-center gap-2 py-3 text-sm text-ink-soft">
              <IconPin className="h-4 w-4 text-brand" /> Delivering to {loc.line}
            </Link>
          )}
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block border-t border-mist py-3 font-medium">
              {l.label}
            </Link>
          ))}
          {me && (
            <button className="block w-full border-t border-mist py-3 text-left text-ink-soft" onClick={() => setTokens(null)}>Log out</button>
          )}
        </nav>
      )}
    </header>
  );
}
