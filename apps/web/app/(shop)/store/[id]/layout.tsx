import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SITE, rupees, serverApi } from '@/lib/server';
import { itemPath } from '@/lib/slug';

type Store = {
  id: number; name: string; address: string; lat: number; lng: number; coverUrl: string | null; logoUrl: string | null;
  isOpen: boolean; isDemo?: boolean; prepMinutes: number; ratingSum: number; ratingCount: number;
  module: { slug: string; name: string } | null;
  categories: { id: number; name: string }[];
  items: { id: number; name: string; price: number; discountPrice: number | null; categoryId: number | null }[];
};

const load = (id: string) => (/^\d+$/.test(id) ? serverApi<Store>(`/stores/${id}`) : Promise.resolve(null));
const TYPE: Record<string, string> = { food: 'Restaurant', grocery: 'GroceryStore', pharmacy: 'Pharmacy' };
const NOUN: Record<string, string> = { food: 'menu', grocery: 'groceries', ecommerce: 'products', pharmacy: 'medicines' };

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const s = await load((await params).id);
  if (!s) return { title: 'Store not found | Xaritoo', robots: { index: false } };
  const kind = s.module?.slug ?? 'ecommerce';
  const city = s.address.split(',').pop()?.trim() ?? 'Nepal';
  const title = `${s.name}, ${s.address} | Order ${NOUN[kind] ?? 'online'} on Xaritoo`;
  const sections = s.categories.slice(0, 4).map((c) => c.name.toLowerCase()).join(', ');
  const description = `Order from ${s.name} in ${city}${sections ? `: ${sections} and more` : ''}. ${s.items.length} items, delivered by local riders. Pay with eSewa, Khalti or cash.`;
  const url = `${SITE}/store/${s.id}`;
  const image = s.coverUrl ?? undefined;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, title, description, siteName: 'Xaritoo', images: image ? [{ url: image, alt: s.name }] : undefined },
    robots: s.isDemo ? { index: false, follow: true } : undefined,
  };
}

export default async function StoreLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const s = await load((await params).id);
  const kind = s?.module?.slug ?? 'ecommerce';
  const jsonLd = s && {
    '@context': 'https://schema.org',
    '@type': TYPE[kind] ?? 'Store',
    '@id': `${SITE}/store/${s.id}#store`,
    name: s.name,
    url: `${SITE}/store/${s.id}`,
    image: s.coverUrl ?? s.logoUrl ?? undefined,
    address: { '@type': 'PostalAddress', streetAddress: s.address.split(',')[0], addressLocality: s.address.split(',').pop()?.trim(), addressCountry: 'NP' },
    geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng },
    priceRange: '$$',
    currenciesAccepted: 'NPR',
    paymentAccepted: 'Cash, eSewa, Khalti',
    aggregateRating: s.ratingCount >= 3 ? { '@type': 'AggregateRating', ratingValue: (s.ratingSum / s.ratingCount).toFixed(1), ratingCount: s.ratingCount } : undefined,
    ...(kind === 'food' ? { servesCuisine: 'Nepali', hasMenu: `${SITE}/store/${s.id}` } : {}),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: `${s.name} ${NOUN[kind] ?? 'catalog'}`,
      itemListElement: s.items.slice(0, 30).map((i) => ({
        '@type': 'Offer', priceCurrency: 'NPR', price: rupees(i.discountPrice ?? i.price),
        itemOffered: { '@type': 'Product', name: i.name, url: `${SITE}${itemPath(i)}` },
      })),
    },
  };
  return (
    <>
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
      {children}
    </>
  );
}
