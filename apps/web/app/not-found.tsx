import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata = { title: 'Page not found | Xaritoo', robots: { index: false } };

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="display text-6xl font-bold text-brand-text">404</p>
        <h1 className="mt-3 text-2xl font-bold">We could not find that page</h1>
        <p className="mt-2 text-slate">The link may be old, or the item or store may have been removed.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary px-6">Go to the home page</Link>
          <Link href="/shop" className="btn-ghost px-6">Browse stores</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
