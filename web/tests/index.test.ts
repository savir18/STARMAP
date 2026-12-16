import { describe, expect, it } from "vitest";
import { SkyIndex } from "../src/data/index";
import { angSepDeg, radecToVec } from "../src/astro/vec";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

describe("SkyIndex", () => {
  const r = rng(7);
  const n = 20000;
  const ra = new Float64Array(n), dec = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    ra[i] = r() * 360;
    dec[i] = Math.asin(2 * r() - 1) * 180 / Math.PI;
  }
  // crowd the poles and the RA seam
  for (let i = 0; i < 500; i++) { ra[i] = r() * 360; dec[i] = 89 + r(); }
  for (let i = 500; i < 1000; i++) { ra[i] = r() * 360; dec[i] = -89 - r(); }
  for (let i = 1000; i < 1500; i++) { ra[i] = (359 + 2 * r()) % 360; dec[i] = r() * 4 - 2; }
  const idx = new SkyIndex(ra, dec);
  const centres: [number, number, number][] = [[0, 90, 3], [123, -89.5, 2], [0, 0, 1.5], [359.8, 1, 0.7]];
  for (let i = 0; i < 296; i++) centres.push([r() * 360, Math.asin(2 * r() - 1) * 180 / Math.PI, 0.1 + r() * 5]);

  it("matches brute force everywhere, including poles and RA wrap", () => {
    let missed = 0, extra = 0;
    for (const [cra, cdec, rad] of centres) {
      const c = radecToVec(cra, cdec);
      const truth = new Set<number>();
      for (let i = 0; i < n; i++) if (angSepDeg(c, radecToVec(ra[i], dec[i])) <= rad) truth.add(i);
      const got = new Set(idx.query(cra, cdec, rad));
      for (const i of truth) if (!got.has(i)) missed++;
      for (const i of got) if (!truth.has(i)) extra++;
    }
    expect(missed).toBe(0);
    expect(extra).toBe(0);
  });

  it("finds the nearest accepted star", () => {
    const i = idx.nearest(ra[1234], dec[1234], 0.5);
    expect(i).toBe(1234);
    expect(idx.nearest(ra[1234], dec[1234], 0.5, (j) => j !== 1234)).not.toBe(1234);
  });

  it("returns -1 when nothing is near", () => {
    const lonely = new SkyIndex(new Float64Array([10]), new Float64Array([10]));
    expect(lonely.nearest(200, -40, 1)).toBe(-1);
  });
});
