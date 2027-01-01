/**
 * Stand-in for a missing photo. Each name gets one of a few warm tones (always the same tone
 * for the same name) with the name set large on it, like a printed label. Small spots show initials.
 */
const TONES = [
  { bg: '#FFE8D6', fg: '#B4520F' }, // apricot
  { bg: '#E3F1E6', fg: '#2F6B3E' }, // leaf
  { bg: '#E4ECF7', fg: '#284A7A' }, // river
  { bg: '#FBE4E6', fg: '#9B2C3A' }, // rhododendron
  { bg: '#F3ECDD', fg: '#7A5A1E' }, // millet
  { bg: '#ECE6F6', fg: '#553B86' }, // dusk
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function initials(name: string) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w && !/^\d/.test(w));
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || 'X';
}

export function toneFor(name: string) {
  return TONES[hash(name) % TONES.length];
}

/** Fills its parent when there is no photo: the name on a plain ground. */
export default function Cover({ name, size = 'md', className = '' }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  if (size === 'sm') {
    return <div aria-hidden className={`flex h-full w-full items-center justify-center bg-[#eef1f5] text-[15px] font-semibold text-slate ${className}`}>{initials(name)}</div>;
  }
  return (
    <div aria-hidden className={`flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#f5f7f9] p-5 text-center text-slate ${className}`}>
      <svg viewBox="0 0 24 24" className="h-8 w-8 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="8.5" cy="9.5" r="1.7" /><path d="m4 18 5.2-5 3.3 3 3-2.6L20 17" /></svg>
      <span className={`line-clamp-2 font-medium ${size === 'lg' ? 'text-[18px]' : 'text-[13px]'}`}>{name.split(',')[0]}</span>
    </div>
  );
}
