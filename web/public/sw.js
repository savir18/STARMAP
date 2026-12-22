// Starloom offline use: always try the network first (so new star data shows up),
// keep a copy of everything, and fall back to that copy when there is no signal.
const CACHE = "starloom-v2";

self.addEventListener("install", () => self.skipWaiting());
// drop caches from older versions of the site
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") {
        const page = (await cache.match("./")) || (await cache.match("./index.html"));
        if (page) return page;
      }
      throw err;
    }
  })());
});
