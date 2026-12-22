// One line-icon family for the whole product: 24px grid, 1.75 stroke, round caps.
type P = { className?: string };
const base = {
  fill: 'none', stroke: 'currentColor', strokeWidth: 1.75,
  strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, viewBox: '0 0 24 24',
};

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
export const IconPill = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)" /><path d="m9.5 9.5 5 5" /></svg>
);
export const IconPin = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
);
export const IconCart = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M3 4h2l2.4 11h10.2L20 7H6.2" /><circle cx="9" cy="19.5" r="1.4" /><circle cx="17" cy="19.5" r="1.4" /></svg>
);
export const IconSearch = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
);
export const IconUser = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg>
);
export const IconStore = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M4 9 5.5 4h13L20 9M4 9v11h16V9M4 9h16" /><path d="M10 20v-5h4v5" /></svg>
);
export const IconBike = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><circle cx="5.5" cy="16.5" r="3" /><circle cx="18.5" cy="16.5" r="3" /><path d="M5.5 16.5 9 10h5l4.5 6.5M14 10l-1.5-4H10M9 10l3 6.5h3" /></svg>
);
export const IconTruck = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M2.5 6h11v10h-11zM13.5 9.5h4l3 3.5V16h-7" /><circle cx="6.5" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></svg>
);
export const IconTool = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M14.5 5.5a4 4 0 0 0 4.8 4.8L13 16.6 7.4 22 2 16.6 7.4 11l6.3-6.3a4 4 0 0 0 .8.8Z" /><path d="m5 19 2-2" /></svg>
);
export const IconBuilding = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M4 21V5l8-2v18M12 8h8v13M2 21h20M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2" /></svg>
);
export const IconTag = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M3 12V4h8l10 10-8 8L3 12Z" /><circle cx="7.5" cy="8" r="1.3" /></svg>
);
export const IconShield = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M12 3 4.5 6v6c0 4.4 3.2 7.8 7.5 9 4.3-1.2 7.5-4.6 7.5-9V6L12 3Z" /><path d="m8.8 12 2.2 2.2 4.2-4.4" /></svg>
);
export const IconWallet = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M4 7h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11" /><path d="M16 13.5h.01" /></svg>
);
export const IconChat = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M4 5h16v11H9l-5 4V5Z" /></svg>
);
export const IconArrow = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const IconClose = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const IconMenu = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
);

/** The official round logo artwork from Brand Kit v1.0. Never redrawn. */
export const Logo = ({ className }: P) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/brand/xaritoo-logo-round-160.png" alt="Xaritoo" width={160} height={160} className={className} />
);
export const IconHeart = ({ className, filled }: P & { filled?: boolean }) => (
  <svg {...base} fill={filled ? 'currentColor' : 'none'} className={className} aria-hidden><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
);
export const IconRepeat = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><path d="M4 12a8 8 0 0 1 13.7-5.6L20 9" /><path d="M20 4v5h-5" /><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15" /><path d="M4 20v-5h5" /></svg>
);
export const IconClock = ({ className }: P) => (
  <svg {...base} className={className} aria-hidden><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
);
/** Google's four-colour G, for the sign-in button. */
export const IconGoogle = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
    <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
);
