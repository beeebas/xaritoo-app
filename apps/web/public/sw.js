/* Xaritoo service worker: makes the site installable and shows a friendly page when offline.
   Pages and API calls always go to the network first so prices and orders are never stale. */
const CACHE = 'xr-v1';
const SHELL = ['/offline.html', '/brand/xaritoo-pwa-192.png', '/brand/xaritoo-logo-round-160.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  // Built files have content hashes in their names, so a cached copy is always correct.
  if (req.url.includes('/_next/static/') || req.url.includes('/brand/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })));
  }
});
