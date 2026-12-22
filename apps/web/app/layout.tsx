import './globals.css';
import type { Metadata, Viewport } from 'next';
import InstallApp from '@/components/InstallApp';
import { ReactNode } from 'react';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_WEB_URL ?? 'https://xaritoo.com'),
  title: { default: 'Xaritoo | Food, groceries and shopping delivered in Nepal', template: '%s' },
  description: 'Order food, groceries and shopping or send a parcel in Kathmandu, Lalitpur, Bhaktapur, Biratnagar, Itahari, Dharan, Butwal and more. Pay with eSewa, Khalti or cash.',
  applicationName: 'Xaritoo',
  keywords: ['online shopping Nepal', 'food delivery Kathmandu', 'grocery delivery Nepal', 'parcel delivery Kathmandu', 'momo delivery', 'eSewa', 'Khalti'],
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Xaritoo',
    description: 'Food, groceries, shopping and parcels delivered across Nepal',
    type: 'website',
    siteName: 'Xaritoo',
    locale: 'en_NP',
    images: ['/brand/xaritoo-og.jpg'],
  },
  appleWebApp: { capable: true, title: 'Xaritoo', statusBarStyle: 'default' },
  icons: {
    icon: [
      { url: '/brand/xaritoo-favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/xaritoo-favicon-16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: '/brand/xaritoo-apple-touch-icon.png',
  },
};

const SITE_URL = (process.env.PUBLIC_WEB_URL ?? 'https://xaritoo.com').replace(/\/$/, '');
const SITE_LD = [
  {
    '@context': 'https://schema.org', '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: 'Xaritoo', url: SITE_URL,
    logo: `${SITE_URL}/brand/xaritoo-app-icon-512.png`, areaServed: { '@type': 'Country', name: 'Nepal' },
  },
  {
    '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: 'Xaritoo', url: SITE_URL, inLanguage: ['en', 'ne'],
    publisher: { '@id': `${SITE_URL}/#org` },
    potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
  },
];

// Read at request time so one Docker image works for any API domain.
export const viewport: Viewport = { themeColor: '#FA812F', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: ReactNode }) {
  const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Anek+Latin:wdth,wght@75..100,500..800&family=Anek+Devanagari:wdth,wght@75..100,600..800&family=Mukta:wght@400;500;600;700&display=swap"
        />
        <meta name="theme-color" content="#10284A" />
        <script dangerouslySetInnerHTML={{ __html: `window.__API__=${JSON.stringify(apiUrl)};` }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_LD) }} />
      </head>
      <body>{children}<InstallApp /></body>
    </html>
  );
}
