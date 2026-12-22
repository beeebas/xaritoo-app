import { ReactNode } from 'react';

/**
 * Xaritoo's section edge: a Himalayan ridge on a panel's top-right corner, from the mountains
 * in the logo. The two highest peaks carry snowcaps. Place it inside a `relative` panel.
 */
export function Ridge({ color }: { color: string }) {
  return (
    <svg aria-hidden viewBox="0 0 440 72" className="pointer-events-none absolute right-6 top-0 h-[46px] w-[280px] -translate-y-[98%] sm:right-10 sm:h-[72px] sm:w-[440px]">
      <path d="M0 72 L58 40 L88 50 L150 8 L186 34 L212 22 L262 52 L300 30 L344 56 L372 46 L440 72 Z" fill={color} />
      <path d="M150 8 L166 20 L158 18 L151 25 L143 18 L136 20 Z M300 30 L310 37 L304 36 L299 40 L294 36 L290 37 Z" fill="#fff" opacity=".95" />
    </svg>
  );
}

/** Tints used for mountain-edge panels. */
export const TINT = { apricot: '#FFE8D6', leaf: '#E3F1E6', river: '#E4ECF7', rose: '#FBE4E6', millet: '#F3ECDD', dusk: '#ECE6F6' } as const;

/** A page's opening block: title, a line under it, an optional action and extra content, on a tinted panel with the ridge. */
export function PageHead({ title, text, tint = TINT.apricot, action, children }: { title: ReactNode; text?: ReactNode; tint?: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="relative mt-12 rounded-2xl px-5 py-5 sm:mt-16 sm:rounded-3xl sm:px-8 sm:py-7" style={{ background: tint }}>
      <Ridge color={tint} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] font-bold leading-tight tracking-tight sm:text-[32px]">{title}</h1>
          {text && <p className="mt-1 max-w-[60ch] text-[15px] text-ink/70">{text}</p>}
        </div>
        {action}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** A content panel that can carry the ridge. */
export function TintPanel({ tint, title, action, children, className = '' }: { tint?: string; title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`relative rounded-2xl p-4 sm:rounded-3xl sm:p-6 ${tint ? 'mt-14 sm:mt-20' : 'mt-4'} ${className}`} style={{ background: tint ?? '#fff' }}>
      {tint && <Ridge color={tint} />}
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3 px-1 sm:mb-4">
          {title && <h2 className="text-[19px] font-bold tracking-tight sm:text-[22px]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
