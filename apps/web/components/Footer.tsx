'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Logo } from './icons';
import { moduleHref, useHome } from '@/lib/content';
import { useMe } from '@/lib/hooks';
import { splitModules, useNearbyStores } from '@/lib/live';

type Biz = { name: string; supportPhone: string; supportEmail: string; address: string };

const COLS: { title: string; links: { label: string; href: string | null }[] }[] = [
  {
    title: 'Your account',
    links: [
      { label: 'Log in', href: '/login' },
      { label: 'Create account', href: '/signup' },
      { label: 'My orders', href: '/orders' },
      { label: 'Wallet', href: '/wallet' },
      { label: 'Cart', href: '/checkout' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'Help and FAQ', href: '/help' },
      { label: 'Contact us', href: '/contact' },
      { label: 'Returns and refunds', href: '/returns' },
      { label: 'About Xaritoo', href: '/about' },
    ],
  },
  {
    title: 'Partner with us',
    links: [
      { label: 'Sell on Xaritoo', href: '/vendor' },
      { label: 'Become a rider', href: '/rider' },
      { label: 'Advertise with us', href: '/advertise' },
    ],
  },
];

export default function Footer() {
  const [biz, setBiz] = useState<Biz | null>(null);
  const [pay, setPay] = useState<string[]>([]);
  useEffect(() => {
    api<{ business: Biz; paymentMethods: string[] }>('/settings/public').then((s) => { setBiz(s.business); setPay(s.paymentMethods); }).catch(() => undefined);
  }, []);
  const name = biz?.name ?? 'Xaritoo';
  const { data } = useHome();
  const nearby = useNearbyStores();
  const shop = {
    title: 'Shop',
    links: [
      ...splitModules(data?.modules ?? [], nearby).open.map((m) => ({ label: m.kind === 'parcel' ? 'Send a parcel' : m.name, href: moduleHref(m) as string | null })),
      { label: 'Deals', href: '/deals' },
    ],
  };
  const { me } = useMe();
  const signedOutOnly = new Set(['/login', '/signup']);
  const cols = [shop, ...COLS].map((c) => c.title !== 'Your account' ? c : {
    ...c,
    links: me ? [{ label: 'Account', href: '/account' }, { label: 'Saved', href: '/saved' }, ...c.links.filter((l) => !signedOutOnly.has(l.href ?? ''))] : c.links,
  });
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto grid max-w-[1320px] grid-cols-2 gap-8 px-4 py-10 text-sm lg:grid-cols-6 lg:px-6 lg:py-14">
        <div className="col-span-2">
          <div className="flex items-center gap-3">
            <Logo className="h-12 w-12 rounded-full" />
            <div>
              <div className="text-[22px] font-bold">{name}</div>
              <div lang="ne" className="display-ne text-[15px] text-white/70">सबै कुरा, एउटै ठाउँमा</div>
            </div>
          </div>
          <p className="mt-5 max-w-sm leading-relaxed text-white/70">
            Shopping, food, groceries and delivery from businesses in your own city, with local services and business buying on the way.
          </p>
          <div className="mt-5 space-y-1.5 text-white/70">
            {biz?.address && <p>{biz.address}</p>}
            {biz?.supportPhone && <p><a className="hover:underline" href={`tel:${biz.supportPhone}`}>{biz.supportPhone}</a></p>}
            {biz?.supportEmail && <p><a className="hover:underline" href={`mailto:${biz.supportEmail}`}>{biz.supportEmail}</a></p>}
          </div>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h2 className="text-[15px] font-bold">{c.title}</h2>
            <ul className="mt-4 space-y-3">
              {c.links.map((l) => (
                <li key={l.label}>
                  {l.href ? (
                    <Link className="text-white/70 hover:text-white" href={l.href}>{l.label}</Link>
                  ) : (
                    <span className="flex items-center gap-2 text-white/50" aria-disabled="true">{l.label} <span className="soon">Soon</span></span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-white/70 lg:px-6">
          <span>© {new Date().getFullYear()} {name}. Made in Nepal. <Link href="/terms" className="ml-2 hover:text-white">Terms</Link> <Link href="/privacy" className="ml-2 hover:text-white">Privacy</Link></span>
          {pay.length > 0 && <span>Pay with {pay.map((m) => ({ cod: 'cash on delivery', wallet: 'your wallet', esewa: 'eSewa', khalti: 'Khalti' } as Record<string, string>)[m] ?? m).join(', ').replace(/, ([^,]*)$/, ' or $1')}</span>}
        </div>
      </div>
    </footer>
  );
}
