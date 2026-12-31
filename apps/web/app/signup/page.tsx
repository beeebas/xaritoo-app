'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import { ErrorNote, Field, useAction } from '@/components/ui';
import { AuthCard, GoogleButton, OrLine, PasswordInput, useAuthConfig, useFinishLogin } from '@/components/auth';
import { api } from '@/lib/api';

function SignupForm() {
  const next = useSearchParams().get('next') ?? '/';
  const finish = useFinishLogin(next);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [googleShown, setGoogleShown] = useState(false);
  const a = useAction();
  const g = useAction();
  const cfg = useAuthConfig();
  const q = next !== '/' ? `?next=${encodeURIComponent(next)}` : '';
  const short = password.length > 0 && password.length < 8;

  return (
    <AuthCard
      title="Create your account"
      lead="Order food, groceries and more across Nepal."
      footer={<>Already have an account? <Link className="font-semibold text-brand-text hover:underline" href={`/login${q}`}>Log in</Link></>}
    >
      <GoogleButton text="signup_with" onShown={setGoogleShown} onCredential={(credential) => g.run(async () => finish(await api('/auth/google', { body: { credential } })))} />
      <ErrorNote error={g.error} />
      {googleShown && <OrLine />}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); a.run(async () => finish(await api('/auth/register', { body: { name, email, password } }))); }}>
        <Field label="Full name">
          <input className="input" autoComplete="name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email">
          <input className="input" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <label className="block">
          <span className="label">Password</span>
          <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
          <span className={`mt-1 block text-xs ${short ? 'text-red-700' : 'text-slate'}`}>At least 8 characters.</span>
        </label>
        <ErrorNote error={a.error} />
        <button className="btn-primary w-full py-3 text-base" disabled={a.busy || name.trim().length < 2 || !email || password.length < 8}>{a.busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      {cfg?.phone && <p className="text-center text-sm text-slate">Prefer your phone? <Link className="font-semibold text-brand-text hover:underline" href={`/login?tab=phone${next !== '/' ? `&next=${encodeURIComponent(next)}` : ''}`}>Sign up with a mobile code</Link></p>}
      <p className="text-center text-xs text-slate">By creating an account you agree to the <Link className="underline" href="/terms">terms</Link> and <Link className="underline" href="/privacy">privacy policy</Link>.</p>
    </AuthCard>
  );
}

export default function SignupPage() {
  return (
    <>
      <Header />
      <main className="px-3">
        <Suspense>
          <SignupForm />
        </Suspense>
      </main>
    </>
  );
}
