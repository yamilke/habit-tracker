const CACHE = "habit-tracker-v1";
const scope = self.registration.scope;
const url = (path) => new URL(path, scope).href;
const INDEX_URL = url("./index.html");

const APP_SHELL = [
  url("./"),
  INDEX_URL,
  url("./manifest.json"),
  url("./favicon.svg"),
  url("./icons/icon-192.png"),
  url("./icons/icon-512.png"),
  url("./icons/icon-maskable-512.png"),
  url("./icons/apple-touch-icon.png"),
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("habit-tracker-") && key !== CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const requestUrl = new URL(req.url);
  if (requestUrl.origin !== self.location.origin) return;

  // Навигацию отдаём из сети (чтобы обновления подхватывались),
  // а офлайн — из кэша index.html.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(INDEX_URL, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached =
            (await caches.match(INDEX_URL)) || (await caches.match(url("./")));
          return cached || Response.error();
        })
    );
    return;
  }

  // Статика (включая хэшированные JS/CSS): cache-first с дозаписью в кэш.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
