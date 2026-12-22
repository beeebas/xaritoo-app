import type { Metadata } from 'next';
import Link from 'next/link';
import Cover from '@/components/Cover';
import { HeartButton } from '@/lib/favorites';
import ItemReviews, { ReviewPage, Stars } from '@/components/ItemReviews';
import { TrackView } from '@/lib/recent';
import { notFound, permanentRedirect } from 'next/navigation';
import BuyBox from '@/components/BuyBox';
import { TINT, TintPanel } from '@/components/Ridge';
import ProductCard, { ProductHit } from '@/components/ProductCard';
import { IconBike, IconPin, IconShield, IconStore, IconWallet } from '@/components/icons';
import { SITE, rupees, serverApi } from '@/lib/server';
import { itemPath, slugify } from '@/lib/slug';

type Details = { brand?: string; unit?: string; origin?: string; highlights?: string[]; specs?: { label: string; value: string }[]; rx?: boolean; minQty?: number; durationMin?: number };
type ItemPage = {
  id: number; name: string; description: string | null; imageUrl: string | null; price: number; discountPrice: number | null;
  variations: { name: string; price: number }[]; addons: { name: string; price: number }[]; stock: number | null; isVeg: boolean | null;
  details: Details; ratingSum?: number; ratingCount?: number;
  store: { id: number; name: string; address: string; isOpen: boolean; isDemo?: boolean; prepMinutes: number; rating: number | null; ratingCount: number; logoUrl: string | null };
  module: { slug: string; name: string; kind?: string } | null;
  category: { id: number; name: string } | null;
  related: ProductHit[];
};

const load = (raw: string) => {
  const id = Number.parseInt(raw, 10);
  return Number.isFinite(id) ? serverApi<ItemPage>(`/items/${id}`) : Promise.resolve(null);
};
const lowest = (i: ItemPage) => (i.variations.length ? Math.min(...i.variations.map((v) => v.price)) : i.discountPrice ?? i.price);
/** First sentence, or a clean cut at a word boundary. */
const snippet = (t: string, max = 120) => {
  const s = t.replace(/\s+/g, ' ').trim();
  const first = s.match(/^.*?[.!?](\s|$)/)?.[0].trim();
  if (first && first.length <= max) return first;
  return s.length <= max ? s : `${s.slice(0, s.lastIndexOf(' ', max))}…`;
};
const big = (url: string | null, w = 1200) => (url ? url.replace(/w=\d+/, `w=${w}`) : null);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const i = await load((await params).id);
  if (!i) return { title: 'Item not found | Xaritoo', robots: { index: false } };
  const where = i.store.address.split(',').pop()?.trim() ?? 'Nepal';
  const title = `${i.name}${i.details.brand && !i.name.includes(i.details.brand) ? ` by ${i.details.brand}` : ''}, Rs ${Math.round(lowest(i) / 100).toLocaleString('en-IN')} | Xaritoo`;
  const description = `${snippet(i.description ?? i.name)} Order from ${i.store.name} for delivery in ${where}. Pay with eSewa, Khalti or cash.`;
  const url = `${SITE}${itemPath(i)}`;
  const image = big(i.imageUrl);
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, title, description, siteName: 'Xaritoo', images: image ? [{ url: image, width: 1200, height: 1200, alt: i.name }] : undefined },
    twitter: { card: 'summary_large_image', title, description, images: image ? [image] : undefined },
    robots: i.store.isDemo ? { index: false, follow: true } : undefined,
  };
}

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const raw = (await params).id;
  const i = await load(raw);
  if (!i) notFound();
  if (raw !== `${i.id}-${slugify(i.name)}`) permanentRedirect(itemPath(i));

  const d = i.details ?? {};
  const url = `${SITE}${itemPath(i)}`;
  const rv = await serverApi<ReviewPage>(`/items/${i.id}/reviews`).catch(() => null);
  const rating = rv?.summary.count ? rv.summary : null;
  const inStock = i.store.isOpen && (i.stock === null || i.stock > 0);
  const offers = i.variations.length
    ? { '@type': 'AggregateOffer', priceCurrency: 'NPR', lowPrice: rupees(Math.min(...i.variations.map((v) => v.price))), highPrice: rupees(Math.max(...i.variations.map((v) => v.price))), offerCount: i.variations.length, availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url }
    : { '@type': 'Offer', priceCurrency: 'NPR', price: rupees(i.discountPrice ?? i.price), availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', itemCondition: 'https://schema.org/NewCondition', url, seller: { '@type': 'Organization', name: i.store.name } };
  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'Product', '@id': `${url}#product`,
      name: i.name, description: i.description ?? undefined, image: big(i.imageUrl) ?? undefined, sku: `XR-${i.id}`,
      brand: d.brand ? { '@type': 'Brand', name: d.brand } : undefined,
      category: [i.module?.name, i.category?.name].filter(Boolean).join(' > ') || undefined,
      countryOfOrigin: d.origin ? 'NP' : undefined,
      additionalProperty: d.specs?.map((s) => ({ '@type': 'PropertyValue', name: s.label, value: s.value })),
      offers,
      // Only real, visible customer reviews; never shown for products nobody has rated.
      aggregateRating: rating ? { '@type': 'AggregateRating', ratingValue: rating.avg, reviewCount: rating.count, bestRating: 5, worstRating: 1 } : undefined,
      review: rating ? rv!.reviews.slice(0, 5).map((r) => ({
        '@type': 'Review', author: { '@type': 'Person', name: r.name }, datePublished: r.createdAt.slice(0, 10),
        reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 }, reviewBody: r.comment ?? undefined,
      })) : undefined,
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { name: 'Home', item: SITE },
        i.module && { name: i.module.name, item: `${SITE}/shop?module=${i.module.slug}` },
        { name: i.store.name, item: `${SITE}/store/${i.store.id}` },
        { name: i.name, item: url },
      ].filter(Boolean).map((b, n) => ({ '@type': 'ListItem', position: n + 1, ...b })),
    },
  ];

  const facts = [
    d.brand && { label: 'Brand', value: d.brand },
    d.unit && { label: 'Pack size', value: d.unit },
    d.origin && { label: 'From', value: d.origin },
    i.isVeg !== null && { label: 'Diet', value: i.isVeg ? 'Vegetarian' : 'Non-vegetarian' },
    ...(d.specs ?? []),
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <nav aria-label="Breadcrumb" className="mb-3 overflow-x-auto whitespace-nowrap text-sm text-slate">
        <Link href="/" className="hover:text-ink">Home</Link>
        {i.module && <> <span className="mx-1.5">/</span> <Link href={`/shop?module=${i.module.slug}`} className="hover:text-ink">{i.module.name}</Link></>}
        <span className="mx-1.5">/</span> <Link href={`/store/${i.store.id}`} className="hover:text-ink">{i.store.name}</Link>
        <span className="mx-1.5">/</span> <span className="text-ink">{i.name}</span>
      </nav>

      <div className="grid gap-4 rounded-2xl bg-white p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_300px] lg:gap-8 lg:p-8">
        <div className="overflow-hidden rounded-xl bg-bg">
          {i.imageUrl
            ? <img src={big(i.imageUrl, 900)!} alt={i.name} className="aspect-square h-full w-full object-cover" />
            : <div className="aspect-square"><Cover name={i.name} size="lg" /></div>}
        </div>

        <div className="min-w-0">
          {(d.brand || i.category) && (
            <p className="text-sm font-semibold text-brand-text">{d.brand ?? i.category?.name}</p>
          )}
          <div className="mt-1 flex items-start justify-between gap-3">
            <h1 className="text-[24px] font-bold leading-tight tracking-tight lg:text-[30px]">{i.name}</h1>
            <HeartButton kind="item" id={i.id} name={i.name} className="shrink-0 border border-line shadow-none" />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate">
            {rating && <a href="#reviews" className="flex items-center gap-1.5 hover:underline"><Stars value={rating.avg ?? 0} size="text-sm" /><b className="text-ink">{rating.avg}</b> ({rating.count})</a>}
            {d.unit && <span>{d.unit}</span>}
            {i.store.rating !== null && <span><span className="text-brand">★</span> {i.store.rating} store rating</span>}
            <span>Sold by <Link href={`/store/${i.store.id}`} className="font-semibold text-ink hover:underline">{i.store.name}</Link></span>
          </div>
          <hr className="my-5 border-line" />
          <BuyBox item={i} store={i.store} kind={i.module?.kind} />
        </div>

        <aside className="space-y-3 text-sm lg:border-l lg:border-line lg:pl-6">
          <div className="flex gap-3 rounded-xl bg-bg p-3 lg:bg-transparent lg:p-0">
            <IconPin className="h-5 w-5 shrink-0 text-brand-text" />
            <div><div className="font-semibold">Delivery</div><p className="text-slate">From {i.store.address}. Ready in about {i.store.prepMinutes} minutes, then a local rider brings it.</p></div>
          </div>
          <div className="flex gap-3 rounded-xl bg-bg p-3 lg:bg-transparent lg:p-0">
            <IconWallet className="h-5 w-5 shrink-0 text-brand-text" />
            <div><div className="font-semibold">Payment</div><p className="text-slate">eSewa, Khalti, Xaritoo wallet or cash on delivery.</p></div>
          </div>
          <div className="flex gap-3 rounded-xl bg-bg p-3 lg:bg-transparent lg:p-0">
            <IconShield className="h-5 w-5 shrink-0 text-brand-text" />
            <div><div className="font-semibold">Safe handover</div><p className="text-slate">The rider hands over your order only after you give your 4-digit code.</p></div>
          </div>
          <div className="flex gap-3 rounded-xl bg-bg p-3 lg:bg-transparent lg:p-0">
            <IconBike className="h-5 w-5 shrink-0 text-brand-text" />
            <div><div className="font-semibold">Live tracking</div><p className="text-slate">Follow the rider on the map until they reach your door.</p></div>
          </div>
        </aside>
      </div>

      <section className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="rounded-2xl bg-white p-5 lg:p-8">
          <h2 className="text-lg font-bold">About this item</h2>
          {i.description && <p className="mt-3 max-w-[70ch] leading-relaxed text-ink/90">{i.description}</p>}
          {d.highlights?.length ? (
            <ul className="mt-4 space-y-2">
              {d.highlights.map((h) => <li key={h} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />{h}</li>)}
            </ul>
          ) : null}
        </div>
        {facts.length > 0 && (
          <div className="rounded-2xl bg-white p-5 lg:p-8">
            <h2 className="text-lg font-bold">Details</h2>
            <dl className="mt-3 divide-y divide-line text-sm">
              {facts.map((f) => (
                <div key={f.label} className="grid grid-cols-[110px_1fr] gap-3 py-2.5"><dt className="text-slate">{f.label}</dt><dd className="font-medium">{f.value}</dd></div>
              ))}
            </dl>
          </div>
        )}
      </section>

      {rv && <ItemReviews itemId={i.id} first={rv} />}
      <TrackView item={{ id: i.id, storeId: i.store.id, storeName: i.store.name, storeOpen: i.store.isOpen, name: i.name, imageUrl: i.imageUrl, price: i.price, discountPrice: i.discountPrice, variations: i.variations, ratingSum: i.ratingSum, ratingCount: i.ratingCount }} />

      {i.related.length > 0 && (
        <TintPanel tint={TINT.leaf} title={`More from ${i.store.name}`}
          action={<Link href={`/store/${i.store.id}`} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ink/10 bg-white px-3.5 py-1.5 text-sm font-semibold text-brand-text hover:border-brand">See store</Link>}>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
            {i.related.map((p) => <li key={p.id}><ProductCard p={p} /></li>)}
          </ul>
        </TintPanel>
      )}
    </>
  );
}
