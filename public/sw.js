/* Build script replaces VERSION and PRECACHE. Scope is derived from this file. */
const VERSION = "__VERSION__";
const ROOT = new URL("./", self.location.href);
const PREFIX = "lex-core-" + encodeURIComponent(ROOT.pathname) + "-";
const CORE = PREFIX + VERSION;
const OPTIONAL = "lex-optional-" + ROOT.pathname;
const PRECACHE = __PRECACHE__;
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CORE)
      .then((cache) =>
        cache.addAll(PRECACHE.map((path) => new URL(path, ROOT).href)),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const changed = keys.some(
        (key) => key.startsWith(PREFIX) && key !== CORE,
      );
      for (const key of keys)
        if (key.startsWith(PREFIX) && key !== CORE) await caches.delete(key);
      if (changed) await caches.delete(OPTIONAL);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== ROOT.origin ||
    !url.pathname.startsWith(ROOT.pathname)
  )
    return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(event.request);
        } catch {
          return (
            (await (
              await caches.open(CORE)
            ).match(new URL("index.html", ROOT).href)) ?? Response.error()
          );
        }
      })(),
    );
    return;
  }
  if (url.pathname.endsWith("/assets/world.webp")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(OPTIONAL);
        const cached = await cache.match(event.request);
        if (cached) return cached;
        const response = await fetch(event.request);
        if (response.ok) await cache.put(event.request, response.clone());
        return response;
      })(),
    );
    return;
  }
  event.respondWith(
    (async () => {
      const cached = await (await caches.open(CORE)).match(event.request);
      return cached ?? fetch(event.request);
    })(),
  );
});
