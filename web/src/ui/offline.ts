// Downloads the whole site, and as many stars as someone wants, into the browser's own storage for use without
// internet. offline.json (made by the build) lists every file; only new or changed ones are fetched. sw.js serves them.
export type FileEntry = [path: string, bytes: number, hash: string];
export interface OfflineList { levels: { stars: number; gmax: number; files: FileEntry[] }[] }
/** What is on this device: how many levels were asked for, whether all of it has arrived, and each file's fingerprint. */
export interface Pack { level: number; done: boolean; files: Record<string, string>; bytes: number }
export const PACK_CACHE = "starloom-pack";
const RECORD = "offline-pack-record";

export interface Plan { get: FileEntry[]; drop: string[]; bytes: number; total: number }
/** What to fetch and what to throw away to get from what we have to the chosen level. */
export function plan(list: OfflineList, level: number, have: Pack | null): Plan {
  const want = list.levels.slice(0, level + 1).flatMap((l) => l.files), names = new Set(want.map((f) => f[0]));
  const get = want.filter(([p, , h]) => have?.files[p] !== h);
  return { get, drop: Object.keys(have?.files ?? {}).filter((p) => !names.has(p)), bytes: get.reduce((a, f) => a + f[1], 0), total: want.reduce((a, f) => a + f[1], 0) };
}
export interface Choice { level: number; name: string; stars: number; bytes: number }
const NAMES = ["Light", "Standard", "Large", "Everything"];
/** The sizes to choose from, smallest first; the biggest is always "Everything". */
export function choices(list: OfflineList): Choice[] {
  let stars = 0, bytes = 0;
  return list.levels.map((l, i) => { stars += l.stars; bytes += l.files.reduce((a, f) => a + f[1], 0); return { level: i, name: i && i === list.levels.length - 1 ? "Everything" : NAMES[i] ?? `Level ${i}`, stars, bytes }; });
}
export const megabytes = (b: number): string => (b < 9.95e6 ? (b / 1e6).toFixed(1) : String(Math.round(b / 1e6)));

/** The little of the Cache API that is used here, so tests can stand in for it. */
export interface Store { match(k: string): Promise<Response | undefined>; put(k: string, r: Response): Promise<void>; delete(k: string): Promise<boolean> }
export async function readPack(store: Store): Promise<Pack | null> {
  try { const r = await store.match(RECORD), j = r ? await r.json() as Pack : null; return j && typeof j.files === "object" ? j : null; } catch { return null; }
}
const writePack = (store: Store, p: Pack) => store.put(RECORD, new Response(JSON.stringify(p), { headers: { "content-type": "application/json" } }));

export interface Job { level: number; list: OfflineList; store: Store; fetcher: (url: string) => Promise<Response>; signal: AbortSignal; progress: (done: number, total: number) => void }
/** Runs a download. It can be stopped at any point and goes on from there next time. */
export async function download(j: Job): Promise<Pack> {
  const old = await readPack(j.store), p = plan(j.list, j.level, old), queue = [...p.get];
  const pack: Pack = { level: j.level, done: false, files: { ...old?.files }, bytes: p.total };
  let done = p.total - p.bytes, since = 0, failed: unknown = null;
  j.progress(done, p.total);
  await writePack(j.store, pack);
  const worker = async () => {
    for (let f = queue.shift(); f && !failed; f = queue.shift()) {
      try {
        const res = await retry(() => j.fetcher(f![0]), j.signal);
        await j.store.put(f[0], res);
      } catch (e) { failed ??= e; return; }
      pack.files[f[0]] = f[2]; done += f[1]; since += f[1];
      j.progress(done, p.total);
      if (since > 5e6) { since = 0; await writePack(j.store, pack); } // so that a stopped download goes on from about here
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  if (failed) { await writePack(j.store, pack); throw failed; }
  for (const d of p.drop) { await j.store.delete(d); delete pack.files[d]; }
  pack.done = true;
  await writePack(j.store, pack);
  return pack;
}
async function retry(go: () => Promise<Response>, signal: AbortSignal, times = 3): Promise<Response> {
  for (let i = 1; ; i++) {
    if (signal.aborted) throw new DOMException("stopped", "AbortError");
    try { const r = await go(); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; } catch (e) {
      if (signal.aborted || i >= times) throw e;
      await new Promise((r) => setTimeout(r, 600 * i));
    }
  }
}
