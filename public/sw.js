/* global self, caches */

const CACHE_NAME = "minesweeper-v1.1";
const BASE_PATH = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const APP_ROOT = `${BASE_PATH}/`;
const APP_SHELL = [
  APP_ROOT,
  `${BASE_PATH}/manifest.webmanifest`,
  `${BASE_PATH}/app-icon.svg`,
  `${BASE_PATH}/icon-192.png`,
  `${BASE_PATH}/icon-512.png`,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(APP_SHELL);
      const pageResponse = await fetch(APP_ROOT);
      const pageHtml = await pageResponse.text();
      const assetPaths = Array.from(
        pageHtml.matchAll(/(?:src|href)=["']([^"']+)["']/g),
        (match) => match[1],
      ).filter(
        (path) =>
          path.startsWith(APP_ROOT) &&
          !path.startsWith("//") &&
          !APP_SHELL.includes(path),
      );

      await Promise.all(
        assetPaths.map((path) => cache.add(path).catch(() => undefined)),
      );
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(APP_ROOT, copy));
          }
          return response;
        })
        .catch(() => caches.match(APP_ROOT)),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => {
          if (response.ok && new URL(request.url).origin === self.location.origin) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
