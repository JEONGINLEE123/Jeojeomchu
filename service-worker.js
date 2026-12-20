const CACHE_NAME = 'jjc-v11';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('jjc-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Keep the restaurant's authenticated pages outside this app's cache.
  if (/^\/(?:italyguksi|elec|cert|game)(?:\/|$)/i.test(url.pathname)) return;

  // Never intercept API calls (backend proxy or upstream)
  if (url.pathname.startsWith('/api/') || url.hostname === 'api.anthropic.com') return;

  // Only handle GET — POST and others (rare for static URLs) skip the SW
  if (event.request.method !== 'GET') return;

  // Network-first for our own assets, fall back to cache when offline.
  if (url.origin === location.origin) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
  }
});
