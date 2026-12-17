import { FLAG_COLOUR_OK, FLAG_PHOT_HIP, isPreview, type Catalog } from "./catalog";
import type { NameEntry } from "./search";
import { temperatureFromBpRp } from "../ui/format";

export type SpectralClass = "O" | "B" | "A" | "F" | "G" | "K" | "M";
export const CLASSES: SpectralClass[] = ["O", "B", "A", "F", "G", "K", "M"];

/** Approximate class from the colour temperature (no luminosity class, no reddening). */
export function spectralClass(teff: number | null): SpectralClass | null {
  if (teff === null || !Number.isFinite(teff)) return null;
  if (teff >= 30000) return "O";
  if (teff >= 10500) return "B";
  if (teff >= 7300) return "A";
  if (teff >= 6000) return "F";
  if (teff >= 5300) return "G";
  if (teff >= 3900) return "K";
  return "M";
}

export interface StarFacts { distLy: number | null; teff: number | null; cls: SpectralClass | null; absMag: number | null; pm: number; rv: number | null }

/** What we can say about a star, leaving out anything the data does not support. */
export function starFacts(cat: Catalog, i: number): StarFacts {
  const trustedSource = (cat.flags[i] & FLAG_PHOT_HIP) !== 0 || isPreview(cat.release);
  const plx = cat.plx[i];
  const goodPlx = plx > 0 && (trustedSource ? true : cat.plxOverErr[i] > 10);
  const teff = (cat.flags[i] & FLAG_COLOUR_OK) ? temperatureFromBpRp(cat.bpRp[i]) : null;
  const pm = Math.hypot(cat.pmra[i], cat.pmdec[i]);
  return {
    distLy: goodPlx ? (1000 / plx) * 3.26156 : null,
    teff, cls: spectralClass(teff),
    absMag: goodPlx ? cat.g[i] + 5 * Math.log10(plx / 100) : null,
    pm: Number.isFinite(pm) ? pm : 0,
    rv: Number.isFinite(cat.rv[i]) ? cat.rv[i] : null,
  };
}

export interface StarQuery {
  magMin?: number; magMax?: number;
  distLyMin?: number; distLyMax?: number;
  classes?: SpectralClass[];
  absMagMax?: number;          // brighter than this absolute magnitude (luminous stars)
  pmMin?: number;              // mas/yr
  rv?: "approaching" | "receding";
  named?: boolean;
}
export type QuerySort = "brightness" | "distance" | "motion" | "temperature";

export function runQuery(cat: Catalog, q: StarQuery, names: NameEntry[], sort: QuerySort = "brightness", limit = 200):
  { indices: number[]; total: number } {
  const named = q.named ? new Set(names.filter((n) => n.name).map((n) => n.index)) : null;
  const hits: { i: number; key: number }[] = [];
  const needFacts = q.distLyMin !== undefined || q.distLyMax !== undefined || q.classes?.length || q.absMagMax !== undefined
    || q.pmMin !== undefined || q.rv || sort !== "brightness";
  for (let i = 0; i < cat.count; i++) {
    const g = cat.g[i];
    if (q.magMin !== undefined && !(g >= q.magMin)) continue;
    if (q.magMax !== undefined && !(g <= q.magMax)) continue;
    if (named && !named.has(i)) continue;
    let key = g;
    if (needFacts) {
      const f = starFacts(cat, i);
      if (q.distLyMin !== undefined && !(f.distLy !== null && f.distLy >= q.distLyMin)) continue;
      if (q.distLyMax !== undefined && !(f.distLy !== null && f.distLy <= q.distLyMax)) continue;
      if (q.classes?.length && !(f.cls && q.classes.includes(f.cls))) continue;
      if (q.absMagMax !== undefined && !(f.absMag !== null && f.absMag <= q.absMagMax)) continue;
      if (q.pmMin !== undefined && !(f.pm >= q.pmMin)) continue;
      if (q.rv === "approaching" && !(f.rv !== null && f.rv < 0)) continue;
      if (q.rv === "receding" && !(f.rv !== null && f.rv > 0)) continue;
      if (sort === "distance") key = f.distLy ?? Infinity;
      if (sort === "motion") key = -f.pm;
      if (sort === "temperature") key = -(f.teff ?? 0);
    }
    hits.push({ i, key });
  }
  hits.sort((a, b) => a.key - b.key || cat.g[a.i] - cat.g[b.i]);
  return { indices: hits.slice(0, limit).map((h) => h.i), total: hits.length };
}

export const PRESETS: { label: string; query: StarQuery; sort: QuerySort }[] = [
  { label: "Nearest stars", query: { distLyMax: 50 }, sort: "distance" },
  { label: "Hottest blue stars", query: { classes: ["O", "B"] }, sort: "temperature" },
  { label: "Red giants", query: { classes: ["K", "M"], absMagMax: 0 }, sort: "brightness" },
  { label: "Fastest moving", query: { pmMin: 300 }, sort: "motion" },
  { label: "Coming towards us", query: { rv: "approaching", magMax: 4 }, sort: "brightness" },
  { label: "Sun-like stars nearby", query: { classes: ["G"], distLyMax: 100 }, sort: "distance" },
];
