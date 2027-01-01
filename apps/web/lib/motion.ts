'use client';

import { PointerEvent, useEffect, useRef } from 'react';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Throws a copy of the product's photo in an arc into whichever cart icon is on screen. */
export function flyToCart(from: HTMLElement) {
  if (calm()) return;
  const src = from.closest('article')?.querySelector<HTMLElement>('[data-photo]');
  const cart = [...document.querySelectorAll<HTMLElement>('[data-cart]')].find((e) => { const b = e.getBoundingClientRect(); return b.width && b.top >= 0 && b.bottom <= innerHeight; });
  if (!src || !cart || !src.animate) return;
  const a = src.getBoundingClientRect(), b = cart.getBoundingClientRect();
  const size = Math.min(a.width, 150);
  const c = src.cloneNode(true) as HTMLElement;
  c.removeAttribute('data-photo');
  c.style.cssText = `position:fixed;z-index:60;pointer-events:none;margin:0;border-radius:14px;overflow:hidden;background:#fff;left:${a.left + (a.width - size) / 2}px;top:${a.top + (a.height - size) / 2}px;width:${size}px;height:${size}px;box-shadow:0 14px 30px rgba(16,40,74,.28)`;
  document.body.append(c);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const frames = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, u = 1 - t;
    // Downwards (phone tab bar) it is tossed up first; upwards it swings out and then climbs, never leaving the screen.
    const y = dy > 0 ? 2 * u * t * -110 + t * t * dy : 2 * u * t * dy * 0.3 + t * t * dy;
    return { transform: `translate(${t * dx}px,${y}px) rotate(${t * 200}deg) scale(${1 - t * 0.86})`, opacity: t > 0.9 ? 0.4 : 1 };
  });
  c.animate(frames, { duration: 620, easing: 'cubic-bezier(.4,.05,.7,1)' }).finished.catch(() => undefined).then(() => {
    c.remove();
    cart.animate([{ transform: 'none' }, { transform: 'scale(1.3) rotate(-10deg)' }, { transform: 'scale(.94) rotate(5deg)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
  });
}

/** Leans a card towards the mouse. Does nothing on touch screens. */
export const tilt = {
  onPointerMove(e: PointerEvent<HTMLElement>) {
    if (e.pointerType !== 'mouse') return;
    const el = e.currentTarget, b = el.getBoundingClientRect();
    el.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 16}deg`);
    el.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 14}deg`);
  },
  onPointerLeave(e: PointerEvent<HTMLElement>) {
    e.currentTarget.style.removeProperty('--ry');
    e.currentTarget.style.removeProperty('--rx');
  },
};

/** Writes how far an element has travelled up the screen (0 to 1) into its --p variable. */
export function useTravel<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (calm()) { el.style.setProperty('--p', '1'); return; }
    let raf = 0;
    const set = () => { raf = 0; const b = el.getBoundingClientRect(); const p = (innerHeight * 0.92 - b.top) / (innerHeight * 0.55); el.style.setProperty('--p', String(Math.min(1, Math.max(0, p)))); };
    const on = () => { raf ||= requestAnimationFrame(set); };
    set(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', on); removeEventListener('resize', on); };
  }, []);
  return ref;
}
