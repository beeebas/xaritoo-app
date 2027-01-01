'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import { moduleHref, useHome } from '@/lib/content';
import { api, setTokens } from '@/lib/api';
import { bagCount, useBags } from '@/lib/cart';
import { CITIES, pickCity, useLocation, useMe } from '@/lib/hooks';
import { splitModules, useNearbyStores } from '@/lib/live';
import { money, thumb } from '@/lib/format';
import { itemPath } from '@/lib/slug';
import { IconCart, IconClock, IconClose, IconMenu, IconSearch, IconStore, IconUser, Logo } from './icons';
import BottomNav from './BottomNav';

type PublicSettings = { business: { name: string; logoUrl: string; primaryColor: string } };

/** Main sections. `href: null` = not built yet; shown with a Coming soon label and never as a link. */
type NavItem = { label: string; href: string | null };

/** Menu built from the services the owner has switched on (or marked coming soon) in admin. */
function useNav(): NavItem[] {
  const { data } = useHome();
  const stores = useNearbyStores();
  // Only services with a store in this city. Empty ones are named on the home page, not linked from the menu.
  const { open } = splitModules(data?.modules ?? [], stores);
  return [
    ...open.map((m) => ({ label: m.kind === 'parcel' ? 'Parcel' : m.name, href: moduleHref(m) })),
    { label: 'All stores', href: '/shop' },
    { label: 'Deals', href: '/deals' },
  ];
}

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
    <div className="bg-[#0b1d37] text-white">
      <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 py-1.5 text-[13px] lg:px-6">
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
            className={`whitespace-nowrap border-b-2 px-3 py-3 text-[14.5px] font-medium first:-ml-3 ${isActive(n.href) ? 'border-brand text-ink' : 'border-transparent text-slate hover:text-ink'}`}>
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

const RECENT_KEY = 'xr.recent.v1';
const POPULAR = ['Shampoo', 'Sunscreen', 'Face wash', 'Maid', 'Tuition', 'Plumber'];
type Suggest = { stores: { id: number; name: string; address: string; logoUrl: string | null }[]; items: { id: number; name: string; storeName: string; imageUrl: string | null; price: number; discountPrice: number | null }[] };

function readRecent(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); } catch { return []; }
}
function saveRecent(term: string) {
  try {
    const list = [term, ...readRecent().filter((x) => x.toLowerCase() !== term.toLowerCase())].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch { /* private mode */ }
}

/**
 * Search with a dropdown: recent and popular searches when empty, live store and item
 * matches while typing. Arrow keys move, Enter opens, Escape closes.
 */
function SearchBox({ className = '' }: { className?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [hits, setHits] = useState<Suggest | null>(null);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => { setQ(params.get('q') ?? ''); }, [params]);
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2 || !loc) { setHits(null); return; }
    const t = setTimeout(() => {
      api<Suggest>(`/search?lat=${loc.lat}&lng=${loc.lng}&q=${encodeURIComponent(term)}`)
        .then((r) => setHits({ stores: r.stores.slice(0, 3), items: r.items.slice(0, 5) }))
        .catch(() => setHits(null));
    }, 250);
    return () => clearTimeout(t);
  }, [q, open, loc]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const go = (href: string, term?: string) => {
    if (term) saveRecent(term);
    setOpen(false);
    setActive(-1);
    (document.activeElement as HTMLElement | null)?.blur();
    router.push(href);
  };
  const searchFor = (term: string) => go(`/search?q=${encodeURIComponent(term)}`, term);
  const typing = q.trim().length >= 2;
  const options: { key: string; href: string; term?: string; node: React.ReactNode }[] = typing
    ? [
      ...(hits?.stores ?? []).map((st) => ({ key: `s${st.id}`, href: `/store/${st.id}`, term: q.trim(), node: (
        <><span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-bg">{st.logoUrl ? <img src={st.logoUrl} alt="" className="h-full w-full object-cover" /> : <IconStore className="h-5 w-5 text-slate" />}</span>
          <span className="min-w-0"><span className="block truncate font-medium">{st.name}</span><span className="block truncate text-xs text-slate">Store, {st.address}</span></span></>
      ) })),
      ...(hits?.items ?? []).map((it) => ({ key: `i${it.id}`, href: itemPath(it), term: q.trim(), node: (
        <><span className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-bg">{it.imageUrl && <img src={thumb(it.imageUrl, 120)} alt="" className="h-full w-full object-cover" />}</span>
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{it.name}</span><span className="block truncate text-xs text-slate">{it.storeName}</span></span>
          <span className="shrink-0 text-sm font-semibold text-brand-text">{money(it.discountPrice ?? it.price)}</span></>
      ) })),
      { key: 'all', href: `/search?q=${encodeURIComponent(q.trim())}`, term: q.trim(), node: <span className="font-medium text-brand-text">See all results for &ldquo;{q.trim()}&rdquo;</span> },
    ]
    : recent.map((r) => ({ key: `r${r}`, href: `/search?q=${encodeURIComponent(r)}`, term: r, node: <><IconClock className="h-4 w-4 shrink-0 text-slate" /><span className="truncate">{r}</span></> }));

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!open || !options.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % options.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? options.length - 1 : a - 1)); }
    if (e.key === 'Enter' && active >= 0) { e.preventDefault(); go(options[active].href, options[active].term); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term) searchFor(term);
  };

  return (
    <form ref={box} role="search" onSubmit={submit} className={`relative flex h-11 items-center rounded-lg bg-white text-ink focus-within:shadow-[0_0_0_3px_var(--brand)] ${className}`}>
      <label htmlFor="global-search" className="sr-only">Search stores and items</label>
      <input
        id="global-search"
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls="search-suggest"
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 && options[active] ? `sg-${options[active].key}` : undefined}
        autoComplete="off"
        value={q}
        onFocus={() => { setRecent(readRecent()); setOpen(true); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
        onKeyDown={onKey}
        placeholder="Search products, services and stores"
        className="h-full min-w-0 flex-1 bg-transparent px-4 text-[15px] outline-none placeholder:text-slate focus-visible:outline-none"
        maxLength={60}
      />
      <button type="submit" className="flex h-full w-12 items-center justify-center rounded-r-lg bg-brand text-ink hover:bg-brand-deep" aria-label="Search"><IconSearch className="h-5 w-5" /></button>
      {open && (
        <div id="search-suggest" role="listbox" className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-white p-2 shadow-[0_18px_40px_rgba(16,40,74,.16)] animate-[fade_.12s_ease]">
          {!typing && recent.length > 0 && (
            <div className="flex items-center justify-between px-3 pb-1 pt-1 text-xs font-semibold text-slate">
              Recent searches
              <button type="button" className="font-medium hover:underline" onClick={() => { try { localStorage.removeItem(RECENT_KEY); } catch { /* ignore */ } setRecent([]); }}>Clear</button>
            </div>
          )}
          {options.map((o, i) => (
            <button type="button" key={o.key} id={`sg-${o.key}`} role="option" aria-selected={i === active}
              onMouseEnter={() => setActive(i)} onClick={() => go(o.href, o.term)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[15px] ${i === active ? 'bg-bg' : ''}`}>
              {o.node}
            </button>
          ))}
          {typing && hits && !hits.stores.length && !hits.items.length && <p className="px-3 py-2 text-sm text-slate">No quick matches. Press Enter to search everything.</p>}
          {!typing && (
            <div className="px-3 pb-2 pt-2">
              <div className="mb-2 text-xs font-semibold text-slate">Try searching for</div>
              <div className="flex flex-wrap gap-2">
                {POPULAR.map((p) => <button type="button" key={p} onClick={() => searchFor(p)} className="rounded-full bg-bg px-3 py-1.5 text-sm hover:bg-brand-soft">{p}</button>)}
              </div>
            </div>
          )}
        </div>
      )}
    </form>
  );
}

export default function Header() {
  const NAV = useNav();
  const { me } = useMe();
  const bags = useBags();
  const pathname = usePathname();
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
  useEffect(() => { setOpen(false); }, [pathname]);

  const count = bagCount(bags);
  const account = [
    { href: '/account', label: 'Account', show: !!me },
    { href: '/orders', label: 'My orders', show: !!me },
    { href: '/saved', label: 'Saved', show: !!me },
    { href: '/wallet', label: 'Wallet', show: !!me },
    { href: '/vendor', label: me?.role === 'vendor' ? 'My store' : 'Sell on Xaritoo', show: true },
    { href: '/rider', label: me?.role === 'rider' ? 'Rider app' : 'Ride with Xaritoo', show: true },
    { href: '/admin', label: 'Admin', show: me?.role === 'admin' },
  ].filter((l) => l.show);

  return (
    <>
      <Announcement />
      <header className="sticky top-0 z-30 bg-ink text-white">
        <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 py-2.5 lg:gap-6 lg:px-6 lg:py-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Xaritoo home">
            {biz?.logoUrl ? <img src={biz.logoUrl} alt="" className="h-9 w-9 rounded-full lg:h-10 lg:w-10" /> : <Logo className="h-9 w-9 rounded-full lg:h-10 lg:w-10" />}
            <span className="text-[21px] font-bold tracking-[-.02em] lg:text-[24px]">{biz?.name ?? 'Xaritoo'}</span>
          </Link>

          <label className="hidden lg:flex relative shrink-0 items-center gap-2 rounded-lg px-2 py-1 hover:bg-white/10">
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21Z" /><circle cx="12" cy="9.500" r="2.500" /></svg>
            <span className="leading-tight"><span className="block text-[12px] text-white/70">Deliver to</span><span className="block text-[14px] font-semibold">{loc?.line ?? 'Kathmandu'}</span></span>
            <select aria-label="Delivery city" className="absolute inset-0 w-full cursor-pointer text-ink opacity-0" value={CITIES.find((c) => loc && c.lat === loc.lat && c.lng === loc.lng)?.line ?? 'Kathmandu'} onChange={(e) => pickCity(e.target.value)}>
              {CITIES.map((c) => <option key={c.line}>{c.line}</option>)}
            </select>
          </label>

          <Suspense fallback={<div className="hidden h-11 flex-1 md:block" />}>
            <SearchBox className="hidden flex-1 md:flex" />
          </Suspense>

          <div className="ml-auto flex items-center gap-1 md:ml-0">
            {me ? (
              <Link href="/account" className="hidden items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-white/10 sm:flex">
                <IconUser className="h-5 w-5" /> {me.name ?? 'My account'}
              </Link>
            ) : (
              <span className="hidden items-center sm:flex">
                <Link href="/login" className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-white/10">
                  <IconUser className="h-5 w-5" /> Log in
                </Link>
                <Link href="/signup" className="rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-white/10">Sign up</Link>
              </span>
            )}
            <Link href="/cart" className="relative flex items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium hover:bg-white/10" aria-label={`Cart, ${count} items`}>
              <span data-cart className="block"><IconCart className="h-5 w-5" /></span>
              <span className="hidden sm:inline">Cart</span>
              {count > 0 && (
                <span className="absolute left-6 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[11px] font-bold text-ink">{count}</span>
              )}
            </Link>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-white/10 lg:hidden"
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

        <nav aria-label="Sections" className="hidden border-b border-line bg-white text-ink lg:block">
          <div className="mx-auto flex max-w-[1320px] items-center gap-1 px-6 text-sm">
            <div className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
            <Suspense fallback={<NavLinks nav={NAV} module={null} />}>
              <NavLinksLive nav={NAV} />
            </Suspense>
            </div>
            <div className="ml-auto -mr-3 flex shrink-0 items-center gap-1">
              <Link href="/vendor" className="whitespace-nowrap border-b-2 border-transparent px-3 py-3 text-[14.5px] font-medium text-slate hover:text-ink">Sell on {biz?.name ?? 'Xaritoo'}</Link>
              <Link href="/rider" className="hidden whitespace-nowrap border-b-2 border-transparent px-3 py-3 text-[14.5px] font-medium text-slate hover:text-ink xl:block">Become a rider</Link>
              {me?.role === 'admin' && <Link href="/admin" className="px-3 py-3 font-semibold text-brand-text">Admin</Link>}
              {me && <button className="px-3 py-3 font-medium text-slate hover:text-ink" onClick={() => setTokens(null)}>Log out</button>}
            </div>
          </div>
        </nav>

        {open && (
          <nav aria-label="Menu" className="max-h-[75vh] overflow-y-auto border-b border-line bg-white text-ink lg:hidden">
            <div className="px-4 py-2">
              <label className="flex -mx-2 relative shrink-0 items-center gap-2 rounded-lg px-2 py-1 hover:bg-bg">
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21Z" /><circle cx="12" cy="9.500" r="2.500" /></svg>
                <span className="leading-tight"><span className="block text-[12px] text-slate">Deliver to</span><span className="block text-[14px] font-semibold">{loc?.line ?? 'Kathmandu'}</span></span>
                <select aria-label="Delivery city" className="absolute inset-0 w-full cursor-pointer text-ink opacity-0" value={CITIES.find((c) => loc && c.lat === loc.lat && c.lng === loc.lng)?.line ?? 'Kathmandu'} onChange={(e) => pickCity(e.target.value)}>
              {CITIES.map((c) => <option key={c.line}>{c.line}</option>)}
                </select>
              </label>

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
