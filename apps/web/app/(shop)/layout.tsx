import { ReactNode } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1320px] px-4 pb-16 pt-6 lg:px-6 lg:pt-8">{children}</main>
      <Footer />
    </>
  );
}
