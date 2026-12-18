import type { Catalog } from "./catalog";
import { angSepDeg, radecToVec } from "../astro/vec";

export interface NameEntry { hip: number; name: string; bayer: string; index: number }
export interface Hit { index: number; label: string }

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Attach names (keyed by HIP) to catalogue rows. Names for absent stars are dropped. */
export function parseNames(json: unknown, cat: Catalog): NameEntry[] {
  const byHip = new Map<number, number>();
  for (let i = 0; i < cat.count; i++) if (cat.hip[i] > 0 && !byHip.has(cat.hip[i])) byHip.set(cat.hip[i], i);
  const out: NameEntry[] = [];
  for (const e of (Array.isArray(json) ? json : []) as { hip: number; name: string; bayer?: string }[]) {
    const index = byHip.get(Number(e.hip));
    if (index !== undefined) out.push({ hip: Number(e.hip), name: e.name ?? "", bayer: e.bayer ?? "", index });
  }
  return out;
}

export function releaseName(release: string): string {
  const m = /^gaiadr(\d+)$/i.exec(release);
  return m ? `Gaia DR${m[1]}` : release.startsWith("hyg") ? "HYG" : release;
}

export function starLabel(i: number, cat: Catalog, names: NameEntry[]): string {
  const n = names.find((e) => e.index === i);
  if (n?.name) return n.name;
  if (n?.bayer) return n.bayer;
  if (cat.hip[i] > 0) return `HIP ${cat.hip[i]}`;
  const id = cat.ids[i];
  if (id < 0n) return `${releaseName(cat.release)} ${-id}`;
  return `${releaseName(cat.release)} ${id}`;
}

function parseSexagesimal(parts: string[], hours: boolean): number | null {
  const nums = parts.map(Number);
  if (nums.some((x) => !Number.isFinite(x))) return null;
  const sign = parts[0].trim().startsWith("-") ? -1 : 1;
  const [a, b = 0, c = 0] = nums.map(Math.abs);
  const v = sign * (a + b / 60 + c / 3600);
  return hours ? v * 15 : v;
}

/** "101.28 -16.71", "6h45m09s -16d42m58s" or "06 45 08.9 -16 42 58" -> degrees. */
export function parseCoords(q: string): { ra: number; dec: number } | null {
  const hms = /^([+-]?\d+(?:\.\d+)?)h\s*(\d+(?:\.\d+)?)m\s*(\d+(?:\.\d+)?)s?\s*[, ]\s*([+-]?\d+(?:\.\d+)?)[d°]\s*(\d+(?:\.\d+)?)['m]?\s*(\d+(?:\.\d+)?)?["s]?$/i.exec(q);
  if (hms) {
    const ra = parseSexagesimal([hms[1], hms[2], hms[3]], true);
    const dec = parseSexagesimal([hms[4], hms[5], hms[6] ?? "0"], false);
    return ra !== null && dec !== null ? { ra, dec } : null;
  }
  const parts = q.split(/[\s,]+/).filter(Boolean);
  if (!parts.every((p) => /^[+-]?\d+(\.\d+)?$/.test(p))) return null;
  if (parts.length === 2) return { ra: Number(parts[0]), dec: Number(parts[1]) };
  if (parts.length === 6) {
    const ra = parseSexagesimal(parts.slice(0, 3), true);
    const dec = parseSexagesimal(parts.slice(3), false);
    return ra !== null && dec !== null ? { ra, dec } : null;
  }
  return null;
}

export function search(query: string, cat: Catalog, names: NameEntry[], limit = 8): Hit[] {
  const q = fold(query);
  if (!q) return [];
  const label = (index: number): Hit => ({ index, label: starLabel(index, cat, names) });

  const hip = /^hip\s*(\d+)$/.exec(q);
  if (hip) {
    const n = Number(hip[1]);
    const i = Array.prototype.findIndex.call(cat.hip, (h: number) => h === n);
    return i >= 0 ? [label(i)] : [];
  }
  if (/^\d{6,20}$/.test(q)) {
    const id = BigInt(q);
    for (let i = 0; i < cat.count; i++) if (cat.ids[i] === id) return [label(i)];
    return [];
  }
  const coords = parseCoords(q);
  if (coords && coords.dec >= -90 && coords.dec <= 90) {
    const c = radecToVec(((coords.ra % 360) + 360) % 360, coords.dec);
    let best = -1, bestSep = 0.5;
    for (let i = 0; i < cat.count; i++) {
      const s = angSepDeg(c, radecToVec(cat.ra[i], cat.dec[i]));
      if (s < bestSep) { bestSep = s; best = i; }
    }
    return best >= 0 ? [label(best)] : [];
  }
  const scored: { e: NameEntry; score: number }[] = [];
  for (const e of names) {
    const n = fold(e.name), b = fold(e.bayer);
    let score = -1;
    if (n === q || b === q) score = 0;
    else if (n.startsWith(q)) score = 1;
    else if (b.startsWith(q)) score = 2;
    else if (q.length >= 3 && n.includes(q)) score = 3;
    if (score >= 0) scored.push({ e, score });
  }
  scored.sort((a, b) => a.score - b.score || cat.g[a.e.index] - cat.g[b.e.index]);
  return scored.slice(0, limit).map(({ e }) => label(e.index));
}
