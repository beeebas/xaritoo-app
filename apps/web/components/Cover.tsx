/**
 * Stand-in for a missing photo. Each name gets one of a few warm tones (always the same tone
 * for the same name) with its initials, so a store without photos still looks finished.
 */
const TONES = [
  { bg: '#FFE8D6', fg: '#B4520F', dot: '#FAD3B3' }, // apricot
  { bg: '#E3F1E6', fg: '#2F6B3E', dot: '#C9E4CF' }, // leaf
  { bg: '#E4ECF7', fg: '#284A7A', dot: '#CAD9EE' }, // river
  { bg: '#FBE4E6', fg: '#9B2C3A', dot: '#F4C9CD' }, // rhododendron
  { bg: '#F3ECDD', fg: '#7A5A1E', dot: '#E7DBC0' }, // millet
  { bg: '#ECE6F6', fg: '#553B86', dot: '#DACFEE' }, // dusk
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function initials(name: string) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w && !/^\d/.test(w));
  return ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase() || 'X';
}

export function toneFor(name: string) {
  return TONES[hash(name) % TONES.length];
}

/** Fills its parent. `size` sets how big the initials are. */
export default function Cover({ name, size = 'md', className = '' }: { name: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const t = toneFor(name);
  const text = size === 'lg' ? 'text-[56px] sm:text-[72px]' : size === 'sm' ? 'text-[18px]' : 'text-[34px]';
  return (
    <div
      aria-hidden
      className={`flex h-full w-full items-center justify-center ${className}`}
      style={{ background: `radial-gradient(${t.dot} 1.2px, transparent 1.3px) 0 0 / 14px 14px, ${t.bg}`, color: t.fg }}
    >
      <span className={`font-bold tracking-tight ${text}`}>{initials(name)}</span>
    </div>
  );
}
