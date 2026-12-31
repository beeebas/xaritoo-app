'use client';

import { useEffect, useState } from 'react';
import { inApp } from '@/lib/native';
import { IconClose } from './icons';

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = 'xr.install.dismissed';

/**
 * Registers the service worker and, on phones, offers to install the app:
 * one tap on Android, and Share then Add to Home Screen on iPhone.
 */
export default function InstallApp() {
  const [evt, setEvt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    if (inApp()) return;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone;
    let dismissed = false;
    try { dismissed = Number(localStorage.getItem(KEY) ?? 0) > Date.now() - 14 * 86_400_000; } catch { /* private mode */ }
    if (standalone || dismissed || window.innerWidth > 900) return;
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as PromptEvent); setShow(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    if (isIos) { setIos(true); const t = setTimeout(() => setShow(true), 4000); return () => { clearTimeout(t); window.removeEventListener('beforeinstallprompt', onPrompt); }; }
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const close = () => { setShow(false); try { localStorage.setItem(KEY, String(Date.now())); } catch { /* ignore */ } };
  if (!show) return null;
  return (
    <div role="dialog" aria-label="Install the Xaritoo app" className="fixed inset-x-3 bottom-[76px] z-50 flex items-center gap-3 rounded-2xl bg-ink p-3 text-white shadow-[0_18px_40px_rgba(16,40,74,.35)] animate-[fade_.2s_ease] lg:hidden">
      <img src="/brand/xaritoo-pwa-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold">Get the Xaritoo app</div>
        <div className="text-white/75">{ios ? 'Tap Share, then Add to Home Screen.' : 'Faster ordering, right from your home screen.'}</div>
      </div>
      {!ios && evt && (
        <button className="shrink-0 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-ink" onClick={async () => { await evt.prompt(); await evt.userChoice; setEvt(null); close(); }}>Install</button>
      )}
      <button aria-label="Not now" className="shrink-0 rounded-full p-1.5 text-white/70 hover:text-white" onClick={close}><IconClose className="h-5 w-5" /></button>
    </div>
  );
}
