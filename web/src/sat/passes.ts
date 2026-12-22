// When can you see a satellite from where you are? It must be above the horizon and lit by the Sun
// while your own sky is dark, which is why passes happen after dusk and before dawn.
import { ecfToLookAngles, eciToEcf, gstime, propagate } from "satellite.js";
import { Body, GeoVector } from "astronomy-engine";
import { EARTH_R, orbitClass, recOf, type Sat } from "./catalog";

const RAD = Math.PI / 180;
export interface Pass { start: Date; peak: Date; end: Date; maxAlt: number; from: string; to: string }

/** Unit vector to the Sun in the Earth-centred, star-fixed frame. */
export function sunDirection(when: Date): [number, number, number] {
  const v = GeoVector(Body.Sun, when, false), d = Math.hypot(v.x, v.y, v.z);
  return [v.x / d, v.y / d, v.z / d];
}

/** Is a point (km from Earth's centre) in Earth's shadow? */
export function inEarthShadow(p: readonly number[], sun: readonly number[]): boolean {
  const along = p[0] * sun[0] + p[1] * sun[1] + p[2] * sun[2];
  return along < 0 && Math.hypot(p[0] - along * sun[0], p[1] - along * sun[1], p[2] - along * sun[2]) < EARTH_R;
}

export const compass = (az: number): string => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round((((az % 360) + 360) % 360) / 45) % 8];

/** The next visible passes over a place (degrees), at most `max`, within `days`. Low orbits only: higher ones do not pass by. */
export function nextPasses(s: Sat, lat: number, lon: number, from: Date, days = 5, max = 3, minAlt = 10): Pass[] {
  const rec = recOf(s);
  if (!rec || orbitClass(s.mm, s.ecc) !== "LEO") return [];
  const obs = { latitude: lat * RAD, longitude: lon * RAD, height: 0.05 };
  const up = [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
  let sun = sunDirection(from), sunAt = from.getTime();
  const look = (t: number) => {
    const d = new Date(t), pv = propagate(rec, d);
    if (!pv?.position || !Number.isFinite(pv.position.x)) return null;
    const g = gstime(d), a = ecfToLookAngles(obs, eciToEcf(pv.position, g));
    if (Math.abs(t - sunAt) > 1800e3) { sun = sunDirection(d); sunAt = t; }
    // the Sun's height here: its direction turned into the Earth-fixed frame
    const c = Math.cos(g), n = Math.sin(g);
    const sunAlt = Math.asin((sun[0] * c + sun[1] * n) * up[0] + (sun[1] * c - sun[0] * n) * up[1] + sun[2] * up[2]) / RAD;
    const alt = a.elevation / RAD;
    return { alt, az: a.azimuth / RAD, seen: alt >= minAlt && sunAlt < -6 && !inEarthShadow([pv.position.x, pv.position.y, pv.position.z], sun) };
  };
  const out: Pass[] = [], end = from.getTime() + days * 86400e3;
  const FINE = 10e3;
  let t = from.getTime();
  while (t < end && out.length < max) {
    const a = look(t);
    if (!a) return out;
    if (!a.seen) { t += a.alt < -25 ? 300e3 : a.alt < 0 ? 60e3 : 20e3; continue; }
    let t0 = t; // back up to the first moment it shows
    while (t0 - FINE >= from.getTime() && look(t0 - FINE)?.seen) t0 -= FINE;
    const first = look(t0)!;
    let best = first, peak = t0, last = first, t1 = t0;
    for (let u = t0 + FINE; u < t0 + 40 * 60e3; u += FINE) {
      const q = look(u);
      if (!q?.seen) break;
      if (q.alt > best.alt) { best = q; peak = u; }
      last = q; t1 = u;
    }
    if (t1 - t0 >= 60e3) out.push({ start: new Date(t0), peak: new Date(peak), end: new Date(t1), maxAlt: best.alt, from: compass(first.az), to: compass(last.az) });
    t = t1 + 20 * 60e3;
  }
  return out;
}
