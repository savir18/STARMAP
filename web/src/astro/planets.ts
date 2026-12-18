import { Body, Equator, Illumination, Observer as AeObserver } from "astronomy-engine";
import type { Observer } from "../render/camera";

export interface SolarBody {
  name: string;
  ra: number;      // degrees, J2000 (topocentric)
  dec: number;
  mag: number;
  phase: number;   // illuminated fraction 0..1
  distAu: number;
}

const BODIES: [string, Body][] = [
  ["Sun", Body.Sun], ["Moon", Body.Moon], ["Mercury", Body.Mercury], ["Venus", Body.Venus],
  ["Mars", Body.Mars], ["Jupiter", Body.Jupiter], ["Saturn", Body.Saturn], ["Uranus", Body.Uranus],
  ["Neptune", Body.Neptune],
];

/** Sun, Moon and planets as seen from the observer (astronomy-engine, MIT). */
export function solarSystem(o: Observer): SolarBody[] {
  const obs = new AeObserver(o.latDeg, o.lonDeg, 0);
  return BODIES.map(([name, body]) => {
    const eq = Equator(body, o.date, obs, false, true);
    const ill = Illumination(body, o.date);
    let ra = eq.ra * 15;
    if (ra >= 360) ra -= 360;
    return { name, ra, dec: eq.dec, mag: ill.mag, phase: ill.phase_fraction, distAu: eq.dist };
  });
}
