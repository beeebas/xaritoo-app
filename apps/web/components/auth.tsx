'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IconBike, IconHeart, IconShield, IconWallet, Logo } from '@/components/icons';
import { api, setTokens } from '@/lib/api';
import { inApp } from '@/lib/native';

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

export type AuthConfig = { googleClientId: string | null; phone: boolean; passwordReset: boolean };
let configPromise: Promise<AuthConfig | null> | null = null;
const authConfig = () => (configPromise ??= api<AuthConfig>('/auth/config').catch(() => { configPromise = null; return null; }));

/** Which ways of signing in are set up on the server. Null while loading or if it cannot be read. */
export function useAuthConfig() {
  const [c, setC] = useState<AuthConfig | null>(null);
  useEffect(() => { let on = true; authConfig().then((v) => { if (on) setC(v); }); return () => { on = false; }; }, []);
  return c;
}

// Google refuses to sign people in inside an app's web view, so the button stays on the website only.
const googleClientId = async () => (inApp() ? null : (await authConfig())?.googleClientId ?? null);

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

  return <div ref={box} className={shown ? 'flex min-h-[44px] w-full justify-center [&>div]:w-full' : 'hidden'} />;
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

const PERKS = [
  { Icon: IconWallet, t: 'Pay with eSewa, Khalti or cash', d: 'No card needed.' },
  { Icon: IconBike, t: 'Track your rider live', d: 'From the store to your door.' },
  { Icon: IconShield, t: '4-digit delivery code', d: 'Your order goes only to you.' },
  { Icon: IconHeart, t: 'Save favourites, order again', d: 'Your usual order in two taps.' },
];

/** Login and signup frame: brand panel with what you get on wide screens, the form on its own on phones. */
export function AuthCard({ title, lead, children, footer }: { title: string; lead: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto my-4 grid max-w-[980px] overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_rgba(16,40,74,.10)] sm:my-10 lg:grid-cols-[1fr_440px]">
      <aside className="relative hidden overflow-hidden bg-brand p-10 text-ink lg:block">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/15" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-ink/10" aria-hidden />
        <div className="relative">
          <Logo className="h-14 w-14 rounded-full ring-4 ring-white/40" />
          <p className="display mt-8 max-w-[14ch] text-[38px] font-bold leading-[1.05] tracking-tight">Everything your day needs, delivered.</p>
          <p className="mt-3 max-w-[36ch] text-ink/80">Food, groceries, shopping and parcels from businesses in your own city.</p>
          <ul className="mt-8 space-y-4">
            {PERKS.map(({ Icon, t, d }) => (
              <li key={t} className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80"><Icon className="h-5 w-5" /></span>
                <span><span className="block font-semibold">{t}</span><span className="block text-sm text-ink/75">{d}</span></span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="space-y-5 p-6 sm:p-9">
        <div>
          <Logo className="mb-4 h-10 w-10 rounded-full lg:hidden" />
          <h1 className="display text-[28px] font-bold leading-tight">{title}</h1>
          <p className="mt-1 text-slate">{lead}</p>
        </div>
        {children}
        {footer && <div className="border-t border-line pt-4 text-center text-sm text-slate">{footer}</div>}
      </div>
    </div>
  );
}
