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

import { invert4, mul4 } from "../src/render/model3d";
describe("4x4 matrix inverse", () => {
  it("undoes a camera matrix", () => {
    const m = new Float32Array([1.2, 0.1, 0, 0, 0, 1.5, 0.2, 0, 0.3, 0, -1.01, -1, 0.5, -0.2, -0.4, 2]);
    const id = mul4(m, invert4(m)!);
    for (let i = 0; i < 16; i++) expect(id[i]).toBeCloseTo(i % 5 === 0 ? 1 : 0, 5);
  });
  it("returns null for a flat matrix", () => {
    expect(invert4(new Float32Array(16))).toBeNull();
  });
});

import { photoGrid } from "../src/render/model3d";
describe("photo relief mesh", () => {
  it("covers the picture with a grid of triangles, keeping its shape", () => {
    const g = photoGrid(4, 1.5);
    expect(g.pos.length).toBe(5 * 5 * 2);
    expect(g.index.length).toBe(4 * 4 * 6);
    expect(Math.max(...Array.from(g.pos).filter((_, i) => i % 2 === 0))).toBeCloseTo(0.5 * 1.5);
    expect(Math.max(...Array.from(g.pos).filter((_, i) => i % 2 === 1))).toBeCloseTo(0.5);
  });
});

import { targetBrackets } from "../src/render/overlay";
describe("target brackets", () => {
  it("draws four L-shaped corners, each two segments, around the point", () => {
    const moves: number[][] = [], lines: number[][] = [];
    const ctx = { beginPath() {}, stroke() {}, moveTo: (x: number, y: number) => moves.push([x, y]), lineTo: (x: number, y: number) => lines.push([x, y]) };
    targetBrackets(ctx as unknown as CanvasRenderingContext2D, 100, 50, 10);
    expect(moves.length).toBe(4);
    expect(lines.length).toBe(8);
    expect(lines.filter((_, i) => i % 2 === 0)).toEqual([[90, 40], [110, 40], [110, 60], [90, 60]]);
  });
});

import { nextRes } from "../src/render/model3d";
describe("adaptive 3D resolution", () => {
  it("drops the pixel scale when frames are slow and raises it again when there is room, in 0.1 steps between 0.5 and 1", () => {
    expect(nextRes(1, 40)).toBe(0.9);
    expect(nextRes(0.5, 40)).toBe(0.5);
    expect(nextRes(0.6, 10)).toBe(0.7);
    expect(nextRes(1, 10)).toBe(1);
    expect(nextRes(0.8, 18)).toBe(0.8); // comfortable: leave it alone
  });
});
