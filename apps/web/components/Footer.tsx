'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Logo } from './icons';
import { moduleHref, useHome } from '@/lib/content';
import { useMe } from '@/lib/hooks';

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
  useEffect(() => {
    api<{ business: Biz }>('/settings/public').then((s) => setBiz(s.business)).catch(() => undefined);
  }, []);
  const name = biz?.name ?? 'Xaritoo';
  const { data } = useHome();
  const shop = {
    title: 'Shop',
    links: [
      ...(data?.modules ?? []).map((m) => ({ label: m.kind === 'parcel' ? 'Send a parcel' : m.name, href: m.active ? moduleHref(m) : null })),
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
    <footer className="mt-6 border-t border-line bg-white">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-8 px-4 py-10 text-sm lg:grid-cols-6 lg:px-6 lg:py-14">
        <div className="col-span-2">
          <div className="flex items-center gap-3">
            <Logo className="h-12 w-12" />
            <div>
              <div className="text-[22px] font-bold tracking-tight">{name}</div>
              <div lang="ne" className="mt-1 text-slate">सबै कुरा, एउटै ठाउँमा</div>
            </div>
          </div>
          <p className="mt-5 max-w-sm leading-relaxed text-slate">
            Shopping, food, groceries and delivery from businesses in your own city, with local services and business buying on the way.
          </p>
          <div className="mt-5 space-y-1.5 text-slate">
            {biz?.address && <p>{biz.address}</p>}
            {biz?.supportPhone && <p><a className="link" href={`tel:${biz.supportPhone}`}>{biz.supportPhone}</a></p>}
            {biz?.supportEmail && <p><a className="link" href={`mailto:${biz.supportEmail}`}>{biz.supportEmail}</a></p>}
          </div>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <h2 className="text-[15px] font-bold">{c.title}</h2>
            <ul className="mt-4 space-y-3">
              {c.links.map((l) => (
                <li key={l.label}>
                  {l.href ? (
                    <Link className="text-slate hover:text-ink" href={l.href}>{l.label}</Link>
                  ) : (
                    <span className="flex items-center gap-2 text-slate/70" aria-disabled="true">{l.label} <span className="soon">Soon</span></span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-slate lg:px-6">
          <span>© {new Date().getFullYear()} {name}. Made in Nepal. <Link href="/terms" className="ml-2 hover:text-ink">Terms</Link> <Link href="/privacy" className="ml-2 hover:text-ink">Privacy</Link></span>
          <span className="flex items-center gap-2">
            We accept
            <span className="rounded border border-line px-1.5 py-0.5 font-semibold text-ink">eSewa</span>
            <span className="rounded border border-line px-1.5 py-0.5 font-semibold text-ink">Khalti</span>
            <span className="rounded border border-line px-1.5 py-0.5 font-semibold text-ink">Cash on delivery</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
