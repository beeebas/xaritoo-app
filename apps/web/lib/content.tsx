'use client';

import Link from 'next/link';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  IconBag, IconBasket, IconBike, IconBowl, IconBox, IconBuilding, IconPill, IconStore, IconTag, IconTool,
} from '@/components/icons';
import { api, apiBase } from './api';

export type PublicModule = {
  id: number; slug: string; name: string; kind: string; active: boolean; comingSoon: boolean;
  tagline: string | null; icon: string | null; color: string | null; sortOrder: number;
};
export type Promo = {
  id: number; placement: string; title: string; subtitle: string | null; ctaLabel: string | null; linkUrl: string | null;
  imageUrl: string | null; bgColor: string | null; textColor: string | null; sponsored: boolean; storeId: number | null;
};
export type SectionKind = 'hero' | 'modules' | 'flash' | 'offers' | 'stores' | 'products' | 'strip' | 'tiles' | 'trust' | 'categories' | 'ranked';
export type HomeSection = { id: string; kind: SectionKind; title: string; subtitle?: string; module?: string; limit?: number; endsAt?: string; active: boolean };
export type HomeData = {
  business: { name: string; logoUrl: string };
  announcement: { active: boolean; text: string; linkUrl: string };
  sections: HomeSection[];
  modules: PublicModule[];
  module: PublicModule | null;
  promotions: { hero: Promo[]; side: Promo[]; strip: Promo[]; module: Promo[] };
};

const cache = new Map<string, Promise<HomeData>>();
/** Home content (or a module page's with a slug). One request per page load, shared by every caller. */
export function loadHome(module?: string) {
  const key = module ?? '';
  if (!cache.has(key)) {
    const p = api<HomeData>(`/home${module ? `?module=${encodeURIComponent(module)}` : ''}`);
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)!;
}

export function useHome(module?: string) {
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    setError(false);
    loadHome(module).then((d) => live && setData(d)).catch(() => live && setError(true));
    return () => { live = false; };
  }, [module]);
  return { data, error };
}

/** Where a module's tile goes. Parcel has its own booking page. */
export const moduleHref = (m: Pick<PublicModule, 'slug' | 'kind'>) => (m.kind === 'parcel' ? '/parcel' : `/shop?module=${m.slug}`);

const ICONS: Record<string, (p: { className?: string }) => ReactNode> = {
  bowl: IconBowl, basket: IconBasket, bag: IconBag, box: IconBox, pill: IconPill, tool: IconTool,
  building: IconBuilding, tag: IconTag, store: IconStore, bike: IconBike,
};
export function ModuleIcon({ icon, className }: { icon: string | null; className?: string }) {
  const I = ICONS[icon ?? ''] ?? IconStore;
  return <I className={className} />;
}

/** Picks readable text (dark ink or white) for a background colour. */
export function inkOn(hex: string | null | undefined) {
  const h = (hex ?? '#FFFFFF').replace('#', '').slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.55 ? '#10284A' : '#FFFFFF';
}

/** Darker shade of a light module colour, for its icon. */
export function deepen(hex: string | null | undefined) {
  const h = (hex ?? '#ECEFF3').replace('#', '').slice(0, 6);
  return '#' + [0, 2, 4].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.45).toString(16).padStart(2, '0')).join('');
}

const seen = new Set<number>();
let queue: number[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
function flush() {
  const ids = queue;
  queue = [];
  timer = null;
  if (!ids.length) return;
  fetch(`${apiBase()}/v1/promotions/views`, {
    method: 'POST', body: JSON.stringify({ ids }), headers: { 'Content-Type': 'application/json' }, keepalive: true,
  }).catch(() => undefined);
}

/** Counts a banner once per page visit, when at least half of it has been on screen. */
export function useSeen(id: number | undefined) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !id || id < 0 || seen.has(id) || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        seen.add(id);
        queue.push(id);
        timer ??= setTimeout(flush, 1500);
        io.disconnect();
      }
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [id]);
  return ref;
}

export function trackClick(id: number) {
  if (id < 0) return;
  // keepalive lets the count finish even though the page is navigating away.
  fetch(`${apiBase()}/v1/promotions/${id}/click`, { method: 'POST', keepalive: true }).catch(() => undefined);
}

/** A banner's link: internal paths use the app router, outside links open in a new tab. */
export function PromoLink({ p, className, style, children }: { p: Promo; className?: string; style?: React.CSSProperties; children: ReactNode }) {
  const ref = useSeen(p.id);
  const href = p.linkUrl || '';
  const setRef = (el: HTMLElement | null) => { ref.current = el; };
  if (!href) return <div ref={setRef} className={className} style={style}>{children}</div>;
  if (href.startsWith('/')) {
    return <Link ref={setRef} href={href} className={className} style={style} onClick={() => trackClick(p.id)}>{children}</Link>;
  }
  return <a ref={setRef} href={href} target="_blank" rel="noopener sponsored" className={className} style={style} onClick={() => trackClick(p.id)}>{children}</a>;
}

export function SponsoredTag({ light }: { light?: boolean }) {
  return <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${light ? 'bg-white/20 text-current' : 'bg-bg text-slate'}`}>Sponsored</span>;
}
