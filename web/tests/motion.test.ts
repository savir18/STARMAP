import { describe, expect, it } from "vitest";
import { propagate } from "../src/astro/motion";
import { angSepDeg, radecToVec } from "../src/astro/vec";

const barnard = { ra: 269.452, dec: 4.693, pmra: -802.8, pmdec: 10362.5, plx: 546.9, rv: -110.5 };

describe("propagate", () => {
  it("returns the input for zero years", () => {
    const p = propagate(10, 20, 100, 100, 50, 10, 0);
    expect(p.ra).toBeCloseTo(10, 12);
    expect(p.dec).toBeCloseTo(20, 12);
  });
  it("moves Barnard's star about 10.39 arcsec in a year", () => {
    const p = propagate(barnard.ra, barnard.dec, barnard.pmra, barnard.pmdec, NaN, NaN, 1);
    const sep = angSepDeg(radecToVec(barnard.ra, barnard.dec), radecToVec(p.ra, p.dec)) * 3600;
    expect(Math.abs(sep - 10.393)).toBeLessThan(0.01);
    expect(p.dec).toBeGreaterThan(barnard.dec);
  });
  it("uses 3D motion when distance and RV are known", () => {
    const lin = propagate(barnard.ra, barnard.dec, barnard.pmra, barnard.pmdec, NaN, NaN, 10000);
    const full = propagate(barnard.ra, barnard.dec, barnard.pmra, barnard.pmdec, barnard.plx, barnard.rv, 10000);
    // Barnard's star approaches us, so its apparent motion speeds up: it travels further on the sky.
    const start = radecToVec(barnard.ra, barnard.dec);
    expect(angSepDeg(start, radecToVec(full.ra, full.dec))).toBeGreaterThan(angSepDeg(start, radecToVec(lin.ra, lin.dec)));
  });
  it("stays finite over ±100,000 years, including at the poles and with NaN inputs", () => {
    const cases: number[][] = [[0, 89.999, 5000, 5000, 100, 50], [180, -89.99, -3000, 1000, NaN, NaN],
      [359.99, 0, 1e4, -1e4, 1, -300], [10, 10, NaN, NaN, NaN, NaN], [10, 10, 100, 100, -5, 20]];
    for (const [ra, dec, pa, pd, plx, rv] of cases) {
      for (const t of [-100000, 100000]) {
        const p = propagate(ra, dec, pa, pd, plx, rv, t);
        expect(Number.isFinite(p.ra) && Number.isFinite(p.dec)).toBe(true);
        expect(p.ra).toBeGreaterThanOrEqual(0);
        expect(p.ra).toBeLessThan(360);
      }
    }
  });
});
