'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import { ErrorNote, Field, useAction } from '@/components/ui';
import { AuthCard, GoogleButton, OrLine, PasswordInput, useAuthConfig, useFinishLogin } from '@/components/auth';
import { api } from '@/lib/api';

function EmailLogin({ next, canReset }: { next: string; canReset: boolean }) {
  const finish = useFinishLogin(next);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const a = useAction();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run(async () => finish(await api('/auth/login', { body: { email, password } }))); }}>
      <Field label="Email">
        <input className="input" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <label className="block">
        <span className="label">Password</span>
        <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
      </label>
      <ErrorNote error={a.error} />
      <button className="btn-primary w-full py-3 text-base" disabled={a.busy || !email || !password}>{a.busy ? 'Logging in…' : 'Log in'}</button>
      {canReset
        ? <p className="text-sm"><Link className="font-semibold text-brand-text hover:underline" href="/forgot-password">Forgot your password?</Link></p>
        : <p className="text-xs text-slate">Forgot your password? <Link className="underline" href="/contact">Contact us</Link> and we will help.</p>}
    </form>
  );
}

function PhoneLogin({ next }: { next: string }) {
  const finish = useFinishLogin(next);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [sent, setSent] = useState<{ devCode?: string } | null>(null);
  const a = useAction();

  const request = () =>
    a.run(async () => {
      const r = await api<{ devCode?: string }>('/auth/otp/request', { body: { phone } });
      setSent(r);
      if (r.devCode) setCode(r.devCode);
    });
  const verify = () => a.run(async () => finish(await api('/auth/otp/verify', { body: { phone, code, name: name || undefined } })));

  if (!sent)
    return (
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); request(); }}>
        <Field label="Mobile number">
          <div className="flex items-center rounded-[10px] border border-line focus-within:border-brand"><span className="border-r border-line px-3 text-sm font-semibold text-slate">+977</span><input className="h-12 w-full bg-transparent px-3 text-base outline-none" inputMode="tel" autoComplete="tel" placeholder="98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
        </Field>
        <ErrorNote error={a.error} />
        <button className="btn-primary w-full py-3 text-base" disabled={a.busy || phone.length < 10}>Send code</button>
      </form>
    );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); verify(); }}>
      <p className="text-sm text-slate">We sent a 6-digit code to {phone}.</p>
      {sent.devCode && <p className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">Test mode: code filled in automatically.</p>}
      <Field label="Code">
        <input className="input tracking-widest" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      <Field label="Your name (new accounts)">
        <input className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <ErrorNote error={a.error} />
      <button className="btn-primary w-full py-3 text-base" disabled={a.busy || code.length < 4}>Continue</button>
      <button type="button" className="text-sm text-slate hover:underline" onClick={() => setSent(null)}>Change number</button>
    </form>
  );
}

function LoginForm() {
  const params = useSearchParams();
  const next = params.get('next') ?? '/';
  const [tab, setTab] = useState<'email' | 'phone'>(params.get('tab') === 'phone' ? 'phone' : 'email');
  const [googleShown, setGoogleShown] = useState(false);
  const finish = useFinishLogin(next);
  const g = useAction();
  const cfg = useAuthConfig();
  // Hidden while SMS is not set up, since no code would arrive. Admins can always reach it.
  const phoneOn = cfg?.phone !== false || next.startsWith('/admin');
  const shown = phoneOn ? tab : 'email';
  const q = next !== '/' ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <AuthCard
      title="Log in"
      lead="Welcome back to Xaritoo."
      footer={<>New to Xaritoo? <Link className="font-semibold text-brand-text hover:underline" href={`/signup${q}`}>Create an account</Link></>}
    >
      <GoogleButton text="signin_with" onShown={setGoogleShown} onCredential={(credential) => g.run(async () => finish(await api('/auth/google', { body: { credential } })))} />
      <ErrorNote error={g.error} />
      {googleShown && <OrLine />}
      {phoneOn && <div className="grid grid-cols-2 rounded-full bg-bg p-1 text-sm font-semibold" role="tablist">
        {(['email', 'phone'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`rounded-full py-2 ${tab === t ? 'bg-white text-ink shadow-sm' : 'text-slate'}`} onClick={() => setTab(t)}>
            {t === 'email' ? 'Email' : 'Mobile code'}
          </button>
        ))}
      </div>}
      {shown === 'email' ? <EmailLogin next={next} canReset={!!cfg?.passwordReset} /> : <PhoneLogin next={next} />}
      <p className="text-center text-xs text-slate">By continuing you agree to the <Link className="underline" href="/terms">terms</Link> and <Link className="underline" href="/privacy">privacy policy</Link>.</p>
    </AuthCard>
  );
}

export default function LoginPage() {
  return (
    <>
      <Header />
      <main className="px-3">
        <Suspense>
          <LoginForm />
        </Suspense>
      </main>
    </>
  );
}
