import type { ReactNode } from 'react';

/** Plain reading layout for help and policy pages. */
export default function InfoPage({ title, intro, updated, children }: { title: string; intro?: string; updated?: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl rounded-2xl bg-white p-6 sm:p-10">
      <h1 className="text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">{title}</h1>
      {intro && <p className="mt-3 text-[17px] leading-relaxed text-slate">{intro}</p>}
      {updated && <p className="mt-2 text-sm text-slate">Last updated {updated}</p>}
      <div className="prose-x mt-8 space-y-6 leading-relaxed">{children}</div>
    </article>
  );
}

export function H({ children }: { children: ReactNode }) {
  return <h2 className="pt-2 text-xl font-bold">{children}</h2>;
}
