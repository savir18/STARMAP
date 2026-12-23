// The "Take it offline" panel: choose a size, download it, pause, change or remove it. See offline.ts and /sw.js.
import { choices, download, megabytes, PACK_CACHE, plan, readPack, type OfflineList, type Pack } from "./offline";

export interface OfflineDeps { toast: (t: string) => void; done: () => void; status: (t: string) => void }
export function setupOffline(host: HTMLElement, d: OfflineDeps): { open: () => void; state: () => Record<string, unknown> } {
  const usable = "caches" in globalThis && "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost");
  let list: OfflineList | null = null, pack: Pack | null = null, level = 1, job: AbortController | null = null, done = 0, total = 0, msg = "", free = Infinity, asking = false;
  const store = () => caches.open(PACK_CACHE);
  const count = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} million stars` : `${(Math.round(n / 1000) * 1000).toLocaleString("en-GB")} stars`);

  const status = () => d.status(job ? `Downloading: ${Math.floor((100 * done) / (total || 1))}%` : pack?.done ? `Ready to use offline · ${megabytes(pack.bytes)} MB` : pack ? "Download paused" : "Download the sky and use it without internet");
  const render = () => {
    status();
    if (!usable) { host.innerHTML = `<p class="vr-intro">This browser can't keep Starloom offline. Open the site in Chrome, Edge or Safari.</p>`; return; }
    if (!list) { host.innerHTML = `<p class="vr-intro">${pack?.done ? "Everything you downloaded is ready to use." : navigator.onLine ? "Checking the sizes…" : "You're offline. Connect to the internet to download."}</p>`; return; }
    if (job) {
      host.innerHTML = `<div class="pp-bar"><i style="width:${(100 * done) / (total || 1)}%"></i></div><p class="off-line" role="status"><b>${megabytes(done)}</b> of ${megabytes(total)} MB</p><p class="vr-intro">Keep this page open. If it stops, it goes on from here next time.</p><button class="off-btn" data-off="stop">Pause</button>`;
      return;
    }
    const all = choices(list), todo = plan(list, level, pack), short = todo.bytes > free;
    host.innerHTML = `<div class="vr-modes">${all.map((c) => `<label><input type="radio" name="offline-level" value="${c.level}"${c.level === level ? " checked" : ""}><span><b>${c.name}</b><span>${count(c.stars)} · ${megabytes(c.bytes)} MB${pack?.done && pack.level === c.level ? " · on this device" : ""}</span></span></label>`).join("")}</div>
${short ? `<p class="account-msg">There isn't enough free space for this size.</p>` : ""}${msg ? `<p class="account-msg" role="status">${msg}</p>` : ""}
${!todo.get.length && !todo.drop.length ? `<p class="off-ok">✓ Ready to use offline</p>` : `<button class="intro-launch" data-off="go"${short ? " disabled" : ""}>${pack && !pack.done && pack.level === level ? "Continue" : pack?.done && pack.level === level ? "Update" : pack?.done && level < pack.level ? "Switch to this size" : "Download"} <span>${todo.bytes ? `${megabytes(todo.bytes)} MB` : ""}</span></button>`}
${pack ? (asking ? `<p class="vr-intro">Remove the download from this device?</p><div class="card-actions"><button data-off="wipe">Yes, remove it</button><button class="primary" data-off="keep">Keep it</button></div>` : `<button class="off-btn" data-off="ask">Remove the download</button>`) : ""}`;
  };

  const look = async () => {
    if (!usable) { render(); return; }
    pack = await readPack(await store()).catch(() => null);
    if (pack) level = pack.level;
    render();
    try { const r = await fetch("./offline.json", { cache: "no-cache" }); if (r.ok) list = await r.json() as OfflineList; } catch { /* offline: what is here still works */ }
    if (list) level = Math.min(level, list.levels.length - 1);
    try { const e = await navigator.storage.estimate(); free = (e.quota ?? Infinity) - (e.usage ?? 0); } catch { /* unknown */ }
    render();
  };
  const go = async (quiet = false) => {
    if (job || !list) return;
    const ctl = (job = new AbortController()); msg = ""; done = 0; total = 1; asking = false;
    let lock: { release: () => Promise<void> } | null = null, painted = 0;
    if (!quiet) render();
    try {
      void navigator.storage?.persist?.().catch(() => false); // ask the browser not to clear it when space runs low
      if (!quiet) lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").catch(() => null) ?? null;
      pack = await download({ level, list, store: await store(), signal: ctl.signal, fetcher: (u) => fetch(`./${u}`, { signal: ctl.signal, cache: "no-cache", headers: { "x-pack": "1" } }),
        progress: (a, b) => { done = a; total = b; if (!quiet && performance.now() - painted > 200) { painted = performance.now(); render(); } } });
      if (!quiet) { d.toast("Starloom is ready to use offline."); d.done(); }
    } catch (e) {
      pack = await readPack(await store()).catch(() => null);
      const name = (e as Error).name;
      msg = name === "AbortError" ? "" : name === "QuotaExceededError" ? "This device ran out of space. Choose a smaller size." : "The connection was lost. Tap Continue to go on from here.";
    }
    job = null;
    void lock?.release().catch(() => {});
    render();
  };
  host.addEventListener("change", (e) => { const v = (e.target as HTMLInputElement); if (v.name === "offline-level") { level = Number(v.value); msg = ""; render(); host.querySelector<HTMLElement>(`[value="${level}"]`)?.focus(); } });
  host.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>("[data-off]")?.dataset.off;
    if (a) e.stopPropagation();
    if (a === "go") void go();
    else if (a === "stop") job?.abort();
    else if (a === "ask" || a === "keep") { asking = a === "ask"; render(); }
    else if (a === "wipe") { asking = false; void caches.delete(PACK_CACHE).then(() => { pack = null; level = 1; render(); }); }
  });
  // On later visits, quietly bring a finished download up to date when that is small (the site itself, satellites, news)
  if (usable) setTimeout(() => void look().then(() => {
    const saving = (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (pack?.done && list && !saving && !job) { const p = plan(list, pack.level, pack); if (p.get.length && p.bytes < 25e6) void go(true); }
  }).catch(() => {}), 6000);
  return { open: () => { void look(); }, state: () => ({ level, pack: pack && { level: pack.level, done: pack.done, files: Object.keys(pack.files).length }, busy: !!job, sizes: list?.levels.length ?? 0 }) };
}
