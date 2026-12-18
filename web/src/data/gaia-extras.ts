// Extra Gaia DR4 products: Gaia's own measurements of bright stars, and the black holes and
// planets Gaia found. Built by `starmap-data extras` into public/models/.
export interface StarProps { teff: number | null; r: number | null; lum: number | null; mass: number | null; age: number | null; evol: number | null; sptype: string | null; vari: string | null }
export interface BlackHole { name: string; id: string; ra: number; dec: number; ly: number | null; g: number | null; bp_rp: number | null; m_star: number | null; m_bh: number | null; period_yr: number | null; ecc: number | null; incl: number | null }
export interface Planet { name: string; ra: number; dec: number; g: number | null; ly: number | null; transit: boolean; confirmed: boolean; known: string | null }
export interface Marker { kind: "bh" | "planet"; key: string; label: string; ra: number; dec: number }

/* eslint-disable @typescript-eslint/no-explicit-any */
export class GaiaExtras {
  private byId = new Map<string, number>();
  readonly blackHoles: BlackHole[];
  readonly planets: Planet[];

  constructor(private p: any, bh: any[], exo: any) {
    p?.id?.forEach((id: string, i: number) => this.byId.set(id, i));
    this.blackHoles = Array.isArray(bh) ? bh : [];
    const n = Number(exo?.count) || 0;
    this.planets = Array.from({ length: n }, (_, i) => ({
      name: exo.name[i], ra: exo.ra[i], dec: exo.dec[i], g: exo.g[i], ly: exo.ly[i],
      transit: exo.kind[i] === "t", confirmed: !!exo.confirmed[i], known: exo.known[i],
    }));
  }

  props(sourceId: bigint): StarProps | null {
    const i = this.byId.get(sourceId.toString());
    if (i === undefined) return null;
    const p = this.p;
    return { teff: p.teff[i], r: p.r[i], lum: p.lum[i], mass: p.mass[i], age: p.age[i], evol: p.evol[i], sptype: p.sptype[i], vari: p.vari[i] };
  }

  /** Black holes always; planets that are confirmed, plus every candidate when `allPlanets`. */
  markers(allPlanets: boolean): Marker[] {
    const out: Marker[] = this.blackHoles.map((b) => ({ kind: "bh", key: `bh:${b.name}`, label: b.name, ra: b.ra, dec: b.dec }));
    for (const p of this.planets) if (allPlanets || p.confirmed) out.push({ kind: "planet", key: `planet:${p.name}`, label: p.name, ra: p.ra, dec: p.dec });
    return out;
  }

  search(q: string): Marker[] {
    const t = q.trim().toLowerCase().replace(/[\s-]+/g, "");
    if (t.length < 3) return [];
    const hit = (s: string) => s.toLowerCase().replace(/[\s-]+/g, "").includes(t);
    return this.markers(true).filter((m) => hit(m.label)).slice(0, 4);
  }

  blackHole(name: string): BlackHole | undefined { return this.blackHoles.find((b) => b.name === name); }
  planet(name: string): Planet | undefined { return this.planets.find((p) => p.name === name); }
}

const VARI: Record<string, string> = {
  LPV: "long-period variable: a cool giant that slowly pulses over months",
  CP: "chemically peculiar star whose brightness changes as it spins",
  ACV: "magnetic star with bright and dark patches (an α² CVn star)",
  ECL: "eclipsing binary: two stars that take turns passing in front of each other",
  ELL: "close pair of stars stretched into egg shapes by each other's gravity",
  "BE|GCAS": "Be star: spins so fast it throws off a disc of gas",
  GDOR: "γ Doradus star: gently pulses over a day or two",
  "DSCT|SXPHE": "δ Scuti star: pulses every few hours",
  SPB: "slowly pulsating hot blue star",
  BCEP: "β Cephei star: a hot star that pulses every few hours",
  ACYG: "α Cygni variable: a supergiant with irregular pulses",
  SOLARLIKE: "solar-like activity: starspots and flares, like the Sun",
  RS: "RS CVn star: an active binary with big starspots",
  SXARI: "SX Arietis star: a hot magnetic star with spots",
  DCEP: "Cepheid: pulses like clockwork; used to measure distances",
  RR: "RR Lyrae star: an old pulsating star", YSO: "young star still forming",
  WD: "white dwarf", MICROLENSING: "microlensing event",
};
export const variLabel = (code: string): string => VARI[code] ?? code;

/** FLAME evolutionary stage (100..1300) in words; the radius (in Suns) tells giants from subgiants. */
export function evolLabel(v: number | null, radius: number | null = null): string | null {
  if (v === null || !Number.isFinite(v)) return null;
  if (v < 360) return "main sequence";
  if (v < 420) return "near the end of its main-sequence life";
  if (radius !== null && radius >= 10) return v >= 900 ? "helium-burning giant" : "giant";
  if (v < 490) return "subgiant";
  return v < 900 ? "red giant" : "helium-burning giant";
}
