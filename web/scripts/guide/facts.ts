// What the guide pages say in numbers. Everything here is worked out from the site's own star data and the IAU constellation borders.
import { readFileSync } from "node:fs";
import { Constellation } from "astronomy-engine";
import { parseBand, parseManifest, type Catalog } from "../../src/data/catalog";

export const LY = 3.26156;
const DATA = new URL("../../public/data/", import.meta.url), json = (f: string) => JSON.parse(readFileSync(new URL(f, DATA), "utf8"));
export interface Star { name: string; bayer: string; ra: number; dec: number; g: number; ly: number | null; bpRp: number; rgb: number; hip: number; con: string }
export interface Deep { id: string; name: string; kind: string; mag: number; ra: number; dec: number; con: string }
export interface Facts {
  id: string; name: string; english: string; genitive: string; lines: [number, number][][]; centre: [number, number];
  /** Square degrees, and place among the 88 by size. */
  area: number; rank: number; decMin: number; decMax: number; stars: Star[]; naked: number; deep: Deep[]; next: string[]; month: number;
}

/** Colour as the site draws it: 0xRRGGBB → "#rrggbb". */
export const hex = (rgb: number): string => `#${[(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const conOf = (ra: number, dec: number): string => Constellation((((ra / 15) % 24) + 24) % 24, dec).symbol;
/** The month when something at this right ascension is highest at 9 in the evening (0 = January). */
export function bestMonth(ra: number): number {
  // the sidereal time at 21:00 local mean time is about 3 h 43 m on 1 January and gains 24 h a year
  const days = ((((ra / 15 - 3.72) % 24) + 24) % 24) / 24 * 365.25;
  return new Date(Date.UTC(2027, 0, 1 + Math.round(days))).getUTCMonth();
}
/** The latitudes from which all of it, or any of it, rises. */
export const seenFrom = (decMin: number, decMax: number): { all: [number, number]; some: [number, number] } => ({
  all: [Math.max(-90, decMax - 90), Math.min(90, decMin + 90)], some: [Math.max(-90, decMin - 90), Math.min(90, decMax + 90)],
});

export function loadStars(): Star[] {
  const m = parseManifest(json("manifest.json")), b = m.bands[0], buf = readFileSync(new URL(b.file, DATA));
  const c: Catalog = parseBand(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, m, b);
  const names = new Map<number, { name: string; bayer: string }>((json("names.json") as { hip: number; name: string; bayer: string }[]).map((n) => [n.hip, n]));
  return Array.from({ length: c.count }, (_, i) => {
    const n = c.hip[i] > 0 ? names.get(c.hip[i]) : undefined, sure = !(c.plxOverErr[i] < (c.g[i] < 4 ? 30 : 15)); // very bright stars dazzle Gaia (it puts Mintaka four times too near), so ask more of them; Hipparcos stars carry no error here
    return { name: n?.name ?? "", bayer: n?.bayer ?? "", ra: c.ra[i], dec: c.dec[i], g: c.g[i], ly: c.plx[i] > 0 && sure ? (1000 / c.plx[i]) * LY : null, bpRp: c.bpRp[i], rgb: c.rgb[i], hip: c.hip[i], con: conOf(c.ra[i], c.dec[i]) };
  }).sort((a, b) => a.g - b.g);
}

export function loadFacts(stars = loadStars()): Facts[] {
  // walk the whole sky in equal steps to measure each constellation and find its neighbours
  const STEP = 0.25, grid: string[][] = [], area = new Map<string, number>(), lo = new Map<string, number>(), hi = new Map<string, number>(), touch = new Map<string, Map<string, number>>();
  const meet = (a: string, b: string) => { if (a === b) return; for (const [x, y] of [[a, b], [b, a]]) { const t = touch.get(x) ?? new Map<string, number>(); t.set(y, (t.get(y) ?? 0) + 1); touch.set(x, t); } };
  for (let r = 0; r < 180 / STEP; r++) {
    const dec = -90 + (r + 0.5) * STEP, row: string[] = [], cell = STEP * STEP * Math.cos((dec * Math.PI) / 180);
    for (let k = 0; k < 360 / STEP; k++) {
      const c = conOf((k + 0.5) * STEP, dec); row.push(c);
      area.set(c, (area.get(c) ?? 0) + cell);
      if (dec - STEP / 2 < (lo.get(c) ?? 91)) lo.set(c, dec - STEP / 2); if (dec + STEP / 2 > (hi.get(c) ?? -91)) hi.set(c, dec + STEP / 2);
      if (k) meet(row[k - 1], c); if (r) meet(grid[r - 1][k], c);
    }
    meet(row[0], row[row.length - 1]); grid.push(row);
  }
  const order = [...area].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const messier: Deep[] = json("messier.json").objects.map((o: Deep) => ({ ...o, mag: Number(o.mag), con: conOf(o.ra, o.dec) }));
  const figures = json("constellations.json").constellations as { id: string; name: string; english: string; genitive: string; label: [number, number]; lines: [number, number][][] }[];
  const ids = [...new Set(figures.map((f) => f.id))];
  return ids.map((id) => {
    const parts = figures.filter((f) => f.id === id), f = parts[0], lines = parts.flatMap((p) => p.lines), mine = stars.filter((s) => s.con === id);
    const v = lines.flat().reduce((a, [ra, dec]) => { const r = (ra * Math.PI) / 180, d = (dec * Math.PI) / 180; return [a[0] + Math.cos(d) * Math.cos(r), a[1] + Math.cos(d) * Math.sin(r), a[2] + Math.sin(d)]; }, [0, 0, 0]);
    const centre: [number, number] = [((Math.atan2(v[1], v[0]) * 180) / Math.PI + 360) % 360, (Math.atan2(v[2], Math.hypot(v[0], v[1])) * 180) / Math.PI];
    return {
      id, name: f.name.replace(/^Serpens \S+$/, "Serpens"), english: f.english, genitive: f.genitive, lines, centre, area: Math.round(area.get(id)!), rank: order.indexOf(id) + 1,
      decMin: lo.get(id)!, decMax: hi.get(id)!, stars: mine, naked: mine.filter((s) => s.g < 6).length, deep: messier.filter((o) => o.con === id).sort((a, b) => a.mag - b.mag),
      next: [...(touch.get(id) ?? [])].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).map(([c]) => c), month: bestMonth(centre[0]),
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
