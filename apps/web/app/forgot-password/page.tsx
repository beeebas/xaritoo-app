'use client';

import { useState } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import { AuthCard } from '@/components/auth';
import { ErrorNote, Field, useAction } from '@/components/ui';
import { api } from '@/lib/api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const a = useAction();
  return (
    <>
      <Header />
      <main className="px-3">
        <AuthCard title="Forgot your password?" lead="We will email you a link to set a new one."
          footer={<>Remembered it? <Link className="font-semibold text-brand-text hover:underline" href="/login">Log in</Link></>}>
          {sent ? (
            <div role="status" className="space-y-3">
              <p>If <b className="break-all">{email}</b> has a Xaritoo account, a link is on its way. It works for one hour.</p>
              <p className="text-sm text-slate">Nothing after a few minutes? Check your spam folder.</p>
              <button type="button" className="text-sm font-semibold text-brand-text hover:underline" onClick={() => setSent(false)}>Try another email</button>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run(async () => { await api('/auth/password/forgot', { body: { email } }); setSent(true); }); }}>
              <Field label="Email"><input className="input" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <ErrorNote error={a.error} />
              <button className="btn-primary w-full py-3 text-base" disabled={a.busy || !email}>{a.busy ? 'Sending…' : 'Email me a link'}</button>
            </form>
          )}
        </AuthCard>
      </main>
    </>
  );
}
