'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import { AuthCard, PasswordInput, useFinishLogin } from '@/components/auth';
import { ErrorNote, useAction } from '@/components/ui';
import { api } from '@/lib/api';

function Reset() {
  const fromUrl = useSearchParams().get('token') ?? '';
  const [token] = useState(fromUrl);
  const [password, setPassword] = useState('');
  const finish = useFinishLogin('/');
  const a = useAction();
  // Takes the one-time token out of the address bar and the browser history.
  useEffect(() => { if (fromUrl) window.history.replaceState(null, '', '/reset-password'); }, [fromUrl]);
  return (
    <AuthCard title="Set a new password" lead="You will be logged out on your other devices."
      footer={<>Link not working? <Link className="font-semibold text-brand-text hover:underline" href="/forgot-password">Get a new one</Link></>}>
      {token ? (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run(async () => finish(await api('/auth/password/reset', { body: { token, password } }))); }}>
          <label className="block">
            <span className="label">New password</span>
            <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
            <span className="mt-1 block text-xs text-slate">At least 8 characters.</span>
          </label>
          <ErrorNote error={a.error} />
          <button className="btn-primary w-full py-3 text-base" disabled={a.busy || password.length < 8}>{a.busy ? 'Saving…' : 'Save and log in'}</button>
        </form>
      ) : <p>Open the link from your email to set a new password.</p>}
    </AuthCard>
  );
}

export default function ResetPassword() {
  return (
    <>
      <Header />
      <main className="px-3"><Suspense><Reset /></Suspense></main>
    </>
  );
}
