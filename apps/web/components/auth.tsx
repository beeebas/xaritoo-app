'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Logo } from '@/components/icons';
import { api, setTokens } from '@/lib/api';

type AuthResult = { accessToken: string; refreshToken: string; role: string };

/** Stores the login and sends the person where they were going, or to their role's home. */
export function useFinishLogin(next: string) {
  const router = useRouter();
  return (r: AuthResult) => {
    setTokens({ accessToken: r.accessToken, refreshToken: r.refreshToken, role: r.role });
    const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';
    const dest = safeNext !== '/' ? safeNext : r.role === 'admin' ? '/admin' : r.role === 'vendor' ? '/vendor' : r.role === 'rider' ? '/rider' : '/';
    router.replace(dest);
  };
}

type Gsi = {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};

let configPromise: Promise<string | null> | null = null;
const googleClientId = () =>
  (configPromise ??= api<{ googleClientId: string | null }>('/auth/config').then((c) => c.googleClientId).catch(() => null));

let scriptPromise: Promise<Gsi | null> | null = null;
function loadGsi(): Promise<Gsi | null> {
  return (scriptPromise ??= new Promise((resolve) => {
    const w = window as unknown as { google?: Gsi };
    if (w.google?.accounts) return resolve(w.google);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve(w.google ?? null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  }));
}

/**
 * Google's own sign-in button. Renders nothing until GOOGLE_CLIENT_ID is set on the API,
 * so the page never shows a button that cannot work.
 */
export function GoogleButton({ text, onCredential, onShown }: { text: 'signin_with' | 'signup_with' | 'continue_with'; onCredential: (credential: string) => void; onShown?: (shown: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const id = await googleClientId();
      const g = id ? await loadGsi() : null;
      if (!live || !id || !g || !box.current) return onShown?.(false);
      g.accounts.id.initialize({ client_id: id, callback: (r) => cb.current(r.credential) });
      const width = Math.min(box.current.offsetWidth || 320, 400);
      g.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', shape: 'pill', text, width, logo_alignment: 'center' });
      setShown(true);
      onShown?.(true);
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return <div ref={box} className={shown ? 'flex min-h-[44px] justify-center' : 'hidden'} />;
}

export function OrLine() {
  return (
    <div className="flex items-center gap-3 text-xs text-slate" role="separator">
      <span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" />
    </div>
  );
}

export function PasswordInput({ value, onChange, autoComplete, id }: { value: string; onChange: (v: string) => void; autoComplete: string; id?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex items-center rounded-[10px] border border-line bg-white focus-within:border-brand">
      <input id={id} className="h-12 w-full bg-transparent px-3 text-base outline-none" type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="px-3 text-sm font-semibold text-slate hover:text-ink" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
    </div>
  );
}

export function AuthCard({ title, lead, children, footer }: { title: string; lead: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto my-6 max-w-[420px] sm:my-14">
      <div className="space-y-5 rounded-2xl border border-line bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <Logo className="h-10 w-10" />
          <div>
            <h1 className="display text-2xl font-bold leading-tight">{title}</h1>
            <p className="text-sm text-slate">{lead}</p>
          </div>
        </div>
        {children}
      </div>
      {footer && <div className="mt-4 text-center text-sm text-slate">{footer}</div>}
    </div>
  );
}
