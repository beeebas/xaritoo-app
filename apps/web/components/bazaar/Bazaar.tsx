'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Shop } from './scene';

/**
 * A small 3D bazaar built from the services open in this city. Shops can be clicked and the block
 * turned by dragging. It loads after the page is usable, pauses off screen, holds still for people
 * who asked for less motion, and shows a picture instead on data saver or without WebGL.
 */
export default function Bazaar({ shops, className = '' }: { shops: Shop[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const [tip, setTip] = useState<{ name: string; x: number; y: number } | null>(null);
  const [state, setState] = useState<'wait' | 'on' | 'off'>('wait');
  const key = shops.map((s) => s.slug).join();

  useEffect(() => {
    if (!ref.current || !shops.length) return;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) { setState('off'); return; }
    let stop: (() => void) | undefined; let gone = false;
    const canvas = ref.current;
    const go = async () => {
      try {
        const [{ startBazaar }] = await Promise.all([import('./scene'), document.fonts.load('700 84px "Anek Devanagari Variable"', 'पसल').catch(() => undefined)]);
        if (gone) return;
        stop = startBazaar(canvas, {
          shops, still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onHover: (s, x, y) => setTip(s ? { name: s.name, x, y } : null),
          onPick: (s) => router.push(s.href),
        });
        setState('on');
      } catch { if (!gone) setState('off'); }
    };
    const idle = window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 1500 }) : window.setTimeout(go, 300);
    return () => { gone = true; if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else clearTimeout(idle); stop?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <div className={`relative ${className}`} aria-hidden>
      {state === 'off' && <img src="/brand/bazaar.webp" alt="" className="absolute inset-0 h-full w-full object-contain" />}
      <canvas ref={ref} className={`absolute inset-0 h-full w-full ${state === 'off' ? 'hidden' : ''}`} style={{ touchAction: 'pan-y' }} />
      {tip && <span className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-3 py-1.5 text-[15px] font-semibold text-white" style={{ left: tip.x, top: tip.y - 76 }}>{tip.name}</span>}
    </div>
  );
}
