import { describe, expect, it } from "vitest";
import { angSepDeg, radecToVec, vecToRadec } from "../src/astro/vec";
import { mollweide, mollweideInverse, stereographic, stereographicInverse } from "../src/astro/projections";
import { EQ_TO_GAL, mat3MulVec, mat3Transpose } from "../src/astro/galactic";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const r = rng(42);
const samples: [number, number][] = [[0, 90], [0, -90], [0, 0], [359.9999, 0], [180, 89.9999], [90, -89.9999]];
for (let i = 0; i < 2000; i++) samples.push([r() * 360, Math.asin(2 * r() - 1) * 180 / Math.PI]);

describe("vectors", () => {
  it("round-trips ra/dec", () => {
    for (const [ra, dec] of samples) {
      const back = vecToRadec(radecToVec(ra, dec));
      expect(Math.abs(back.dec - dec)).toBeLessThan(1e-6);
      if (Math.abs(dec) < 89.99) {
        const dra = Math.abs(((back.ra - ra + 540) % 360) - 180);
        expect(dra).toBeLessThan(1e-6);
      }
      expect(back.ra).toBeGreaterThanOrEqual(0);
      expect(back.ra).toBeLessThan(360);
    }
  });
  it("measures separation across RA 0", () => {
    expect(angSepDeg(radecToVec(359.9, 0), radecToVec(0.1, 0))).toBeCloseTo(0.2, 9);
  });
  it("is precise for tiny angles", () => {
    expect(angSepDeg(radecToVec(10, 10), radecToVec(10, 10 + 1e-7))).toBeCloseTo(1e-7, 12);
  });
});

describe("mollweide", () => {
  it("round-trips including poles", () => {
    for (const [ra, dec] of samples) {
      const lon = ra > 180 ? ra - 360 : ra;
      const p = mollweide(lon, dec);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(2 * Math.SQRT2 + 1e-9);
      const back = mollweideInverse(p.x, p.y)!;
      expect(Math.abs(back.lat - dec)).toBeLessThan(1e-6);
      if (Math.abs(dec) < 89.99) expect(Math.abs(back.lon - lon)).toBeLessThan(1e-6);
    }
  });
  it("returns null outside the ellipse", () => {
    expect(mollweideInverse(2.9, 0)).toBeNull();
  });
});

describe("stereographic", () => {
  it("round-trips the visible hemisphere and beyond", () => {
    for (const [ra, dec] of samples) {
      const v = radecToVec(ra, dec);
      if (v[2] < -0.9) continue;
      const p = stereographic(v)!;
      expect(angSepDeg(stereographicInverse(p.x, p.y), v)).toBeLessThan(1e-6);
    }
  });
  it("puts +z at the origin and refuses the antipode", () => {
    expect(stereographic([0, 0, 1])).toEqual({ x: 0, y: 0 });
    expect(stereographic([0, 0, -1])).toBeNull();
  });
});

describe("galactic", () => {
  it("puts the galactic centre at l=0 b=0", () => {
    const g = vecToRadec(mat3MulVec(EQ_TO_GAL, radecToVec(266.405, -28.936)));
    expect(Math.min(g.ra, 360 - g.ra)).toBeLessThan(0.05);
    expect(Math.abs(g.dec)).toBeLessThan(0.05);
  });
  it("transpose inverts the rotation", () => {
    const v = radecToVec(123, 45);
    const back = mat3MulVec(mat3Transpose(EQ_TO_GAL), mat3MulVec(EQ_TO_GAL, v));
    expect(angSepDeg(back, v)).toBeLessThan(1e-6);
  });
});
