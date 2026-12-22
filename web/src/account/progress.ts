// What an account keeps: badges, counts towards badges, home-made constellations and the best star-hunt score.
// The birthday, class name and place stay on the device and are never part of this.
export interface Progress { badges: string[]; tallies: Record<string, string[]>; mine: string[]; huntBest: number }
interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }

const MAX_MINE = 20, MAX_ITEMS = 300;
const texts = (v: unknown, len: number, max = MAX_ITEMS): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= len))].slice(0, max) : []);

/** Keeps only what should be there, whatever the browser or the server handed over. */
export function cleanProgress(j: unknown): Progress {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, unknown>;
  const tallies: Record<string, string[]> = {};
  if (o.tallies && typeof o.tallies === "object" && !Array.isArray(o.tallies)) {
    for (const [k, v] of Object.entries(o.tallies).slice(0, 40)) { const l = texts(v, 80); if (l.length && k.length <= 40) tallies[k] = l; }
  }
  const best = Number(o.huntBest);
  return { badges: texts(o.badges, 40), tallies, mine: texts(o.mine, 4000, MAX_MINE), huntBest: Number.isFinite(best) && best > 0 ? Math.min(1e6, Math.floor(best)) : 0 };
}

export function readProgress(s: Store): Progress {
  const get = (k: string) => { try { return JSON.parse(s.getItem(k) ?? "null"); } catch { return null; } };
  return cleanProgress({ badges: get("starmap.badges"), tallies: get("starmap.tallies"), mine: get("starmap.mine"), huntBest: get("starmap.huntBest") });
}
export function writeProgress(s: Store, p: Progress): void {
  s.setItem("starmap.badges", JSON.stringify(p.badges)); s.setItem("starmap.tallies", JSON.stringify(p.tallies));
  s.setItem("starmap.mine", JSON.stringify(p.mine)); s.setItem("starmap.huntBest", String(p.huntBest));
}

/**
 * Joins the account's copy and this device's: nothing earned on either is lost. `base` is what this device last
 * synced, so a constellation deleted here since then stays deleted instead of coming back from the account.
 */
export function mergeProgress(a: Progress, b: Progress, base: Progress | null = null): Progress {
  const gone = new Set((base?.mine ?? []).filter((m) => !b.mine.includes(m)));
  const tallies: Record<string, string[]> = {};
  for (const k of new Set([...Object.keys(a.tallies), ...Object.keys(b.tallies)])) tallies[k] = [...new Set([...(a.tallies[k] ?? []), ...(b.tallies[k] ?? [])])];
  return cleanProgress({ badges: [...a.badges, ...b.badges], tallies, mine: [...a.mine, ...b.mine].filter((m) => !gone.has(m)), huntBest: Math.max(a.huntBest, b.huntBest) });
}
export function sameProgress(a: Progress, b: Progress): boolean {
  const key = (p: Progress) => JSON.stringify([[...p.badges].sort(), Object.entries(p.tallies).map(([k, v]) => [k, [...v].sort()]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))), [...p.mine].sort(), p.huntBest]);
  return key(a) === key(b);
}
