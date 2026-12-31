'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ErrorNote, Field, Spinner, useAction } from '@/components/ui';
import { PasswordInput } from '@/components/auth';
import { api, setTokens } from '@/lib/api';
import { useMe } from '@/lib/hooks';
import { IconBag, IconBike, IconHeart, IconStore, IconWallet } from '@/components/icons';
import { initials } from '@/components/Cover';

export default function AccountPage() {
  const router = useRouter();
  const { me, loading, reload } = useMe();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const profile = useAction();
  const pw = useAction();
  const del = useAction();
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    if (!loading && !me) router.replace('/login?next=/account');
    if (me) {
      setName(me.name ?? '');
      setEmail(me.email ?? '');
    }
  }, [me, loading, router]);

  if (loading || !me) return <Spinner />;

  const tiles = [
    { href: '/orders', label: 'My orders', text: 'Track, reorder, receipts', Icon: IconBag },
    { href: '/saved', label: 'Saved', text: 'Stores and items you liked', Icon: IconHeart },
    { href: '/wallet', label: 'Wallet', text: 'Balance and top-ups', Icon: IconWallet },
  ];
  const partner = [
    { href: '/vendor', label: me.role === 'vendor' ? 'My store' : 'Sell on Xaritoo', text: me.role === 'vendor' ? 'Orders, menu and payouts' : 'Open your shop to customers in your city', Icon: IconStore },
    { href: '/rider', label: me.role === 'rider' ? 'Rider app' : 'Ride with Xaritoo', text: me.role === 'rider' ? 'Jobs and earnings' : 'Choose your hours and deliver near home', Icon: IconBike },
  ];
  const who = me.name || me.email || me.phone || 'Customer';

  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4">
      <h1 className="sr-only">Account</h1>
      <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-ink p-5 text-white sm:p-6">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand text-2xl font-bold text-ink">{initials(who)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-white/70">Namaste,</p>
          <p className="truncate text-[22px] font-bold leading-tight">{me.name || 'Xaritoo customer'}</p>
          <p className="truncate text-sm text-white/70">{[me.email, me.phone].filter(Boolean).join('  |  ')}</p>
        </div>
        {me.role === 'admin' && <Link href="/admin" className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">Admin</Link>}
      </section>

      <nav aria-label="Your account" className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {tiles.map(({ href, label, text, Icon }) => (
          <Link key={href} href={href} className="group rounded-2xl bg-white p-3.5 transition-shadow hover:shadow-[var(--shadow-card)] sm:p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand-text"><Icon className="h-5 w-5" /></span>
            <span className="mt-3 block font-bold group-hover:text-brand-text">{label}</span>
            <span className="mt-0.5 hidden text-sm text-slate sm:block">{text}</span>
          </Link>
        ))}
      </nav>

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

      <details className="group rounded-2xl border border-line bg-white p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-bold">{me.hasPassword ? 'Change password' : 'Set a password'}<span aria-hidden className="text-slate transition-transform group-open:rotate-90">›</span></summary>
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
      </details>

      <section className="grid gap-2.5 sm:grid-cols-2 sm:gap-4" aria-label="Work with Xaritoo">
        {partner.map(({ href, label, text, Icon }) => (
          <Link key={href} href={href} className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-4 hover:border-brand">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-bg text-ink"><Icon className="h-6 w-6" /></span>
            <span className="min-w-0 flex-1"><span className="block font-bold group-hover:text-brand-text">{label}</span><span className="block text-sm text-slate">{text}</span></span>
            <span aria-hidden className="text-slate">›</span>
          </Link>
        ))}
      </section>
      <button className="w-full rounded-2xl border border-line bg-white px-5 py-4 text-left font-semibold text-crimson hover:bg-bg" onClick={() => { setTokens(null); router.replace('/'); }}>Log out</button>
      {me.role === 'customer' && (
        <details className="rounded-2xl border border-line bg-white p-5">
          <summary className="cursor-pointer text-sm font-semibold text-slate">Delete account</summary>
          <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); del.run(async () => { await api('/me', { method: 'DELETE' }); setTokens(null); window.location.replace('/'); }); }}>
            <p className="text-sm text-slate">Your name, email, mobile number and saved addresses are erased and you cannot log in again. This cannot be undone. <Link className="underline" href="/delete-account">What we keep</Link></p>
            <Field label="Type DELETE to confirm"><input className="input" autoComplete="off" autoCapitalize="characters" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
            <ErrorNote error={del.error} />
            <button className="btn-danger" disabled={del.busy || confirm.trim().toUpperCase() !== 'DELETE'}>{del.busy ? 'Deleting…' : 'Delete my account'}</button>
          </form>
        </details>
      )}
    </div>
  );
}
