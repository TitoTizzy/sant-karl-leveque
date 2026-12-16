// Service worker du back office : permet l'installation comme application.
// Les pages et fichiers du back office sont toujours chargés du réseau en priorité ;
// les appels à l'API ne sont jamais mis en cache.
const CACHE = 'skl-admin-v10';
const SHELL = ['./', './css/admin.css?v=10', './js/admin.js?v=10', './js/contenus.js?v=10', './js/pilotage.js?v=10', './manifest.webmanifest', '../assets/skl-logo-160.webp'];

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

// Notifications push : un titre, une phrase, et l'écran du back office à ouvrir.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : '' }; }
  const title = String(data.title || 'Sant Karl Lévêque').slice(0, 80);
  event.waitUntil(self.registration.showNotification(title, {
    body: String(data.body || '').slice(0, 180),
    icon: '/assets/icons/icon-192.png',
    badge: '/assets/icons/icon-192.png',
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    data: { url: data.url || './' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // On n'ouvre que des adresses du back office de ce site.
  let target = new URL('./', self.registration.scope).href;
  try {
    const url = new URL(event.notification.data?.url || './', self.registration.scope);
    if (url.origin === self.location.origin && url.pathname.startsWith('/admin/')) target = url.href;
  } catch { /* adresse invalide : accueil du back office */ }
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    const open = windows.find((w) => new URL(w.url).pathname.startsWith('/admin/'));
    if (open) return open.navigate(target).then((w) => (w || open).focus()).catch(() => open.focus());
    return self.clients.openWindow(target);
  }));
});
