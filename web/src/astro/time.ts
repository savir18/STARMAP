import { DEG, type Vec3 } from "./vec";
import type { Mat3 } from "./galactic";
import { mat3Mul, mat3MulVec } from "./galactic";
import { MakeTime, Rotation_EQJ_EQD } from "astronomy-engine";

export function julianDate(d: Date): number {
  return d.getTime() / 86400000 + 2440587.5;
}

/** Greenwich mean sidereal time in degrees (Meeus 12.4). */
export function gmstDeg(d: Date): number {
  const jd = julianDate(d);
  const t = (jd - 2451545) / 36525;
  const g = 280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * t * t - (t * t * t) / 38710000;
  return ((g % 360) + 360) % 360;
}

export function lstDeg(d: Date, lonDeg: number): number {
  return (((gmstDeg(d) + lonDeg) % 360) + 360) % 360;
}

/** Equatorial -> horizon frame (x = north, y = east, z = zenith). */
export function eqToHorizonMatrix(latDeg: number, lstDegrees: number): Mat3 {
  const t = lstDegrees * DEG, p = latDeg * DEG;
  const ct = Math.cos(t), st = Math.sin(t), cp = Math.cos(p), sp = Math.sin(p);
  // [[-sp,0,cp],[0,1,0],[cp,0,sp]] * [[ct,st,0],[-st,ct,0],[0,0,1]]
  return [
    -sp * ct, -sp * st, cp,
    -st, ct, 0,
    cp * ct, cp * st, sp,
  ];
}

/** J2000 (ICRS) -> true equator and equinox of date (precession and nutation, astronomy-engine). */
export function precessionMatrix(d: Date): Mat3 {
  const r = Rotation_EQJ_EQD(MakeTime(d)).rot; // out_j = sum_i r[i][j] * in_i
  return [r[0][0], r[1][0], r[2][0], r[0][1], r[1][1], r[2][1], r[0][2], r[1][2], r[2][2]];
}

/** ICRS sky vector -> horizon frame (x = north, y = east, z = zenith), including precession. */
export function skyToHorizonMatrix(latDeg: number, lonDeg: number, d: Date): Mat3 {
  return mat3Mul(eqToHorizonMatrix(latDeg, lstDeg(d, lonDeg)), precessionMatrix(d));
}

/** Altitude and azimuth of a J2000/ICRS direction; pass ofDate for coordinates already of date. */
export function altAz(v: Vec3, latDeg: number, lonDeg: number, d: Date, ofDate = false): { alt: number; az: number } {
  const m = ofDate ? eqToHorizonMatrix(latDeg, lstDeg(d, lonDeg)) : skyToHorizonMatrix(latDeg, lonDeg, d);
  const h = mat3MulVec(m, v);
  const alt = Math.asin(Math.max(-1, Math.min(1, h[2]))) / DEG;
  let az = Math.atan2(h[1], h[0]) / DEG;
  if (az < 0) az += 360;
  return { alt, az };
}
