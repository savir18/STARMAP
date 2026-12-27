// Starloom offline use.
// - Files whose content never changes under the same name (built code, packed stars, star tiles) come from this device when they are here.
// - Everything else is asked for online first, so new data shows up; without a signal (or a very slow one) the copy is used.
// - "starloom-pack" holds what someone chose to download (src/ui/offline.ts); this file only reads it.
const CACHE = "starloom-v4", PACK = "starloom-pack", SLOW = 5000;

self.addEventListener("install", () => self.skipWaiting());
// drop caches from older versions of this site, and only those: other pages can share the same address (savir18.github.io)
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^(starloom|starmap)-/.test(k) && k !== CACHE && k !== PACK) await caches.delete(k);
  await self.clients.claim();
})()));

const packed = async (path) => (await caches.has(PACK)) ? (await caches.open(PACK)).match(path, { ignoreSearch: true }) : undefined;
/** The copy on this device: what the page kept lately, else the download. */
async function copy(req, url) {
  const seen = await caches.open(CACHE), path = url.origin + url.pathname, page = req.mode === "navigate";
  return (await seen.match(req, { ignoreSearch: true })) || (await packed(page && path.endsWith("/") ? `${path}index.html` : path))
    || (page ? (await seen.match("./")) || (await packed(new URL("./index.html", self.registration.scope).href)) : undefined);
}

/** New stars take the place of the old ones: pack/g8.<fingerprint>.z is kept once. */
const replaced = async (k, href) => {
  const mine = /^.*\/data\/pack\/g[\d.]+\./.exec(href)?.[0];
  if (mine) for (const r of await k.keys()) if (r.url.startsWith(mine) && r.url !== href) await k.delete(r);
};

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || /\/offline\.json$|\.mp4$/.test(url.pathname)) return; // films are streamed, never kept
  if (req.headers.get("x-pack")) return; // the download itself stores what it fetches
  const tile = /\/data\/tiles\//.test(url.pathname), built = /\/(assets|data\/pack)\//.test(url.pathname);
  e.respondWith((async () => {
    if (tile) { const t = await packed(url.origin + url.pathname); if (t) return t; }
    const here = await copy(req, url);
    if (built && here) return here;
    const net = fetch(req).then((res) => {
      if (res.status === 200) { const c = res.clone(); void caches.open(CACHE).then((k) => k.put(req, c).then(() => replaced(k, url.href))).catch(() => {}); }
      return res;
    });
    if (!here) return net;
    return Promise.race([net.catch(() => here), new Promise((r) => setTimeout(() => r(here), SLOW))]);
  })());
});
