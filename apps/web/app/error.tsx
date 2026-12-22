'use client';

import Link from 'next/link';
import { useEffect } from 'react';

/** Shown when a page crashes. The rest of the site keeps working. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">This page did not load</h1>
      <p className="mt-2 text-slate">Check your connection and try again. If it keeps happening, contact support.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button className="btn-primary px-6" onClick={reset}>Try again</button>
        <Link href="/" className="btn-ghost px-6">Go to the home page</Link>
      </div>
    </main>
  );
}
