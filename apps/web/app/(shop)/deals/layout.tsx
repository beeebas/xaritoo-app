import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Deals and discount codes | Xaritoo',
  description: 'Today’s discounts on food, groceries and shopping near you, plus coupon codes you can use at checkout.',
  alternates: { canonical: '/deals' },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
