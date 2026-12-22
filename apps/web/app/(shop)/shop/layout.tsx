import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Stores and restaurants near you | Xaritoo', description: 'Restaurants, marts and shops that deliver in Kathmandu, Lalitpur, Bhaktapur, Biratnagar, Butwal and more. Order on Xaritoo.', alternates: { canonical: '/shop' },  };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
