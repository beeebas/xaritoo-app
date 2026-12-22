import { ReactNode } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main className="mx-auto min-h-[60vh] max-w-[1280px] px-3 py-5 lg:px-6 lg:py-8">{children}</main>
      <Footer />
    </>
  );
}
