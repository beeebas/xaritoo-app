'use client';

import Link from 'next/link';
import { Logo } from '@/components/icons';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { setTokens } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { Spinner } from '@/components/ui';

const NAV = [
  ['/admin', 'Dashboard'],
  ['/admin/launch', 'Launch checklist'],
  ['/admin/orders', 'Orders'],
  ['/admin/home', 'Home page'],
  ['/admin/promotions', 'Banners and ads'],
  ['/admin/ads', 'Advertisers'],
  ['/admin/outreach', 'Outreach'],
  ['/admin/reviews', 'Reviews'],
  ['/admin/stores', 'Stores'],
  ['/admin/riders', 'Riders'],
  ['/admin/users', 'Users'],
  ['/admin/zones', 'Cities and zones'],
  ['/admin/modules', 'Services'],
  ['/admin/coupons', 'Coupons'],
  ['/admin/finance', 'Finance'],
  ['/admin/settings', 'Settings'],
  ['/admin/audit', 'Audit log'],
] as const;

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { me, loading } = useMe();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (!loading && (!me || me.role !== 'admin')) router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [loading, me, path, router]);

  if (loading || me?.role !== 'admin') return <Spinner />;

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-56 shrink-0 border-r border-line bg-white md:block">
        <div className="flex items-center gap-2.5 px-4 py-4">
          <Logo className="h-9 w-9" />
          <div className="leading-tight"><div className="font-bold">Xaritoo</div><div className="text-xs text-slate">Admin</div></div>
        </div>
        <nav className="flex flex-col px-2">
          {NAV.map(([href, label]) => {
            const active = href === '/admin' ? path === href : path.startsWith(href);
            return (
              <Link key={href} href={href} className={`rounded-[10px] px-3 py-2 text-sm ${active ? 'bg-brand-soft font-semibold text-ink shadow-[inset_3px_0_0_var(--brand)]' : 'text-slate hover:bg-bg hover:text-ink'}`}>
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 px-5 text-xs text-slate">
          {me.name ?? me.email ?? me.phone}
          <button className="mt-1 block hover:underline" onClick={() => { setTokens(null); router.replace('/login'); }}>Log out</button>
          <Link href="/" className="mt-1 block hover:underline">Open website</Link>
        </div>
      </aside>
      <div className="flex-1">
        <div className="flex gap-2 overflow-x-auto border-b border-line bg-white px-3 py-2 md:hidden">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="whitespace-nowrap rounded px-2 py-1 text-sm hover:bg-stone-100">{label}</Link>
          ))}
        </div>
        <main className="mx-auto max-w-6xl p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
