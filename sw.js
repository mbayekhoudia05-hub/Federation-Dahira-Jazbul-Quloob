const CACHE_NAME = "federation-djq-pwa-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css?v=20261129-charter-header-fix-v1",
  "./app.js?v=20261129-charter-header-fix-v1",
  "./federation-modules.js?v=20261129-v2",
  "./pwa.js?v=20261129-pwa-v1",
  "./manifest.json",
  "./config.js",
  "./pwa-icon-192.svg",
  "./pwa-icon-512.svg",
  "./logo.jpeg",
  "./logo.svg",
  "./favicon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("federation-djq-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
        }
        return response;
      }).catch(() => caches.match("./index.html").then(cached => cached || new Response("Connexion indisponible. Reconnectez-vous à Internet pour utiliser la Fédération.", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      })))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});