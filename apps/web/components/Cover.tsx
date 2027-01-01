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

/** The part of a product name worth printing big: no pack size, no more than five words. */
const label = (name: string) => name.split(',')[0].split(/\s+/).slice(0, 5).join(' ');

/** Fills its parent. `size` sets how big the lettering is. */
export default function Cover({ name, size = 'md', className = '' }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const t = toneFor(name);
  if (size === 'sm') {
    return <div aria-hidden className={`display flex h-full w-full items-center justify-center text-[20px] ${className}`} style={{ background: t.bg, color: t.fg }}>{initials(name)}</div>;
  }
  return (
    <div aria-hidden className={`flex h-full w-full items-start p-[9%] pr-[22%] ${className}`} style={{ background: t.bg, color: t.fg }}>
      <span className={`display text-balance break-words ${size === 'lg' ? 'text-[34px] sm:text-[44px]' : 'text-[24px] lg:text-[28px]'}`}>{label(name)}</span>
    </div>
  );
}
