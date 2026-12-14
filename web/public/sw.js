// Telegrab service worker: app-shell caching so the SPA opens offline.
// Strategy: stale-while-revalidate for the shell; images are cached at
// runtime only (no pre-caching, storage stays bounded); GraphQL and
// API traffic always goes to the network.

const SHELL_CACHE = "telegrab-shell-v1";
const SHELL_ASSETS = ["/", "/index.html", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("telegrab-") && key !== SHELL_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Runtime image cache: only cache images actually viewed, capped by the
  // browser's storage limits; revalidate in the background.
  if (request.destination === "image") {
    event.respondWith(
      caches.open("telegrab-images-v1").then(async (cache) => {
        const cached = await cache.match(request);
        const network = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
    return;
  }

  // App shell: stale-while-revalidate.
  if (
    request.mode === "navigate" ||
    SHELL_ASSETS.includes(url.pathname) ||
    url.pathname.startsWith("/assets/")
  ) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreSearch: true });
        const network = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() =>
            request.mode === "navigate" ? cache.match("/index.html") : cached,
          );
        return cached || network;
      }),
    );
  }
});
