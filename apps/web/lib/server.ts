/** Public site address, used for canonical links, sitemap and structured data. */
export const SITE = (process.env.PUBLIC_WEB_URL ?? 'https://xaritoo.com').replace(/\/$/, '');

/** Server-side API call for pages that search engines read. Cached for 5 minutes; null on 404. */
export async function serverApi<T>(path: string): Promise<T | null> {
  const base = process.env.API_URL ?? 'http://localhost:4000';
  try {
    const res = await fetch(`${base}/v1${path}`, {
      next: { revalidate: 300 },
      headers: process.env.INTERNAL_API_KEY ? { 'x-internal-key': process.env.INTERNAL_API_KEY } : undefined,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const rupees = (paisa: number) => (paisa / 100).toFixed(2);
