'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { moduleHref, useHome } from '@/lib/content';
import { api, setTokens } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useMe } from '@/lib/hooks';
import { IconCart, IconClose, IconMenu, IconSearch, IconUser, Logo } from './icons';
import BottomNav from './BottomNav';

type PublicSettings = { business: { name: string; logoUrl: string; primaryColor: string } };

/** Main sections. `href: null` = not built yet; shown with a Coming soon label and never as a link. */
type NavItem = { label: string; href: string | null };

/** Menu built from the services the owner has switched on (or marked coming soon) in admin. */
function useNav(): NavItem[] {
  const { data } = useHome();
  const mods = data?.modules ?? [];
  // Coming-soon services stay out of the top bar (they show on the home page and footer) so it fits one line.
  return [
    { label: 'Home', href: '/' },
    ...mods.filter((m) => m.active).map((m) => ({ label: m.kind === 'parcel' ? 'Parcel' : m.name, href: moduleHref(m) })),
    { label: 'All stores', href: '/shop' },
    { label: 'Deals', href: '/deals' },
  ];}

/** The owner's announcement bar. Dismissing hides this text only; a new message shows again. */
function Announcement() {
  const { data } = useHome();
  const a = data?.announcement;
  const key = a ? `xr.announce.${a.text.length}.${a.text.slice(0, 24)}` : '';
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    if (!key) return;
    try { setHidden(localStorage.getItem(key) === 'off'); } catch { setHidden(false); }
  }, [key]);
  if (!a?.active || !a.text || hidden) return null;
  const text = <span className="text-white/90">{a.text}</span>;
  return (
    <div className="bg-ink text-white">
      <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 py-1.5 text-[13px] lg:px-6">
        <p className="flex-1 text-center">
          {a.linkUrl ? <Link href={a.linkUrl} className="underline-offset-2 hover:underline">{text}</Link> : text}
        </p>
        <button
          aria-label="Dismiss announcement"
          className="rounded p-1 text-white/70 hover:text-white"
          onClick={() => { setHidden(true); try { localStorage.setItem(key, 'off'); } catch { /* private mode */ } }}
        >
          <IconClose className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/** Desktop section links. /shop and each /shop?module= link are told apart by the module in the address. */
function NavLinks({ nav, module }: { nav: NavItem[]; module: string | null }) {
  const pathname = usePathname();
  const isActive = (href: string) => {
    const [path, qs] = href.split('?');
    if (path === '/') return pathname === '/';
    if (!pathname.startsWith(path)) return false;
    return new URLSearchParams(qs ?? '').get('module') === module;
  };
  return (
    <>
      {nav.map((n) =>
        n.href ? (
          <Link key={n.label} href={n.href} aria-current={isActive(n.href) ? 'page' : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-[15px] font-medium ${isActive(n.href) ? 'border-brand text-ink' : 'border-transparent text-slate hover:text-ink'}`}>
            {n.label}
          </Link>
        ) : (
          <span key={n.label} className="flex items-center gap-1.5 px-3 py-3 text-slate/70" aria-disabled="true" title={`${n.label} is coming soon`}>
            {n.label} <span className="soon">Soon</span>
          </span>
        ),
      )}
    </>
  );
}
function NavLinksLive({ nav }: { nav: NavItem[] }) {
  return <NavLinks nav={nav} module={useSearchParams().get('module')} />;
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
    <form role="search" onSubmit={submit} className={`flex h-11 items-center rounded-full border-2 border-brand bg-white ${className}`}>
            <label htmlFor="global-search" className="sr-only">Search stores and items</label>
      <input
        id="global-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search momo, rice, shoes, stores…"
        className="h-full min-w-0 flex-1 bg-transparent px-4 text-[15px] outline-none placeholder:text-slate"
        maxLength={60}
      />
      <button type="submit" className="mr-1 flex h-8 w-12 items-center justify-center rounded-full bg-brand text-ink" aria-label="Search"><IconSearch className="h-4 w-4" /></button>
    </form>
  );
}

export default function Header() {
  const NAV = useNav();
  const { me } = useMe();
  const cart = useCart();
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
    { href: '/account', label: 'Account', show: !!me },
    { href: '/orders', label: 'My orders', show: !!me },
    { href: '/wallet', label: 'Wallet', show: !!me },
    { href: '/vendor', label: me?.role === 'vendor' ? 'My store' : 'Sell on Xaritoo', show: true },
    { href: '/rider', label: me?.role === 'rider' ? 'Rider app' : 'Ride with Xaritoo', show: true },
    { href: '/admin', label: 'Admin', show: me?.role === 'admin' },
  ].filter((l) => l.show);

  return (
    <>
      <Announcement />
      <header className="sticky top-0 z-30 bg-white shadow-[0_1px_0_var(--line)]">
        <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 py-2.5 lg:gap-8 lg:px-6 lg:py-3.5">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Xaritoo home">
            {biz?.logoUrl ? <img src={biz.logoUrl} alt="" className="h-9 w-9 rounded-full lg:h-10 lg:w-10" /> : <Logo className="h-9 w-9 lg:h-10 lg:w-10" />}
            <span className="text-[22px] font-bold tracking-tight">{biz?.name ?? 'Xaritoo'}</span>
          </Link>


          <Suspense fallback={<div className="hidden h-11 flex-1 md:block" />}>
            <SearchBox className="hidden flex-1 md:flex" />
          </Suspense>

          <div className="ml-auto flex items-center gap-1 md:ml-0">
            {me ? (
              <Link href="/account" className="hidden items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-bg sm:flex">
                <IconUser className="h-5 w-5" /> {me.name ?? 'My account'}
              </Link>
            ) : (
              <span className="hidden items-center sm:flex">
                <Link href="/login" className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-bg">
                  <IconUser className="h-5 w-5" /> Log in
                </Link>
                <Link href="/signup" className="rounded-[10px] px-3 py-2 text-sm font-medium text-slate hover:bg-bg hover:text-ink">Sign up</Link>
              </span>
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

        <div className="px-4 pb-2.5 md:hidden">
          <Suspense fallback={<div className="h-11" />}>
            <SearchBox className="w-full" />
          </Suspense>
        </div>

        <nav aria-label="Sections" className="hidden border-t border-line lg:block">
          <div className="mx-auto flex max-w-[1280px] items-center gap-1 px-6 text-sm">
            <Suspense fallback={<NavLinks nav={NAV} module={null} />}>
              <NavLinksLive nav={NAV} />
            </Suspense>
            <div className="ml-auto flex items-center gap-1">
              <Link href="/vendor" className="whitespace-nowrap px-3 py-3 font-medium text-slate hover:text-ink">Sell on {biz?.name ?? 'Xaritoo'}</Link>
              <Link href="/rider" className="hidden whitespace-nowrap px-3 py-3 font-medium text-slate hover:text-ink xl:block">Become a rider</Link>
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
              {!me && <Link href="/signup" className="block border-b border-bg py-3 font-medium">Create an account</Link>}
              {account.map((l) => (
                <Link key={l.href} href={l.href} className="block border-b border-bg py-3 font-medium">{l.label}</Link>
              ))}
              {me && <button className="block w-full py-3 text-left text-slate" onClick={() => setTokens(null)}>Log out</button>}
            </div>
          </nav>
        )}
      </header>
      <BottomNav count={count} signedIn={!!me} />
    </>
  );
}
