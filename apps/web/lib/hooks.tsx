'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, getTokens } from './api';

export type Me = { id: number; phone: string | null; email: string | null; emailVerified: boolean; google: boolean; hasPassword: boolean; name: string | null; role: 'customer' | 'vendor' | 'rider' | 'admin'; walletBalance: number; loyaltyPoints: number };

/** Logged-in user, or null. Re-reads when tokens change. */
export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!getTokens()) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      setMe(await api<Me>('/me'));
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
    window.addEventListener('auth-changed', load);
    return () => window.removeEventListener('auth-changed', load);
  }, [load]);
  return { me, loading, reload: load };
}

/** Loads data from the API with loading and error state. */
export function useApi<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    setError(null);
    try {
      setData(await api<T>(path));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, loading, reload: load, setData };
}

export type Loc = { lat: number; lng: number; line: string };
const LOC_KEY = 'sa_location';
const CITY_KEY = 'xr.city.v1';

/**
 * Browsing area. Customers are never asked for it: it is the city they picked in the header, else the
 * city of their default delivery address, else Kathmandu.
 */
export function getLocation(): Loc | null {
  if (typeof window === 'undefined') return null;
  try {
    const picked = CITIES.find((c) => c.line === localStorage.getItem(CITY_KEY));
    if (picked) return picked;
    const [addr] = JSON.parse(localStorage.getItem('xr.addresses.v1') ?? '[]') as { city?: string; area?: string }[];
    const city = addr && CITIES.find((c) => c.line === addr.city);
    if (city) return { ...city, line: addr.area ? `${addr.area}, ${city.line}` : city.line };
  } catch { /* fall through */ }
  return CITIES[0];
}
/** City chosen in the header. */
export function pickCity(line: string) {
  try { localStorage.setItem(CITY_KEY, line); } catch { /* private mode */ }
  window.dispatchEvent(new Event('location-changed'));
}
/** Kept for callers that changed the default address: tells open pages to reload for the new city. */
export function saveLocation(l: Loc) {
  try { localStorage.setItem(LOC_KEY, JSON.stringify(l)); localStorage.removeItem(CITY_KEY); } catch { /* ignore */ }
  window.dispatchEvent(new Event('location-changed'));
}
export function useLocation() {
  const [loc, setLoc] = useState<Loc | null>(null);
  useEffect(() => {
    setLoc(getLocation());
    const h = () => setLoc(getLocation());
    window.addEventListener('location-changed', h);
    return () => window.removeEventListener('location-changed', h);
  }, []);
  return loc;
}

/** Main launch cities, so customers can pick one without GPS. */
export const CITIES: Loc[] = [
  { line: 'Kathmandu', lat: 27.7172, lng: 85.324 },
  { line: 'Lalitpur', lat: 27.6644, lng: 85.3188 },
  { line: 'Bhaktapur', lat: 27.671, lng: 85.4298 },
  { line: 'Biratnagar', lat: 26.4525, lng: 87.2718 },
  { line: 'Itahari', lat: 26.6646, lng: 87.2718 },
  { line: 'Dharan', lat: 26.8125, lng: 87.2833 },
  { line: 'Damak', lat: 26.6614, lng: 87.6996 },
  { line: 'Birtamod', lat: 26.6439, lng: 87.9897 },
  { line: 'Biratchowk', lat: 26.6666, lng: 87.3800 },
  { line: 'Butwal', lat: 27.7006, lng: 83.4484 },
  { line: 'Bhairahawa', lat: 27.5065, lng: 83.4517 },
];
