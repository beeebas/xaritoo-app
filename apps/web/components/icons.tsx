type P = { className?: string };
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, viewBox: '0 0 24 24' };

export const IconBowl = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M3 11h18a9 9 0 0 1-18 0Z" /><path d="M8 20h8" /><path d="M14 3 9 11M18 4l-5 7" /></svg>
);
export const IconBasket = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M3 9h18l-2 10a2 2 0 0 1-2 1.6H7A2 2 0 0 1 5 19L3 9Z" /><path d="m8 9 4-6 4 6M9 13v4M15 13v4M12 13v4" /></svg>
);
export const IconBag = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
);
export const IconBox = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9M8 5.3l8 4.5" /></svg>
);
export const IconPin = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
);
export const IconCart = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M3 4h2l2.4 11h10.2L20 7H6.2" /><circle cx="9" cy="19.5" r="1.4" /><circle cx="17" cy="19.5" r="1.4" /></svg>
);
export const IconStore = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M4 9 5.5 4h13L20 9M4 9v11h16V9M4 9h16" /><path d="M10 20v-5h4v5" /></svg>
);
export const IconBike = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><circle cx="5.5" cy="16.5" r="3" /><circle cx="18.5" cy="16.5" r="3" /><path d="M5.5 16.5 9 10h5l4.5 6.5M14 10l-1.5-4H10M9 10l3 6.5h3" /></svg>
);
export const IconArrow = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

/** Small woven diamond used as the logo mark. */
export const Mark = ({ className }: P) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden>
    <path d="M14 1 27 14 14 27 1 14Z" fill="var(--brand)" />
    <path d="M14 7 21 14 14 21 7 14Z" fill="var(--marigold)" />
    <path d="M14 11 17 14 14 17 11 14Z" fill="var(--ink)" />
  </svg>
);
