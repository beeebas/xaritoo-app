'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Logo } from './icons';

type Biz = { name: string; supportPhone: string; supportEmail: string; address: string };

const COLS: { title: string; links: { label: string; href: string | null }[] }[] = [
  {
    title: 'Shop',
    links: [
      { label: 'Food', href: '/shop?module=food' },
      { label: 'Grocery and mart', href: '/shop?module=grocery' },
      { label: 'Shopping', href: '/shop?module=ecommerce' },
      { label: 'Send a parcel', href: '/parcel' },
      { label: 'Deals', href: null },
    ],
  },
  {
    title: 'Your account',
    links: [
      { label: 'Log in', href: '/login' },
      { label: 'My orders', href: '/orders' },
      { label: 'Wallet', href: '/wallet' },
      { label: 'Cart', href: '/checkout' },
    ],
  },
  {
    title: 'Partner with us',
    links: [
      { label: 'Sell on Xaritoo', href: '/vendor' },
      { label: 'Become a rider', href: '/rider' },
      { label: 'Offer your services', href: null },
      { label: 'Xaritoo Business', href: null },
    ],
  },
];

export default function Footer() {
  const [biz, setBiz] = useState<Biz | null>(null);
  useEffect(() => {
    api<{ business: Biz }>('/settings/public').then((s) => setBiz(s.business)).catch(() => undefined);
  }, []);
  const name = biz?.name ?? 'Xaritoo';
  return (
    <footer className="mt-20 border-t border-line bg-white">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-14 text-sm sm:grid-cols-2 lg:grid-cols-5 lg:px-8">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-3">
            <Logo className="h-12 w-12" />
            <div>
              <div className="display text-[28px] font-bold leading-none">{name}</div>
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
        {COLS.map((c) => (
          <div key={c.title}>
            <h2 className="display text-[20px] font-bold">{c.title}</h2>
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
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-slate lg:px-8">
          <span>© {new Date().getFullYear()} {name}. Made in Nepal.</span>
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
