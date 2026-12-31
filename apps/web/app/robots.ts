import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/server';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/checkout', '/orders', '/wallet', '/account', '/saved', '/payment', '/login', '/forgot-password', '/reset-password', '/search', '/vendor/', '/rider/'] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
