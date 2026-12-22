import './globals.css';
import type { Metadata } from 'next';
import { ReactNode } from 'react';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.PUBLIC_WEB_URL ?? 'https://xaritoo.com'),
  title: 'Xaritoo | Everything you need. One platform.',
  description: 'Order food, groceries and shopping or send a parcel in Kathmandu, Lalitpur, Bhaktapur, Biratnagar, Itahari, Dharan, Butwal and more. Pay with eSewa, Khalti or cash.',
  openGraph: {
    title: 'Xaritoo',
    description: 'Food, groceries, shopping and parcels delivered across Nepal',
    type: 'website',
    images: ['/brand/xaritoo-og.jpg'],
  },
  icons: {
    icon: [
      { url: '/brand/xaritoo-favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/brand/xaritoo-favicon-16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: '/brand/xaritoo-apple-touch-icon.png',
  },
};

// Read at request time so one Docker image works for any API domain.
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
      </head>
      <body>{children}</body>
    </html>
  );
}
