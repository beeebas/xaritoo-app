'use client';

import { ReactNode, useState } from 'react';
import { STATUS_COLOR, STATUS_LABEL } from '@/lib/format';

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

export function Status({ value }: { value: string }) {
  return <span className={`badge ${STATUS_COLOR[value] ?? 'bg-stone-100 text-stone-700'}`}>{STATUS_LABEL[value] ?? value}</span>;
}

export function ErrorNote({ error }: { error?: string | null }) {
  if (!error) return null;
  return <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">{children}</div>;
}

export function Spinner() {
  return <div className="py-10 text-center text-sm text-stone-500">Loading…</div>;
}

/** Wraps an async action with busy state and error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  async function run<T>(fn: () => Promise<T>, okMessage?: string): Promise<T | undefined> {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const r = await fn();
      if (okMessage) setDone(okMessage);
      return r;
    } catch (e) {
      setError((e as Error).message);
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, done, run, setError };
}

export function Saved({ text }: { text?: string | null }) {
  if (!text) return null;
  return <span className="text-sm text-emerald-700">{text}</span>;
}

export function PageTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-bold">{children}</h1>
      {right}
    </div>
  );
}

/** Shown instead of a page that needs an account. */
export function LoginRequired({ title, text, next }: { title: string; text: string; next: string }) {
  return (
    <div className="mx-auto max-w-md space-y-3 rounded-2xl bg-white p-8 text-center">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-slate">{text}</p>
      <div className="flex flex-wrap justify-center gap-2 pt-1">
        <a className="btn-primary px-6" href={`/login?next=${encodeURIComponent(next)}`}>Log in</a>
        <a className="btn-ghost px-6" href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</a>
      </div>
    </div>
  );
}
