'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconBox, IconCart, IconStore, IconUser } from './icons';

function IconHome({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}

/** App-style tab bar on phones. */
export default function BottomNav({ count, signedIn }: { count: number; signedIn: boolean }) {
  const path = usePathname();
  const tabs = [
    { href: '/', label: 'Home', Icon: IconHome, on: path === '/' },
    { href: '/shop', label: 'Stores', Icon: IconStore, on: path.startsWith('/shop') || path.startsWith('/store') },
    { href: '/parcel', label: 'Parcel', Icon: IconBox, on: path.startsWith('/parcel') },
    { href: '/cart', label: 'Cart', Icon: IconCart, on: path.startsWith('/cart') || path.startsWith('/checkout'), badge: count },
    { href: signedIn ? '/account' : '/login', label: signedIn ? 'Account' : 'Log in', Icon: IconUser, on: ['/account', '/orders', '/login', '/signup', '/wallet'].some((p) => path.startsWith(p)) },
  ];
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map(({ href, label, Icon, on, badge }) => (
          <li key={label}>
            <Link href={href} aria-current={on ? 'page' : undefined} className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${on ? 'text-brand-text' : 'text-slate'}`}>
              <Icon className="h-6 w-6" />
              {label}
              {!!badge && <span className="absolute left-1/2 top-1 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-crimson px-1 text-[10px] font-bold text-white">{badge}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
