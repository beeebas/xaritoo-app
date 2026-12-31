import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Forgot your password | Xaritoo', robots: { index: false }, referrer: 'no-referrer' };
export default function Layout({ children }: { children: ReactNode }) { return children; }
