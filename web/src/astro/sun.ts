import { julianDate } from "./time";
import { DEG } from "./vec";

/** Low-precision Sun position (Astronomical Almanac), good to about 0.01 degrees. */
export function sunRaDec(d: Date): { ra: number; dec: number } {
  const n = julianDate(d) - 2451545;
  const L = 280.46 + 0.9856474 * n;
  const g = (357.528 + 0.9856003 * n) * DEG;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const eps = (23.439 - 0.0000004 * n) * DEG;
  let ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) / DEG;
  if (ra < 0) ra += 360;
  return { ra, dec: Math.asin(Math.sin(eps) * Math.sin(lam)) / DEG };
}
