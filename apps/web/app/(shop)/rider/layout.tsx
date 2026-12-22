import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Become a Xaritoo rider | Deliver and earn near home', description: 'Choose your own hours, take deliveries near home in your city and keep most of every delivery fee.', alternates: { canonical: '/rider' } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
