/* Metatron service worker — Phase 5
 * Network-first HTML; cache-first static assets; never cache API/catalog.
 * Aggressive updates: skipWaiting + clients.claim on activate.
 */
const CACHE_VERSION = "metatron-v5-5-livepin";
const STATIC_CACHE = CACHE_VERSION + "-static";
const HTML_CACHE = CACHE_VERSION + "-html";

const PRECACHE = [
  "/",
  "/index.html",
  "/host.html",
  "/admin.html",
  "/anunciar.html",
  "/manifest.json",
  "/css/styles.css",
  "/css/host.css",
  "/css/admin.css",
  "/js/shared.js",
  "/js/app.js",
  "/js/host.js",
  "/js/admin.js",
  "/js/install.js",
  "/images/logo-wordmark.png",
  "/images/logo-mark.png",
  "/images/logo-mark-white.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-180.png",
];

function isApiRequest(url) {
  const p = url.pathname;
  return (
    p.startsWith("/api/") ||
    p.includes("catalog") ||
    p.includes("workers.dev") ||
    url.hostname.includes("workers.dev")
  );
}

function isHtmlRequest(request, url) {
  if (request.mode === "navigate") return true;
  const accept = request.headers.get("accept") || "";
  if (accept.includes("text/html")) return true;
  return /\.html?$/.test(url.pathname) || url.pathname === "/";
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("metatron-") && k !== STATIC_CACHE && k !== HTML_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Same-origin only for caching strategies; let cross-origin (Leaflet tiles, unpkg) pass through
  if (url.origin !== self.location.origin) return;

  if (isApiRequest(url)) {
    // Network only — never cache catalog/API
    event.respondWith(fetch(request));
    return;
  }

  if (isHtmlRequest(request, url)) {
    // Network-first HTML with offline fallback
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(HTML_CACHE).then((c) => c.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match("/index.html"))
        )
    );
    return;
  }

  // Static assets: cache-first
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(STATIC_CACHE).then((c) => c.put(request, copy));
        }
        return response;
      });
    })
  );
});
