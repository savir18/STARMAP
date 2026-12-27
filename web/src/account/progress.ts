// What an account keeps: badges, counts towards badges, home-made constellations and the best star-hunt score.
// The profile (a name, an emblem) is only there for people who signed in and made one.
// The birthday, class name and place stay on the device and are never part of this.
import { cleanProfile, type Profile } from "./profile";
export interface Progress { badges: string[]; tallies: Record<string, string[]>; mine: string[]; huntBest: number; profile: Profile | null }
interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
/** Kept with the account it belongs to, so the next person to sign in on this browser doesn't get it. */
export const PROFILE_KEY = "starmap.profile";

const MAX_MINE = 20, MAX_ITEMS = 300;
const texts = (v: unknown, len: number, max = MAX_ITEMS): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= len))].slice(-max) : []);

/** Keeps only what should be there, whatever the browser or the server handed over. */
export function cleanProgress(j: unknown): Progress {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, unknown>;
  const tallies: Record<string, string[]> = {};
  if (o.tallies && typeof o.tallies === "object" && !Array.isArray(o.tallies)) {
    for (const [k, v] of Object.entries(o.tallies).slice(0, 40)) { const l = texts(v, 80); if (l.length && k.length <= 40 && !(k in {})) tallies[k] = l; } // not "constructor" and the like, which every object has already
  }
  const best = Number(o.huntBest);
  return { badges: texts(o.badges, 40), tallies, mine: texts(o.mine, 4000, MAX_MINE), huntBest: Number.isFinite(best) && best > 0 ? Math.min(1e6, Math.floor(best)) : 0, profile: cleanProfile(o.profile) };
}

export function readProgress(s: Store, uid: string | null = null): Progress {
  const get = (k: string) => { try { return JSON.parse(s.getItem(k) ?? "null"); } catch { return null; } };
  const own = get(PROFILE_KEY);
  return cleanProgress({ profile: uid && own?.uid === uid ? own : null, badges: get("starmap.badges"), tallies: get("starmap.tallies"), mine: get("starmap.mine"), huntBest: get("starmap.huntBest") });
}
export function writeProgress(s: Store, p: Progress, uid: string | null = null): void {
  if (uid && p.profile) s.setItem(PROFILE_KEY, JSON.stringify({ ...p.profile, uid }));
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
  const pa = a.profile, pb = b.profile;
  const profile = pa && pb ? { ...(pb.at > pa.at ? pb : pa), since: pa.since < pb.since ? pa.since : pb.since } : pa ?? pb; // the latest change wins
  return cleanProgress({ profile, badges: [...a.badges, ...b.badges], tallies, mine: [...a.mine, ...b.mine].filter((m) => !gone.has(m)), huntBest: Math.max(a.huntBest, b.huntBest) });
}
export function sameProgress(a: Progress, b: Progress): boolean {
  const key = (p: Progress) => JSON.stringify([[...p.badges].sort(), Object.entries(p.tallies).map(([k, v]) => [k, [...v].sort()]).sort((x, y) => String(x[0]).localeCompare(String(y[0]))), [...p.mine].sort(), p.huntBest, p.profile && Object.entries(p.profile).sort()]);
  return key(a) === key(b);
}
