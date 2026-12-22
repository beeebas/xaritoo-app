'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ErrorNote, Field, Spinner, useAction } from '@/components/ui';
import { PasswordInput } from '@/components/auth';
import { api, setTokens } from '@/lib/api';
import { useMe } from '@/lib/hooks';

export default function AccountPage() {
  const router = useRouter();
  const { me, loading, reload } = useMe();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const profile = useAction();
  const pw = useAction();

  useEffect(() => {
    if (!loading && !me) router.replace('/login?next=/account');
    if (me) {
      setName(me.name ?? '');
      setEmail(me.email ?? '');
    }
  }, [me, loading, router]);

  if (loading || !me) return <Spinner />;

  const links = [
    { href: '/orders', label: 'My orders' },
    { href: '/saved', label: 'Saved stores and items' },
    { href: '/wallet', label: 'Wallet and points' },
    { href: '/vendor', label: me.role === 'vendor' ? 'My store' : 'Sell on Xaritoo' },
    { href: '/rider', label: me.role === 'rider' ? 'Rider app' : 'Ride with Xaritoo' },
    ...(me.role === 'admin' ? [{ href: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-4">
      <h1 className="display text-2xl font-bold">Account</h1>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg font-bold">Profile</h2>
        <form
          className="mt-4 grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            profile.run(async () => {
              await api('/me', { method: 'PATCH', body: { name, ...(email ? { email } : {}) } });
              await reload();
            }, 'Profile saved');
          }}
        >
          <Field label="Name"><input className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Email" hint={me.emailVerified ? 'Confirmed with Google' : me.email ? 'Not confirmed yet' : undefined}>
            <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Mobile number" hint={me.phone ? undefined : 'Log in once with a mobile code to add one.'}>
            <input className="input bg-bg" value={me.phone ?? 'Not added'} readOnly />
          </Field>
          <div className="flex items-end">
            <button className="btn-primary w-full py-3" disabled={profile.busy}>Save profile</button>
          </div>
          <div className="sm:col-span-2">
            <ErrorNote error={profile.error} />
            {profile.done && <p className="text-sm text-emerald-700">{profile.done}</p>}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg font-bold">{me.hasPassword ? 'Change password' : 'Set a password'}</h2>
        <p className="mt-1 text-sm text-slate">
          {me.hasPassword ? 'You log in with your email and this password.' : 'Add a password so you can also log in with your email.'}
          {me.google && ' Google sign-in stays on.'}
        </p>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            pw.run(async () => {
              await api('/me/password', { body: { password, ...(me.hasPassword ? { current } : {}) } });
              setCurrent('');
              setPassword('');
              await reload();
            }, 'Password saved');
          }}
        >
          {me.hasPassword && (
            <label className="block"><span className="label">Current password</span><PasswordInput value={current} onChange={setCurrent} autoComplete="current-password" /></label>
          )}
          <label className="block"><span className="label">New password</span><PasswordInput value={password} onChange={setPassword} autoComplete="new-password" /><span className="mt-1 block text-xs text-slate">At least 8 characters.</span></label>
          <ErrorNote error={pw.error} />
          {pw.done && <p className="text-sm text-emerald-700">{pw.done}</p>}
          <button className="btn-primary px-6 py-3" disabled={pw.busy || password.length < 8 || !me.email}>Save password</button>
          {!me.email && <p className="text-xs text-slate">Add your email above first.</p>}
        </form>
      </section>

      <section className="divide-y divide-line rounded-2xl border border-line bg-white">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="flex items-center justify-between px-5 py-4 font-medium hover:bg-bg">
            {l.label}<span aria-hidden className="text-slate">›</span>
          </Link>
        ))}
        <button className="block w-full px-5 py-4 text-left font-medium text-crimson hover:bg-bg" onClick={() => { setTokens(null); router.replace('/'); }}>Log out</button>
      </section>
    </div>
  );
}
