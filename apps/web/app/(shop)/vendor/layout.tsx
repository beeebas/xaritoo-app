import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Sell on Xaritoo | Get orders from customers in your city', description: 'Restaurants, marts and shops in Nepal: list your menu or products on Xaritoo, take orders on a live screen and get paid to your bank.', alternates: { canonical: '/vendor' } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
