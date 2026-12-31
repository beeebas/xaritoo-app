import type { MetadataRoute } from 'next';
import { SITE, serverApi } from '@/lib/server';
import { itemPath } from '@/lib/slug';

type Feed = { stores: { id: number; name: string; createdAt: string }[]; items: { id: number; name: string; createdAt: string }[] };

/** Home, sections, help pages, every approved real store and its products. Sample stores are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const feed = await serverApi<Feed>('/seo/sitemap');
  const now = new Date();
  const fixed = ['', '/shop', '/shop?module=food', '/shop?module=grocery', '/shop?module=ecommerce', '/parcel', '/deals', '/vendor', '/rider', '/about', '/help', '/contact', '/terms', '/privacy', '/returns', '/delete-account']
    .map((p) => ({ url: `${SITE}${p}`, lastModified: now, changeFrequency: 'weekly' as const, priority: p === '' ? 1 : 0.6 }));
  return [
    ...fixed,
    ...(feed?.stores ?? []).map((s) => ({ url: `${SITE}/store/${s.id}`, lastModified: new Date(s.createdAt), changeFrequency: 'daily' as const, priority: 0.8 })),
    ...(feed?.items ?? []).map((i) => ({ url: `${SITE}${itemPath(i)}`, lastModified: new Date(i.createdAt), changeFrequency: 'weekly' as const, priority: 0.7 })),
  ];
}
export const revalidate = 3600;
