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

// ---------------------------------------------------------------- in plain words
/** Names approved by the International Astronomical Union (NameExoWorlds). */
const OFFICIAL: Record<string, string> = {
  "51 Peg b": "Dimidium", "55 Cnc b": "Galileo", "55 Cnc c": "Brahe", "55 Cnc d": "Lipperhey", "55 Cnc e": "Janssen", "55 Cnc f": "Harriot",
  "PSR B1257+12 b": "Draugr", "PSR B1257+12 c": "Poltergeist", "PSR B1257+12 d": "Phobetor", "ups And b": "Saffar", "ups And c": "Samh", "ups And d": "Majriti",
  "47 UMa b": "Taphao Thong", "47 UMa c": "Taphao Kaew", "eps Eri b": "AEgir", "iot Dra b": "Hypatia", "gam Cep b": "Tadmor", "eps Tau b": "Amateru", "42 Dra b": "Orbitar",
  "mu Ara b": "Quijote", "mu Ara c": "Dulcinea", "mu Ara d": "Rocinante", "mu Ara e": "Sancho", "HD 149026 b": "Smertrios", "14 And b": "Spe", "18 Del b": "Arion", "ksi Aql b": "Fortitudo", "xi Aql b": "Fortitudo",
  "HD 86081 b": "Santamasa",
};
export const officialName = (n: string): string | null => OFFICIAL[n] ?? null;
/** What to call a planet: its official name, "Earth", or "Planet e". */
export const planetTitle = (p: Planet): string => officialName(p.name) ?? (/^[a-z]$/.test(p.letter) ? `Planet ${p.letter}` : p.letter);

/** Balance temperature: the archive's, or worked out from the sunlight. */
export const warmth = (p: Planet): number | null => p.temp ?? (p.flux !== null ? 278.5 * p.flux ** 0.25 : null);
const KIND_WORD: Record<Kind["id"], string> = { rocky: "rocky", super: "super-Earth", mini: "mini-Neptune", neptune: "like Neptune", giant: "gas giant", unknown: "" };
/** Two or three words: "Mild, rocky". */
export function climate(p: Planet): string {
  const t = warmth(p), k = KIND_WORD[planetKind(p.radius).id];
  const c = p.temperate && (t ?? 260) >= 230 ? "Mild" : t === null ? "" : t > 1000 ? "Scorching" : t > 400 ? "Very hot" : t > 273 ? "Hot" : t > 200 ? "Cold" : "Frozen";
  const out = [c, k].filter(Boolean).join(", ");
  return out ? out[0].toUpperCase() + out.slice(1) : "Little known yet";
}
/** How wide the star looks in that planet's sky, compared with the Sun in ours. */
export const starSize = (p: Planet, s: System): number | null => (s.srad && p.au ? s.srad / p.au : null);
const times = (v: number) => (v < 10 ? v.toFixed(1) : String(Math.round(v)));
export function feelsLike(p: Planet, s: System): string {
  const out: string[] = [], g = p.mass !== null && p.radius ? p.mass / p.radius ** 2 : null, z = starSize(p, s);
  if (g !== null && p.radius! < 2) out.push(Math.abs(g - 1) < 0.06 ? "You would feel about the same weight as at home." : `You would weigh ${times(g)} times what you do on Earth.`);
  if (z !== null && Math.abs(z - 1) > 0.05) out.push(z >= 1 ? `Its star would look ${times(z)} times as wide as our Sun does.` : z > 0.1 ? `Its star would look smaller than our Sun, ${Math.round(z * 100)}% as wide.` : "Its star would look like a very bright dot.");
  if (p.period !== null && p.period < 300) out.push(`You would have a birthday every ${yearWords(p.period)}.`);
  return out.join(" ");
}

// ---------------------------------------------------------------- looks (a guess from size and warmth, except our own planets)
export type LookType = "lava" | "rock" | "desert" | "ocean" | "ice" | "haze" | "bands";
/** `colours`: main, second and detail colours. `ring`: inner and outer edge in planet radii. */
export interface Look { type: LookType; colours: [string, string, string]; seed: number; ring?: [number, number, string] }
const OWN: Record<string, Omit<Look, "seed">> = {
  Mercury: { type: "rock", colours: ["#6f6a66", "#a39c94", "#3f3b39"] }, Venus: { type: "haze", colours: ["#d9b77a", "#f1dfae", "#b98a4c"] },
  Earth: { type: "ocean", colours: ["#12427a", "#4d6b35", "#b59a63"] }, Mars: { type: "desert", colours: ["#a8512c", "#d58a57", "#5f2c1b"] },
  Jupiter: { type: "bands", colours: ["#b98a63", "#efe0c4", "#b5532f"] }, Saturn: { type: "bands", colours: ["#cdb07a", "#f0e2b8", "#a98a58"], ring: [1.24, 2.27, "#d9c79c"] },
  Uranus: { type: "haze", colours: ["#8fd3dc", "#c4eef0", "#6fb8c6"] }, Neptune: { type: "haze", colours: ["#2f5fc4", "#6f9cf0", "#1c3f94"] },
};
const SETS: Record<LookType, [string, string, string][]> = {
  lava: [["#1d1413", "#4a2a20", "#ff6a1f"], ["#17120f", "#3d2a24", "#ff8a2b"], ["#241210", "#57251b", "#ff4d1a"]],
  rock: [["#5b4c42", "#98836f", "#2f2722"], ["#5a5552", "#8f8780", "#322f2d"], ["#6b4a3a", "#a87a5c", "#38251d"]],
  desert: [["#a4643a", "#dba36c", "#5e3520"], ["#9a7a4c", "#d8bd86", "#574326"], ["#8f4f3a", "#c98a68", "#4e281d"]],
  ocean: [["#0f3f73", "#4c6a3a", "#b49a66"], ["#0f5268", "#6b6a3c", "#c2a878"], ["#1c3a78", "#5a5148", "#a89a86"]],
  ice: [["#8fa9ba", "#e6f0f5", "#5d7c92"], ["#a7b4bd", "#f2f5f6", "#77818c"], ["#7f9fb8", "#d5e6ee", "#4f6c86"]],
  haze: [["#2f6fae", "#8fc2e2", "#1f4c84"], ["#3d8f9a", "#a5dcd9", "#256470"], ["#7a6aa8", "#bfb2dc", "#50437c"], ["#b38a6a", "#e2c4a2", "#7f5c43"]],
  bands: [["#a87a52", "#ecd9b8", "#a34a2a"], ["#8c6f8f", "#d9c3d3", "#6b3f5c"], ["#6f8aa3", "#d3e0ea", "#3f5f80"], ["#b08a4c", "#f0dfae", "#8c5a2c"]],
};
const HOT_GIANT: [string, string, string][] = [["#3a1414", "#8a3420", "#ff7a3a"], ["#2a1a38", "#6a3a6a", "#ff8a5a"], ["#15243f", "#3d5f8c", "#ffb27a"]];
export function look(p: Planet): Look {
  let h = 7;
  for (const c of p.name) h = (h * 31 + c.charCodeAt(0)) % 9973;
  const own = OWN[p.name];
  if (own) return { ...own, seed: (h % 500) / 10 };
  const t = warmth(p) ?? 300, k = planetKind(p.radius).id;
  const type: LookType = k === "giant" ? "bands" : k === "mini" || k === "neptune" || k === "unknown" ? "haze" : t > 1000 ? "lava" : t > 400 ? "rock" : p.temperate && t >= 230 ? "ocean" : t > 250 ? "desert" : "ice";
  const set = type === "bands" && t > 1000 ? HOT_GIANT : SETS[type];
  return { type, colours: set[h % set.length], seed: (h % 500) / 10 };
}
/** The same look as a small shaded ball, for lists and buttons. */
export function ballCss(p: Planet): string {
  const { type, colours: [a, b, c] } = look(p), shade = "radial-gradient(circle at 32% 30%, rgba(255,255,255,.35), rgba(255,255,255,0) 34%), radial-gradient(circle at 30% 30%, rgba(0,0,0,0) 45%, rgba(0,0,0,.72) 100%)";
  const skin = type === "bands" || type === "haze" ? `linear-gradient(172deg, ${b} 0 14%, ${a} 22% 34%, ${b} 42% 54%, ${type === "bands" ? c : a} 60% 66%, ${b} 74% 84%, ${a} 100%)`
    : type === "lava" ? `radial-gradient(circle at 60% 65%, ${c} 0 6%, ${a} 16%), ${a}` : `radial-gradient(ellipse at 62% 38%, ${b} 0 20%, transparent 34%), radial-gradient(ellipse at 34% 70%, ${type === "ocean" ? c : b} 0 14%, transparent 28%), ${a}`;
  return `${shade}, ${skin}`;
}

// ---------------------------------------------------------------- home, to compare with
const own = (name: string, radius: number, mass: number, period: number, au: number, ecc: number, temp: number, year: number | null): Planet =>
  ({ name, letter: name, radius, mass, period, au, ecc, temp, flux: 1 / (au * au), year, method: "", temperate: 1 / (au * au) <= 1.107 && 1 / (au * au) >= 0.356 });
export const SOLAR_SYSTEM: System = {
  name: "Solar System", aka: "Sun", ra: null, dec: null, ly: 0, teff: 5772, srad: 1, smass: 1, vmag: -26.7, lum: 1,
  planets: [own("Mercury", 0.383, 0.055, 87.97, 0.387, 0.206, 440, null), own("Venus", 0.949, 0.815, 224.7, 0.723, 0.007, 737, null), own("Earth", 1, 1, 365.26, 1, 0.017, 288, null), own("Mars", 0.532, 0.107, 686.98, 1.524, 0.093, 210, null),
    own("Jupiter", 11.21, 317.8, 4332.6, 5.203, 0.049, 165, null), own("Saturn", 9.45, 95.2, 10759, 9.58, 0.052, 134, null), own("Uranus", 4.01, 14.5, 30687, 19.19, 0.047, 76, 1781), own("Neptune", 3.88, 17.1, 60190, 30.07, 0.01, 72, 1846)],
};
