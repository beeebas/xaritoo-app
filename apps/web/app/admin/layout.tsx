'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { setTokens } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { Spinner } from '@/components/ui';

const NAV = [
  ['/admin', 'Dashboard'],
  ['/admin/orders', 'Orders'],
  ['/admin/stores', 'Stores'],
  ['/admin/riders', 'Riders'],
  ['/admin/users', 'Users'],
  ['/admin/zones', 'Cities and zones'],
  ['/admin/modules', 'Services'],
  ['/admin/coupons', 'Coupons'],
  ['/admin/finance', 'Finance'],
  ['/admin/settings', 'Settings'],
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
      <aside className="hidden w-56 shrink-0 border-r border-stone-200 bg-white md:block">
        <div className="px-5 py-4 text-lg font-extrabold" style={{ color: 'var(--brand)' }}>Super Admin</div>
        <nav className="flex flex-col px-2">
          {NAV.map(([href, label]) => {
            const active = href === '/admin' ? path === href : path.startsWith(href);
            return (
              <Link key={href} href={href} className={`rounded-lg px-3 py-2 text-sm ${active ? 'bg-stone-900 text-white' : 'hover:bg-stone-100'}`}>
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 px-5 text-xs text-stone-500">
          {me.name ?? me.phone}
          <button className="mt-1 block hover:underline" onClick={() => { setTokens(null); router.replace('/login'); }}>Log out</button>
          <Link href="/" className="mt-1 block hover:underline">Open website</Link>
        </div>
      </aside>
      <div className="flex-1">
        <div className="flex gap-2 overflow-x-auto border-b border-stone-200 bg-white px-3 py-2 md:hidden">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="whitespace-nowrap rounded px-2 py-1 text-sm hover:bg-stone-100">{label}</Link>
          ))}
        </div>
        <main className="mx-auto max-w-6xl p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
