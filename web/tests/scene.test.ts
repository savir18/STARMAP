import { describe, expect, it } from "vitest";
import { teffToRgb, orbitPos, sphereAt, type Sphere } from "../src/render/scene";

describe("star colour from temperature", () => {
  it("runs from red through white to blue", () => {
    const red = teffToRgb(3000), sun = teffToRgb(5800), blue = teffToRgb(25000);
    expect(red[0]).toBeGreaterThan(red[2] * 1.8);
    expect(Math.min(...sun)).toBeGreaterThan(0.75);
    expect(blue[2]).toBeGreaterThan(blue[0]);
    for (const c of [...red, ...sun, ...blue]) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(1); }
  });
});

describe("orbits", () => {
  it("goes all the way round in one period", () => {
    const o = { a: 10, period: 4, phase: 0 };
    const p0 = orbitPos(o, 0), half = orbitPos(o, 2), full = orbitPos(o, 4);
    expect(Math.hypot(...p0)).toBeCloseTo(10);
    expect(half[0]).toBeCloseTo(-p0[0]);
    expect(full[0]).toBeCloseTo(p0[0]);
  });
  it("tilts the orbit plane by the inclination", () => {
    const p = orbitPos({ a: 1, period: 4, phase: 0, incl: 90 }, 1);
    expect(Math.abs(p[1])).toBeCloseTo(1);
  });
  it("moves a body along its orbit around a centre", () => {
    const s: Sphere = { pos: [5, 0, 0], r: 1, teff: 5000, orbit: { a: 2, period: 10, phase: 0 } };
    expect(sphereAt(s, 0)).toEqual([7, 0, 0]);
  });
});

describe("elliptical orbits", () => {
  it("swings close at periastron and slow far out", () => {
    const o = { a: 10, period: 10, phase: 0, ecc: 0.8 };
    const near = Math.hypot(...orbitPos(o, 0)), far = Math.hypot(...orbitPos(o, 5));
    expect(near).toBeCloseTo(2, 1);
    expect(far).toBeCloseTo(18, 1);
  });
});
