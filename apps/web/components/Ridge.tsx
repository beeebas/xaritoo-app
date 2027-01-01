import { ReactNode } from 'react';

/** Light tints for panels. */
export const TINT = { apricot: '#FFF4EB', leaf: '#EFF7F1', river: '#EFF4FA', rose: '#FDF0F1', millet: '#F8F5EE', dusk: '#F4F1FA' } as const;

/** A page's opening block: title, a line under it, an optional action and extra content. */
export function PageHead({ title, text, action, children }: { title: ReactNode; text?: ReactNode; tint?: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="border-b border-line pb-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="display text-[26px] lg:text-[32px]">{title}</h1>
          {text && <p className="mt-1 max-w-[60ch] text-[15px] text-slate">{text}</p>}
        </div>
        {action}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** A content panel with an optional title row. */
export function TintPanel({ title, action, children, className = '' }: { tint?: string; title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mt-10 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="display text-[22px] lg:text-[26px]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
