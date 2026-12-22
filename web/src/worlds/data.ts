// Planets of other stars, from the NASA Exoplanet Archive: grouped into systems, sorted, classified and searched.
export interface Planet {
  name: string; letter: string; radius: number | null; mass: number | null; period: number | null; au: number | null; ecc: number;
  temp: number | null; flux: number | null; year: number | null; method: string;
  /** Gets about as much warmth from its star as liquid water needs. */
  temperate: boolean;
}
export interface System {
  name: string;
  /** The archive's own name for the star, when a better-known one is shown. */
  aka: string; ra: number | null; dec: number | null; ly: number | null; teff: number | null; srad: number | null; smass: number | null; vmag: number | null;
  lum: number | null; planets: Planet[];
}
export interface Worlds { updated: Date; systems: System[]; planetCount: number }

/** Light given off compared with the Sun, from temperature and radius. */
export const luminosity = (teff: number | null, rad: number | null): number | null => (teff && rad ? rad * rad * (teff / 5772) ** 4 : null);
/** Inner and outer edge (au) of the zone where a rocky planet with air could keep liquid water (about 1.1 to 0.36 of Earth's sunlight). */
export const habitableZone = (lum: number): [number, number] => [Math.sqrt(lum / 1.107), Math.sqrt(lum / 0.356)];

export interface Kind { id: "rocky" | "super" | "mini" | "neptune" | "giant" | "unknown"; label: string; about: string }
export function planetKind(r: number | null): Kind {
  if (r === null) return { id: "unknown", label: "Size not measured", about: "Only its pull on the star has been measured so far." };
  if (r < 1.25) return { id: "rocky", label: "About Earth's size", about: "Small enough to be mostly rock and metal." };
  if (r < 2) return { id: "super", label: "Super-Earth", about: "Bigger than Earth but smaller than Neptune. There is nothing like it in our Solar System." };
  if (r < 3.5) return { id: "mini", label: "Mini-Neptune", about: "Probably a rocky heart under a deep layer of gas or water." };
  if (r < 6) return { id: "neptune", label: "Neptune-like", about: "A cold or warm giant of ices and gas." };
  return { id: "giant", label: "Gas giant", about: "Mostly hydrogen and helium, like Jupiter, with no ground to stand on." };
}

/** Colour of a glowing star of this temperature, 0..1 (Tanner Helland's fit). */
export function starColour(teff: number | null): [number, number, number] {
  const t = Math.min(30000, Math.max(1800, teff ?? 5772)) / 100, c = (v: number) => Math.min(1, Math.max(0, v / 255));
  return [t <= 66 ? 1 : c(329.7 * (t - 60) ** -0.1332), t <= 66 ? c(99.47 * Math.log(t) - 161.12) : c(288.12 * (t - 60) ** -0.0755), t >= 66 ? 1 : t <= 19 ? 0 : c(138.52 * Math.log(t - 10) - 305.04)];
}

/** Position on an ellipse (star at the origin) after `turns` of an orbit, starting at the closest point. */
export function keplerPosition(a: number, e: number, turns: number): [number, number] {
  const M = (((turns % 1) + 1) % 1) * 2 * Math.PI;
  let E = e > 0.8 ? Math.PI : M;
  for (let k = 0; k < 30; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-9) break; }
  return [a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E)];
}

export function yearWords(days: number | null): string {
  if (days === null) return "not known";
  if (days < 1) return `${(days * 24).toFixed(1)} hours`;
  if (days < 20) return `${days.toFixed(1)} days`;
  if (days < 1000) return `${Math.round(days)} days`;
  const y = days / 365.25;
  return `${y < 20 ? y.toFixed(1) : Math.round(y).toLocaleString("en-GB")} years`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseWorlds(j: any): Worlds {
  if (!Array.isArray(j?.planets) || !Array.isArray(j?.fields)) throw new Error("exoplanets.json: not a planet list");
  const at = Object.fromEntries((j.fields as string[]).map((f, i) => [f, i]));
  const by = new Map<string, System>();
  for (const r of j.planets as unknown[][]) {
    const n = (k: string): number | null => { const v = at[k] === undefined ? null : r[at[k]]; return typeof v === "number" && Number.isFinite(v) ? v : null; };
    const host = String(r[at.host]), name = String(r[at.name]);
    let s = by.get(host);
    if (!s) {
      const pc = n("pc");
      s = { name: KNOWN_AS[host] ?? host, aka: host, ra: n("ra"), dec: n("dec"), ly: pc === null ? null : pc * 3.26156, teff: n("teff"), srad: n("srad"), smass: n("smass"), vmag: n("vmag"), lum: luminosity(n("teff"), n("srad")), planets: [] };
      by.set(host, s);
    }
    const period = n("period"), smass = n("smass");
    const au = n("au") ?? (period && smass ? Math.cbrt(smass * (period / 365.25) ** 2) : null);
    const flux = n("flux") ?? (s.lum && au ? s.lum / (au * au) : null);
    s.planets.push({
      name, letter: name.startsWith(host) ? name.slice(host.length).trim() || name : name.split(" ").pop()!, radius: n("radius"), mass: n("mass"), period, au,
      ecc: Math.min(0.97, Math.max(0, n("ecc") ?? 0)), temp: n("temp"), flux, year: n("year"), method: String(r[at.method] ?? ""),
      temperate: flux !== null && flux <= 1.107 && flux >= 0.356,
    });
  }
  const systems = [...by.values()];
  for (const s of systems) s.planets.sort((a, b) => (a.au ?? 1e9) - (b.au ?? 1e9) || a.name.localeCompare(b.name));
  return { updated: new Date(j.updated), systems, planetCount: j.planets.length };
}

/** Stars the archive lists under a name few people would search for. */
const KNOWN_AS: Record<string, string> = { "KOI-351": "Kepler-90" };

const dist = (s: System) => s.ly ?? 1e9;
const first = (s: System) => Math.min(...s.planets.map((p) => p.year ?? 9999));
const latest = (s: System) => Math.max(...s.planets.map((p) => p.year ?? 0));
export interface Preset { id: string; name: string; about: string; pick: (all: System[]) => System[] }
export const PRESETS: Preset[] = [
  { id: "near", name: "Nearest", about: "The closest planets beyond the Solar System.", pick: (a) => [...a].sort((x, y) => dist(x) - dist(y)) },
  { id: "life", name: "Could have water", about: "Planets under twice Earth's size that get the right warmth for liquid water. That doesn't mean there is water, or air.",
    pick: (a) => a.filter((s) => s.planets.some((p) => p.temperate && p.radius !== null && p.radius < 2)).sort((x, y) => dist(x) - dist(y)) },
  { id: "many", name: "Big families", about: "Stars with the most known planets.", pick: (a) => a.filter((s) => s.planets.length > 2).sort((x, y) => y.planets.length - x.planets.length || dist(x) - dist(y)) },
  { id: "hot", name: "Hottest", about: "Worlds so close to their star that rock would melt on them.", pick: (a) => a.filter((s) => s.planets.some((p) => (p.temp ?? 0) > 1400)).sort((x, y) => Math.max(...y.planets.map((p) => p.temp ?? 0)) - Math.max(...x.planets.map((p) => p.temp ?? 0))) },
  { id: "new", name: "Newest", about: "The latest discoveries in the archive.", pick: (a) => [...a].sort((x, y) => latest(y) - latest(x) || dist(x) - dist(y)) },
  { id: "old", name: "First found", about: "Where it all began: the first planets found around other stars, from 1992.", pick: (a) => [...a].sort((x, y) => first(x) - first(y) || dist(x) - dist(y)) },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function findSystems(all: System[], q: string, max = 60): System[] {
  const t = norm(q);
  if (!t) return [];
  const hits: [number, System][] = [];
  for (const s of all) {
    const n = norm(s.name);
    const k = n === t || norm(s.aka) === t || s.planets.some((p) => norm(p.name).replace(/ [a-z]$/, "") === t) ? 0 : s.planets.some((p) => norm(p.name) === t) ? 1 : n.startsWith(t) ? 2 : n.includes(t) ? 3 : -1;
    if (k >= 0) hits.push([k, s]);
  }
  return hits.sort((a, b) => a[0] - b[0] || dist(a[1]) - dist(b[1])).slice(0, max).map((h) => h[1]);
}

export const METHODS: Record<string, string> = {
  Transit: "It passes in front of its star and dims it a little each time round.",
  "Radial Velocity": "Its pull makes the star wobble towards us and away.",
  Imaging: "Photographed directly, with the star's glare blocked out.",
  Microlensing: "Its gravity briefly magnified the light of a star far behind it.",
  Astrometry: "The star was seen swaying from side to side on the sky.",
  "Transit Timing Variations": "It tugs on another planet, so that one arrives early or late.",
  "Eclipse Timing Variations": "It shifts the timing of a pair of stars eclipsing each other.",
  "Pulsar Timing": "It makes the ticks of a dead, spinning star arrive early or late.",
  "Orbital Brightness Modulation": "Its glow and pull change the star's brightness as it goes round.",
};
