import { DEG, vecToRadec, type Vec3 } from "./vec";

const MAS_TO_RAD = DEG / 3.6e6;
const KMS_TO_PCYR = 1.0227121650537077e-6;

/**
 * Move a star `years` along its motion. pmra includes cos(dec), in mas/yr.
 * With a good parallax (> 0) and radial velocity it uses straight-line 3D motion;
 * otherwise it moves along the sky in a straight line, which stays finite for any span.
 */
export function propagate(raDeg: number, decDeg: number, pmra: number, pmdec: number,
                          plxMas: number, rvKms: number, years: number): { ra: number; dec: number } {
  const pa = Number.isFinite(pmra) ? pmra : 0;
  const pd = Number.isFinite(pmdec) ? pmdec : 0;
  if (years === 0 || (pa === 0 && pd === 0 && !(plxMas > 0 && Number.isFinite(rvKms)))) {
    return { ra: raDeg, dec: decDeg };
  }
  const a = raDeg * DEG, d = decDeg * DEG;
  const sa = Math.sin(a), ca = Math.cos(a), sd = Math.sin(d), cd = Math.cos(d);
  const p: Vec3 = [cd * ca, cd * sa, sd];
  const eRa: Vec3 = [-sa, ca, 0];
  const eDec: Vec3 = [-sd * ca, -sd * sa, cd];
  const mu: Vec3 = [0, 1, 2].map((k) => (pa * eRa[k] + pd * eDec[k]) * MAS_TO_RAD) as Vec3; // rad/yr

  let out: Vec3;
  if (plxMas > 0 && Number.isFinite(rvKms)) {
    const dist = 1000 / plxMas; // pc
    const vr = rvKms * KMS_TO_PCYR; // pc/yr
    out = [0, 1, 2].map((k) => dist * p[k] + years * (dist * mu[k] + vr * p[k])) as Vec3;
  } else {
    out = [0, 1, 2].map((k) => p[k] + years * mu[k]) as Vec3;
  }
  const n = Math.hypot(out[0], out[1], out[2]);
  if (!(n > 0)) return { ra: raDeg, dec: decDeg };
  return vecToRadec([out[0] / n, out[1] / n, out[2] / n]);
}
