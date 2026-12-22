import type { MetadataRoute } from 'next';

/** Lets phones install Xaritoo to the home screen and open it full screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Xaritoo: food, groceries and delivery',
    short_name: 'Xaritoo',
    description: 'Order food, groceries and shopping from stores in your city, book home services and send parcels across Nepal.',
    id: '/',
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F1F3F6',
    theme_color: '#FA812F',
    lang: 'en-NP',
    categories: ['food', 'shopping', 'lifestyle'],
    icons: [
      { src: '/brand/xaritoo-pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/xaritoo-app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/brand/xaritoo-app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Order food', url: '/shop?module=food', icons: [{ src: '/brand/xaritoo-pwa-192.png', sizes: '192x192' }] },
      { name: 'My orders', url: '/orders', icons: [{ src: '/brand/xaritoo-pwa-192.png', sizes: '192x192' }] },
      { name: 'Deals', url: '/deals', icons: [{ src: '/brand/xaritoo-pwa-192.png', sizes: '192x192' }] },
    ],
  };
}
