const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = `skl-${VERSION}`;
const CORE = [
  "./",
  "./index.html",
  "./offline.html",
  "./manifest.webmanifest",
  `./css/styles.css?v=${VERSION}`,
  `./js/app.js?v=${VERSION}`,
  `./js/analytics.js?v=${VERSION}`,
  `./js/translations.js?v=${VERSION}`,
  `./js/content-data.js?v=${VERSION}`,
  `./js/institution-data.js?v=${VERSION}`,
  `./assets/vendor/pdfjs/pdf.min.mjs?v=${VERSION}`,
  `./assets/vendor/pdfjs/pdf.worker.min.mjs?v=${VERSION}`,
  `./assets/vendor/page-flip/page-flip.module.js?v=${VERSION}`,
  "./assets/skl-logo-160.webp",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request, fallbackUrl) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(request)) || (fallbackUrl ? caches.match(fallbackUrl) : Response.error());
  }
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  // L'API et le back office ne passent jamais par le cache du site public.
  if (url.origin === self.location.origin && /^\/(api|admin)(\/|$)/.test(url.pathname)) return;
  // La mesure d'audience (Google) n'est jamais mise en cache : configuration toujours à jour.
  if (/(^|\.)(googletagmanager|google-analytics|analytics\.google)\.com$/.test(url.hostname)) return;
  const isCodeAsset = url.origin === self.location.origin && ["script", "style", "worker"].includes(event.request.destination);
  const isRangeRequest = event.request.headers.has("range");

  if (event.request.mode === "navigate") {
    event.respondWith(networkFirst(event.request, "./offline.html"));
    return;
  }

  if (isCodeAsset) {
    event.respondWith(networkFirst(event.request));
    return;
  }

  // PDF.js requests documents in byte ranges. Partial 206 responses cannot be
  // stored in Cache Storage and attempting to do so aborts the PDF request.
  if (isRangeRequest) {
    event.respondWith(fetch(event.request));
    return;
  }

  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).then(async (response) => {
    if (response.status === 200) {
      const cache = await caches.open(CACHE);
      await cache.put(event.request, response.clone());
    }
    return response;
  })));
});
