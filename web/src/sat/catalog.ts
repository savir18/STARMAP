// Satellites around Earth: reads the compact file made at deploy time (scripts/live/satellites.mjs)
// and works out where each satellite is with the standard SGP4 model (satellite.js).
import { degreesLat, degreesLong, eciToGeodetic, gstime, json2satrec, propagate, type SatRec } from "satellite.js";

export type OrbitClass = "LEO" | "MEO" | "GEO" | "HEO";
export type SatCategory = "stations" | "starlink" | "oneweb" | "gnss" | "weather" | "science" | "comms" | "amateur" | "other";

export interface Sat {
  name: string; norad: number; intl: string; epoch: string;
  mm: number; ecc: number; inc: number; raan: number; argp: number; ma: number; bstar: number; mmdot: number; mmddot: number;
  cat: SatCategory; orbit: OrbitClass;
  /** The SGP4 record, made the first time it is needed. */
  rec?: SatRec | null;
}
export interface SatCatalog { updated: Date; source: string; sats: Sat[] }

export const EARTH_R = 6378.137;
const MU = 398600.4418;

/** Time for one trip round Earth, from revolutions per day. */
export const periodMinutes = (mm: number): number => 1440 / mm;
export const semiMajorAxis = (mm: number): number => Math.cbrt(MU * ((86400 / mm) / (2 * Math.PI)) ** 2);
/** Average height above the ground in km. */
export const meanAltitude = (mm: number): number => semiMajorAxis(mm) - EARTH_R;

/**
 * Low (below 2,000 km), medium, geosynchronous (once a day, about 35,786 km), or highly elliptical.
 * GEO here includes slightly tilted geosynchronous orbits, as most catalogues do.
 */
export function orbitClass(mm: number, ecc: number): OrbitClass {
  if (ecc >= 0.25) return "HEO";
  if (mm > 0.95 && mm < 1.05) return "GEO";
  const alt = meanAltitude(mm);
  if (alt < 2000) return "LEO";
  return alt < 35786 ? "MEO" : "HEO";
}

export function launchYear(intl: string): number | null {
  const m = /^(\d{4})-/.exec(intl);
  return m ? Number(m[1]) : null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseCatalog(j: any): SatCatalog {
  if (!j || !Array.isArray(j.sats) || !Array.isArray(j.fields)) throw new Error("satellites.json: not a satellite list");
  const at = Object.fromEntries((j.fields as string[]).map((f, i) => [f, i]));
  const sats = (j.sats as unknown[][]).map((r) => {
    const g = (k: string) => r[at[k]];
    const n = (k: string) => Number(g(k));
    const s: Sat = {
      name: String(g("name")), norad: n("norad"), intl: String(g("intl")), epoch: String(g("epoch")),
      mm: n("mm"), ecc: n("ecc"), inc: n("inc"), raan: n("raan"), argp: n("argp"), ma: n("ma"),
      bstar: n("bstar"), mmdot: n("mmdot"), mmddot: n("mmddot"), cat: g("cat") as SatCategory, orbit: "LEO",
    };
    s.orbit = orbitClass(s.mm, s.ecc);
    return s;
  });
  return { updated: new Date(j.updated), source: String(j.source ?? ""), sats };
}

export function recOf(s: Sat): SatRec | null {
  if (s.rec !== undefined) return s.rec;
  try {
    s.rec = json2satrec({
      OBJECT_NAME: s.name, OBJECT_ID: s.intl, EPOCH: s.epoch, MEAN_MOTION: s.mm, ECCENTRICITY: s.ecc, INCLINATION: s.inc,
      RA_OF_ASC_NODE: s.raan, ARG_OF_PERICENTER: s.argp, MEAN_ANOMALY: s.ma, NORAD_CAT_ID: s.norad, ELEMENT_SET_NO: 999,
      BSTAR: s.bstar, MEAN_MOTION_DOT: s.mmdot, MEAN_MOTION_DDOT: s.mmddot,
    });
  } catch { s.rec = null; }
  return s.rec;
}

export interface SatState { altitude: number; speed: number; lat: number; lon: number; eci: [number, number, number] }

/** Height (km), speed (km/s) and the point on Earth below, or null if the model gives no answer. */
export function stateOf(s: Sat, when: Date): SatState | null {
  const rec = recOf(s);
  const pv = rec && propagate(rec, when);
  if (!pv || !pv.position || !pv.velocity || !Number.isFinite(pv.position.x)) return null;
  const g = eciToGeodetic(pv.position, gstime(when));
  const { x, y, z } = pv.velocity;
  return { altitude: g.height, speed: Math.hypot(x, y, z), lat: degreesLat(g.latitude), lon: degreesLong(g.longitude),
    eci: [pv.position.x, pv.position.y, pv.position.z] };
}

/** Positions (km) and velocities (km/s) of many satellites in the Earth-centred, star-fixed frame. NaN marks a failure. */
export function positions(sats: Sat[], when: Date, pos = new Float32Array(sats.length * 3), vel = new Float32Array(sats.length * 3), from = 0, to = sats.length): { pos: Float32Array; vel: Float32Array } {
  for (let i = from; i < to; i++) {
    const rec = recOf(sats[i]);
    const pv = rec && propagate(rec, when);
    const ok = pv && pv.position && Number.isFinite(pv.position.x);
    pos[3 * i] = ok ? pv.position.x : NaN; pos[3 * i + 1] = ok ? pv.position.y : NaN; pos[3 * i + 2] = ok ? pv.position.z : NaN;
    vel[3 * i] = ok ? pv.velocity.x : 0; vel[3 * i + 1] = ok ? pv.velocity.y : 0; vel[3 * i + 2] = ok ? pv.velocity.z : 0;
  }
  return { pos, vel };
}

/** One full orbit as points (km), starting where the satellite is now. */
export function orbitPath(s: Sat, when: Date, n = 180): Float32Array {
  const out = new Float32Array((n + 1) * 3), step = (periodMinutes(s.mm) * 60e3) / n;
  let last: [number, number, number] = [NaN, NaN, NaN];
  for (let k = 0; k <= n; k++) {
    const st = stateOf(s, new Date(when.getTime() + k * step));
    if (st) last = st.eci;
    out.set(last, 3 * k);
  }
  return out;
}

/** Best matches for a typed name or catalogue number: exact, then starts-with, then contains. */
export function findSats(sats: Sat[], q: string, max = 12): Sat[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const scored: [number, Sat][] = [];
  for (const s of sats) {
    const n = s.name.toLowerCase();
    const k = String(s.norad) === t || n === t ? 0 : n.startsWith(t) ? 1 : n.split(/[^a-z0-9]+/).some((w) => w.startsWith(t)) ? 2 : n.includes(t) ? 3 : -1;
    if (k >= 0) scored.push([k, s]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].norad - b[1].norad).slice(0, max).map((x) => x[1]);
}
