import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Send a parcel across town | Xaritoo', description: 'Book a rider to pick up and deliver a parcel across your city. See the price first and track the rider live.', alternates: { canonical: '/parcel' },  };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
