// Search helpers beyond plain star names: Bayer names ("alpha centauri"), constellations and
// asterisms, the big NGC/IC deep-sky list, and Gaia source ids (which encode the star's position).
import type { DeepSky } from "./dso";

const GREEK: [string, string, string][] = [
  ["alpha", "alp", "α"], ["beta", "bet", "β"], ["gamma", "gam", "γ"], ["delta", "del", "δ"], ["epsilon", "eps", "ε"],
  ["zeta", "zet", "ζ"], ["eta", "eta", "η"], ["theta", "the", "θ"], ["iota", "iot", "ι"], ["kappa", "kap", "κ"],
  ["lambda", "lam", "λ"], ["mu", "mu", "μ"], ["nu", "nu", "ν"], ["xi", "xi", "ξ"], ["omicron", "omi", "ο"],
  ["pi", "pi", "π"], ["rho", "rho", "ρ"], ["sigma", "sig", "σ"], ["tau", "tau", "τ"], ["upsilon", "ups", "υ"],
  ["phi", "phi", "φ"], ["chi", "chi", "χ"], ["psi", "psi", "ψ"], ["omega", "ome", "ω"],
];

/** Lower case, no accents, Greek letters spelled out ("ω Cen" -> "omega cen"), single spaces. */
export function fold(s: string): string {
  let t = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (const [word, , sym] of GREEK) t = t.split(sym).join(`${word} `);
  return t.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}' +-]/gu, " ").replace(/\s+/g, " ").trim();
}
const squash = (s: string) => fold(s).replace(/[\s'-]/g, "");

export interface Constellation { id: string; name: string; genitive: string; english?: string; label: [number, number] | null; lines: [number, number][][] }

/** Star patterns people know by name, and the constellation each belongs to. */
export const ASTERISMS: [string, string][] = [
  ["Big Dipper", "UMa"], ["Plough", "UMa"], ["Saptarishi", "UMa"], ["Little Dipper", "UMi"], ["Southern Cross", "Cru"],
  ["Orion's Belt", "Ori"], ["Teapot", "Sgr"], ["Great Square of Pegasus", "Peg"], ["Sickle", "Leo"],
  ["Northern Cross", "Cyg"], ["Kite", "Boo"], ["Keystone", "Her"], ["Seven Sisters", "Tau"],
];

/** "alpha centauri", "α Cen", "alpha-1 cen" -> "alp cen" (the form names.json uses), or null. */
export function bayerKey(q: string, consts: Constellation[]): string | null {
  const parts = fold(q).split(" ").filter(Boolean);
  if (parts.length < 2) return null;
  const m = /^([a-z]+)(?:-?(\d))?$/.exec(parts[0]);
  if (!m) return null;
  const g = GREEK.find(([word, abbr]) => m[1] === word || m[1] === abbr);
  if (!g) return null;
  const rest = parts.slice(1).join(" ");
  const c = consts.find((k) => fold(k.id) === rest || fold(k.name) === rest || fold(k.genitive) === rest);
  return c ? `${g[1]} ${fold(c.id)}` : null;
}

/** The names.json Bayer form ("Alp-1 Cen") folded to compare with bayerKey ("alp cen"). */
export const bayerOf = (b: string) => fold(b).replace(/-\d\b/, "").replace(/(\D)\d\b/, "$1");

export interface ConstHit { c: Constellation; via?: string; score: number }

export function searchConstellations(q: string, consts: Constellation[]): ConstHit[] {
  const t = fold(q);
  if (t.length < 2) return [];
  const out: ConstHit[] = [];
  const rank = (name: string): number => {
    const n = fold(name);
    if (n === t) return 0;
    if (n.startsWith(t)) return 1;
    if (t.length >= 3 && n.split(" ").some((w) => w.startsWith(t))) return 2;
    if (t.length >= 4 && n.includes(t)) return 3;
    return -1;
  };
  for (const c of consts) {
    const r = (x: number) => (x < 0 ? 9 : x);
    const latin = Math.min(r(rank(c.name)), r(rank(c.genitive)), fold(c.id) === t ? 0 : 9);
    const english = c.english && fold(c.english) !== fold(c.name) ? r(rank(c.english)) : 9;
    if (latin < 9 || english < 9) out.push(english < latin ? { c, via: c.english, score: english } : { c, score: latin });
  }
  for (const [name, id] of ASTERISMS) {
    const s = rank(name);
    const c = consts.find((k) => k.id === id);
    if (s >= 0 && c && !out.some((o) => o.c === c && o.score <= s)) out.push({ c, via: name, score: s });
  }
  return out.sort((a, b) => a.score - b.score).slice(0, 4);
}

/** How wide a view shows the whole figure, in degrees. */
export function constellationSpan(c: Constellation): number {
  if (!c.label) return 60;
  const [ra0, dec0] = c.label;
  const r = Math.PI / 180;
  let max = 0;
  for (const seg of c.lines) for (const [ra, dec] of seg) {
    const cosd = Math.sin(dec0 * r) * Math.sin(dec * r) + Math.cos(dec0 * r) * Math.cos(dec * r) * Math.cos((ra - ra0) * r);
    max = Math.max(max, Math.acos(Math.min(1, Math.max(-1, cosd))) / r);
  }
  return Math.min(120, Math.max(30, max * 2.6));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseDeepSky(json: any): DeepSky[] {
  const rows = Array.isArray(json?.objects) ? json.objects : [];
  const out: DeepSky[] = [];
  for (const r of rows) {
    if (!Array.isArray(r) || !Number.isFinite(r[5]) || !Number.isFinite(r[6])) continue;
    const [id, name, kind, mag, size, ra, dec, aliases] = r;
    const al: string[] = Array.isArray(aliases) ? aliases.map(String) : [];
    const shown = al[0] && !name ? al[0] : name || al[0] || id;
    out.push({ id: String(id), name: String(shown), ngc: "", kind: String(kind || "deep-sky object"), mag: Number.isFinite(mag) ? mag : null,
      size: String(size ?? ""), sizeArcmin: Number.parseFloat(String(size ?? "")) || 5, ra, dec,
      aliases: [name, ...al].filter((x: string) => x && x !== shown) });
  }
  return out;
}

export interface DsoHit { d: DeepSky; score: number }

const keyCache = new WeakMap<DeepSky, { id: string; ngc: string; names: string[] }>();
function keysOf(d: DeepSky) {
  let k = keyCache.get(d);
  if (!k) {
    const fid = fold(d.id);
    k = { id: squash(d.id), ngc: d.ngc ? squash(d.ngc) : "", names: [d.name, ...(d.aliases ?? [])].map(fold).filter((n) => n && n !== fid) };
    keyCache.set(d, k);
  }
  return k;
}

/** Works out the search words of a long list a little at a time, so that the first letters typed don't wait for it. */
export async function prepareDeepSky(list: DeepSky[], breath: () => Promise<void> = () => new Promise((r) => setTimeout(r))): Promise<DeepSky[]> {
  for (let i = 0; i < list.length; i++) { keysOf(list[i]); if (i % 500 === 499) await breath(); }
  return list;
}

/** Messier and NGC/IC objects by number ("m13", "ngc 5139", "ic434", "c 41") or by name or alias. */
export function searchDeepSky(q: string, lists: DeepSky[][], limit = 6): DsoHit[] {
  const t = fold(q), tq = squash(q);
  if (!tq) return [];
  const byNumber = /^(m|ngc|ic|c|cr|mel|b|pgc|vdb|sh2|tr|st|h)\d+[a-z]?$/.test(tq);
  if (!byNumber && t.length < 3) return [];
  const out: DsoHit[] = [];
  const seen = new Set<string>();
  for (const list of lists) for (const d of list) {
    const k = keysOf(d);
    let s = 9;
    if (k.id === tq || (k.ngc && k.ngc === tq)) s = 0;
    else if (!byNumber) {
      for (const n of k.names) {
        const v = n === t ? 0 : n.startsWith(t) ? 1 : n.split(" ").some((w) => w.startsWith(t)) ? 2 : t.length >= 4 && n.includes(t) ? 3 : 9;
        if (v < s) s = v;
      }
    }
    const key = k.ngc || k.id;
    if (s < 9 && !seen.has(key)) { seen.add(key); out.push({ d, score: s }); }
  }
  return out.sort((a, b) => a.score - b.score || (a.d.mag ?? 30) - (b.d.mag ?? 30)).slice(0, limit);
}

/** "Gaia DR4 4472832130942575872", "DR3 …", "source_id …" or a bare long number -> the id. */
export function gaiaIdFromQuery(q: string): bigint | null {
  const m = /^(?:gaia\s*(?:dr\d)?|dr\d|source[_ ]?id)?\s*[:#]?\s*(\d{6,20})$/i.exec(q.trim());
  if (!m) return null;
  try { return BigInt(m[1]); } catch { return null; }
}

/** HEALPix (nested scheme) pixel centre -> RA, Dec in degrees. */
export function healpixNestToRaDec(nside: number, ipix: number): { ra: number; dec: number } {
  const npface = nside * nside;
  const face = Math.floor(ipix / npface);
  let ipf = ipix % npface;
  let ix = 0, iy = 0;
  for (let bit = 0; ipf > 0; bit++) { // de-interleave the bits: even ones are x, odd ones are y
    ix += (ipf & 1) * 2 ** bit; ipf = Math.floor(ipf / 2);
    iy += (ipf & 1) * 2 ** bit; ipf = Math.floor(ipf / 2);
  }
  const jrll = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4], jpll = [1, 3, 5, 7, 0, 2, 4, 6, 1, 3, 5, 7];
  const jr = jrll[face] * nside - ix - iy - 1;
  let nr: number, z: number, kshift: number;
  if (jr < nside) { nr = jr; z = 1 - (nr * nr) / (3 * npface); kshift = 0; }
  else if (jr > 3 * nside) { nr = 4 * nside - jr; z = -1 + (nr * nr) / (3 * npface); kshift = 0; }
  else { nr = nside; z = ((2 * nside - jr) * 2) / (3 * nside); kshift = (jr - nside) & 1; }
  let jp = (jpll[face] * nr + ix - iy + 1 + kshift) / 2;
  if (jp > 4 * nside) jp -= 4 * nside;
  if (jp < 1) jp += 4 * nside;
  const phi = (jp - (kshift + 1) * 0.5) * (Math.PI / 2 / nr);
  return { ra: ((phi * 180) / Math.PI + 360) % 360, dec: 90 - (Math.acos(z) * 180) / Math.PI };
}

/** Every Gaia source_id carries its HEALPix level-12 pixel in the top bits, so it says where the star is (to ~1 arcminute). */
export function gaiaIdPosition(id: bigint): { ra: number; dec: number } | null {
  if (id <= 0n) return null;
  const pix = Number(id >> 35n);
  if (pix >= 12 * 4096 * 4096) return null;
  return healpixNestToRaDec(4096, pix);
}
