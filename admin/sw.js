// Service worker du back office : permet l'installation comme application.
// Les pages et fichiers du back office sont toujours chargés du réseau en priorité ;
// les appels à l'API ne sont jamais mis en cache.
const CACHE = 'skl-admin-v9';
const SHELL = ['./', './css/admin.css?v=9', './js/admin.js?v=9', './js/contenus.js?v=9', './js/pilotage.js?v=9', './manifest.webmanifest', '../assets/skl-logo-160.webp'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('skl-admin-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && url.pathname.startsWith('/admin/')) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./'))),
  );
});
