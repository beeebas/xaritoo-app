import './globals.css';
import type { Metadata } from 'next';
import { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Xaritoo | Food, groceries, shopping and parcel delivery in Nepal',
  description: 'Order food, groceries and shopping or send a parcel in Kathmandu, Lalitpur, Bhaktapur, Biratnagar, Itahari, Dharan, Butwal and more. Pay with eSewa, Khalti or cash.',
  openGraph: {
    title: 'Xaritoo',
    description: 'Food, groceries, shopping and parcels delivered across Nepal',
    type: 'website',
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
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Mukta:wght@500;700;800&display=swap"
        />
        <meta name="theme-color" content="#16213e" />
        <script dangerouslySetInnerHTML={{ __html: `window.__API__=${JSON.stringify(apiUrl)};` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
