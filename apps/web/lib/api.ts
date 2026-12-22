'use client';

/** API base URL is injected at runtime by the root layout, so one build works on any domain. */
export function apiBase(): string {
  if (typeof window === 'undefined') return process.env.API_URL ?? 'http://localhost:4000';
  return (window as unknown as { __API__?: string }).__API__ ?? 'http://localhost:4000';
}

const TOKEN_KEY = 'sa_tokens';
export type Tokens = { accessToken: string; refreshToken: string; role: string };

export function getTokens(): Tokens | null {
  if (typeof window === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null');
  } catch {
    return null;
  }
}
export function setTokens(t: Tokens | null) {
  if (t) localStorage.setItem(TOKEN_KEY, JSON.stringify(t));
  else localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event('auth-changed'));
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  const t = getTokens();
  if (!t) return false;
  refreshing ??= fetch(`${apiBase()}/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: t.refreshToken }),
  })
    .then(async (r) => {
      if (!r.ok) {
        setTokens(null);
        return false;
      }
      setTokens(await r.json());
      return true;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Calls the API under /v1. Refreshes the login once on 401. */
export const VENDOR_STORE_KEY = 'xr.vendor.store';

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}, retry = true): Promise<T> {
  const t = getTokens();
  const headers: Record<string, string> = {};
  if (t) headers.Authorization = `Bearer ${t.accessToken}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  // Owners with several stores: seller requests go to the store picked in the switcher.
  if (path.startsWith('/vendor/') && typeof window !== 'undefined') {
    try { const sid = localStorage.getItem(VENDOR_STORE_KEY); if (sid) headers['X-Store-Id'] = sid; } catch { /* ignore */ }
  }
  const res = await fetch(`${apiBase()}/v1${path}`, {
    method: opts.method ?? (opts.body !== undefined || opts.form ? 'POST' : 'GET'),
    headers,
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
  if (res.status === 401 && retry && t && (await refresh())) return api<T>(path, opts, false);
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? res.statusText;
    throw new ApiError(res.status, msg);
  }
  return data as T;
}

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const r = await api<{ path: string }>('/uploads', { form });
  return `${apiBase()}${r.path}`;
}
