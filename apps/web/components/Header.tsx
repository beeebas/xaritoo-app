'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { api, setTokens } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useLocation, useMe } from '@/lib/hooks';
import { IconCart, IconClose, IconMenu, IconPin, IconSearch, IconUser, Logo } from './icons';

type PublicSettings = { business: { name: string; logoUrl: string; primaryColor: string } };

/** Main sections. `href: null` = not built yet; shown with a Coming soon label and never as a link. */
export const NAV: { label: string; href: string | null }[] = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop' },
  { label: 'Food', href: '/shop?module=food' },
  { label: 'Grocery', href: '/shop?module=grocery' },
  { label: 'Delivery', href: '/parcel' },
  { label: 'Services', href: null },
  { label: 'Business', href: null },
  { label: 'Deals', href: null },
];

const ANNOUNCE_KEY = 'xr.announce.v1';

function Announcement() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try { setShow(localStorage.getItem(ANNOUNCE_KEY) !== 'off'); } catch { setShow(true); }
  }, []);
  if (!show) return null;
  return (
    <div className="bg-ink text-white">
      <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-2 text-[13px] lg:px-8">
        <p className="flex-1 text-center text-white/90">
          Now delivering in 10 cities across Bagmati, Koshi and Lumbini. Pay with eSewa, Khalti or cash on delivery.
        </p>
        <button
          aria-label="Dismiss announcement"
          className="rounded p-1 text-white/70 hover:text-white"
          onClick={() => { setShow(false); try { localStorage.setItem(ANNOUNCE_KEY, 'off'); } catch { /* private mode */ } }}
        >
          <IconClose className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function SearchBox({ className = '' }: { className?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState('');
  useEffect(() => { setQ(params.get('q') ?? ''); }, [params]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term) router.push(`/search?q=${encodeURIComponent(term)}`);
  };
  return (
    <form role="search" onSubmit={submit} className={`flex h-11 items-center rounded-[10px] border border-line bg-bg focus-within:border-brand focus-within:bg-white focus-within:shadow-[0_0_0_3px_var(--brand-soft)] ${className}`}>
      <IconSearch className="ml-3 h-5 w-5 shrink-0 text-slate" />
      <label htmlFor="global-search" className="sr-only">Search stores and items</label>
      <input
        id="global-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search stores and items"
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none placeholder:text-slate"
        maxLength={60}
      />
      <button type="submit" className="btn-primary mr-1 h-9 px-4">Search</button>
    </form>
  );
}

export default function Header() {
  const { me } = useMe();
  const cart = useCart();
  const loc = useLocation();
  const pathname = usePathname();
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
  useEffect(() => { setOpen(false); }, [pathname]);

  const count = cart?.lines.reduce((s, l) => s + l.quantity, 0) ?? 0;
  const account = [
    { href: '/orders', label: 'My orders', show: !!me },
    { href: '/wallet', label: 'Wallet', show: !!me },
    { href: '/vendor', label: me?.role === 'vendor' ? 'My store' : 'Sell on Xaritoo', show: true },
    { href: '/rider', label: me?.role === 'rider' ? 'Rider app' : 'Ride with Xaritoo', show: true },
    { href: '/admin', label: 'Admin', show: me?.role === 'admin' },
  ].filter((l) => l.show);
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href.split('?')[0]));

  return (
    <>
      <Announcement />
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 lg:gap-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Xaritoo home">
            {biz?.logoUrl ? <img src={biz.logoUrl} alt="" className="h-10 w-10 rounded-full" /> : <Logo className="h-10 w-10" />}
            <span className="display hidden text-[26px] font-bold leading-none sm:block">{biz?.name ?? 'Xaritoo'}</span>
          </Link>

          <Link
            href="/shop?pick=1"
            className="hidden max-w-[200px] shrink-0 items-center gap-2 rounded-[10px] px-2 py-1.5 hover:bg-bg md:flex"
            title="Change delivery location"
          >
            <IconPin className="h-5 w-5 shrink-0 text-brand-text" />
            <span className="min-w-0 leading-tight">
              <span className="block text-[11px] text-slate">Deliver to</span>
              <span className="block truncate text-sm font-semibold">{loc?.line ?? 'Choose location'}</span>
            </span>
          </Link>

          <Suspense fallback={<div className="hidden h-11 flex-1 md:block" />}>
            <SearchBox className="hidden flex-1 md:flex" />
          </Suspense>

          <div className="ml-auto flex items-center gap-1 md:ml-0">
            {me ? (
              <Link href="/orders" className="hidden items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-bg sm:flex">
                <IconUser className="h-5 w-5" /> {me.name ?? 'My account'}
              </Link>
            ) : (
              <Link href="/login" className="hidden items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-bg sm:flex">
                <IconUser className="h-5 w-5" /> Log in
              </Link>
            )}
            <Link href="/checkout" className="relative flex items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-bg" aria-label={`Cart, ${count} items`}>
              <IconCart className="h-5 w-5" />
              <span className="hidden sm:inline">Cart</span>
              {count > 0 && (
                <span className="absolute left-6 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-ink">{count}</span>
              )}
            </Link>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-bg lg:hidden"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <IconClose className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <div className="px-4 pb-3 md:hidden">
          <Suspense fallback={<div className="h-11" />}>
            <SearchBox className="w-full" />
          </Suspense>
          <Link href="/shop?pick=1" className="mt-2 flex items-center gap-1.5 text-sm text-slate">
            <IconPin className="h-4 w-4 text-brand-text" /> Deliver to <b className="truncate text-ink">{loc?.line ?? 'choose location'}</b>
          </Link>
        </div>

        <nav aria-label="Sections" className="hidden border-t border-line lg:block">
          <div className="mx-auto flex max-w-[1440px] items-center gap-1 px-8 text-sm">
            {NAV.map((n) =>
              n.href ? (
                <Link
                  key={n.label}
                  href={n.href}
                  className={`border-b-2 px-3 py-3 text-[15px] font-semibold ${isActive(n.href) && n.href !== '/shop?module=food' && n.href !== '/shop?module=grocery' ? 'border-brand text-ink' : 'border-transparent text-slate hover:text-ink'}`}
                >
                  {n.label}
                </Link>
              ) : (
                <span key={n.label} className="flex items-center gap-1.5 px-3 py-3 text-slate/70" aria-disabled="true" title={`${n.label} is coming soon`}>
                  {n.label} <span className="soon">Soon</span>
                </span>
              ),
            )}
            <div className="ml-auto flex items-center gap-1">
              <Link href="/vendor" className="px-3 py-3 font-medium text-slate hover:text-ink">Sell on Xaritoo</Link>
              <Link href="/rider" className="px-3 py-3 font-medium text-slate hover:text-ink">Become a rider</Link>
              {me?.role === 'admin' && <Link href="/admin" className="px-3 py-3 font-semibold text-brand-text">Admin</Link>}
              {me && <button className="px-3 py-3 font-medium text-slate hover:text-ink" onClick={() => setTokens(null)}>Log out</button>}
            </div>
          </div>
        </nav>

        {open && (
          <nav aria-label="Menu" className="max-h-[75vh] overflow-y-auto border-t border-line bg-white lg:hidden">
            <div className="px-4 py-2">
              {NAV.map((n) =>
                n.href ? (
                  <Link key={n.label} href={n.href} className="flex items-center justify-between border-b border-bg py-3 font-medium">{n.label}</Link>
                ) : (
                  <span key={n.label} className="flex items-center justify-between border-b border-bg py-3 text-slate" aria-disabled="true">
                    {n.label} <span className="soon">Coming soon</span>
                  </span>
                ),
              )}
              <div className="pt-3 text-xs font-semibold text-slate">Your account</div>
              {!me && <Link href="/login" className="block border-b border-bg py-3 font-medium">Log in</Link>}
              {account.map((l) => (
                <Link key={l.href} href={l.href} className="block border-b border-bg py-3 font-medium">{l.label}</Link>
              ))}
              {me && <button className="block w-full py-3 text-left text-slate" onClick={() => setTokens(null)}>Log out</button>}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
