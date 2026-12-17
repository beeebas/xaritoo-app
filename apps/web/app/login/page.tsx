'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import { ErrorNote, Field, useAction } from '@/components/ui';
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
    <div className="mx-auto mt-16 max-w-sm card space-y-4">
      <h1 className="text-xl font-bold">Log in or sign up</h1>
      {!sent ? (
        <>
          <Field label="Mobile number">
            <input className="input" inputMode="tel" placeholder="98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <button className="btn-primary w-full" disabled={a.busy || phone.length < 10} onClick={request}>Send code</button>
        </>
      ) : (
        <>
          <p className="text-sm text-stone-600">We sent a 6-digit code to {phone}.</p>
          {sent.devCode && <p className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">Test mode: code filled in automatically.</p>}
          <Field label="Code">
            <input className="input tracking-widest" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          <Field label="Your name (new accounts)">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <button className="btn-primary w-full" disabled={a.busy || code.length < 4} onClick={verify}>Continue</button>
          <button className="text-sm text-stone-500 hover:underline" onClick={() => setSent(null)}>Change number</button>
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
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
