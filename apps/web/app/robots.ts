import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/server';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/checkout', '/orders', '/wallet', '/account', '/payment', '/login', '/search', '/vendor/', '/rider/'] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
