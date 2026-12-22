'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import { ErrorNote, Field, useAction } from '@/components/ui';
import { Logo } from '@/components/icons';
import { api, setTokens } from '@/lib/api';

function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get('next') ?? '/';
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

  const verify = () =>
    a.run(async () => {
      const r = await api('/auth/otp/verify', { body: { phone, code, name: name || undefined } });
      setTokens({ accessToken: r.accessToken, refreshToken: r.refreshToken, role: r.role });
      const dest = next !== '/' ? next : r.role === 'admin' ? '/admin' : r.role === 'vendor' ? '/vendor' : r.role === 'rider' ? '/rider' : '/shop';
      router.replace(dest);
    });

  return (
    <div className="mx-auto my-8 max-w-sm space-y-4 rounded-2xl bg-white p-6 sm:my-16 sm:p-8">
      <Logo className="h-12 w-12" />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Log in or sign up</h1>
        <p className="mt-1 text-slate">Enter your mobile number. We&apos;ll text you a code, no password needed.</p>
      </div>
      {!sent ? (
        <>
          <Field label="Mobile number">
            <div className="flex items-center rounded-[10px] border border-line focus-within:border-brand"><span className="border-r border-line px-3 text-sm font-semibold text-slate">+977</span><input className="h-12 w-full bg-transparent px-3 text-base outline-none" inputMode="tel" autoComplete="tel" placeholder="98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          </Field>
          <button className="btn-primary w-full py-3 text-base" disabled={a.busy || phone.length < 10} onClick={request}>Send code</button>
          <p className="text-center text-xs text-slate">By continuing you agree to Xaritoo&apos;s terms and privacy policy.</p>
        </>
      ) : (
        <>
          <p className="text-sm text-slate">We sent a 6-digit code to {phone}.</p>
          {sent.devCode && <p className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">Test mode: code filled in automatically.</p>}
          <Field label="Code">
            <input className="input tracking-widest" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          <Field label="Your name (new accounts)">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <button className="btn-primary w-full py-3 text-base" disabled={a.busy || code.length < 4} onClick={verify}>Continue</button>
          <button className="text-sm text-slate hover:underline" onClick={() => setSent(null)}>Change number</button>
        </>
      )}
      <ErrorNote error={a.error} />
    </div>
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
