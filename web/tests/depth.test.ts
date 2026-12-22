import { describe, expect, it } from "vitest";
import { buildDepth, depthCaption, earthView, sideView } from "../src/render/depth";
import { SpaceCamera } from "../src/render/space";

// a made-up "Orion": two shoulders and two feet at very different distances
const star = (name: string, ra: number, dec: number, pc: number, sure = true) => ({ name, ra, dec, pc, sure, mag: 1, rgb: 0xffffff });
const S = [star("Betelgeuse", 88.79, 7.41, 168), star("Bellatrix", 81.28, 6.35, 77), star("Rigel", 78.63, -8.2, 264), star("Saiph", 86.94, -9.67, 198)];
const d = buildDepth("Orion", S, [[0, 1], [1, 2], [2, 3], [3, 0]])!;

describe("constellations in depth", () => {
  it("puts each star at its real distance from the Sun", () => {
    expect(Math.hypot(...d.stars[0].xyz)).toBeCloseTo(168, 3);
    expect(Math.hypot(...d.stars[1].xyz)).toBeCloseTo(77, 3);
    expect(d.stars[1].ly).toBeCloseTo(251.1, 0);
  });
  it("looks from the Sun at first, with the whole figure in view", () => {
    for (const [w, h] of [[1280, 800], [390, 844]]) {
      const cam = new SpaceCamera(w, h);
      Object.assign(cam, earthView(d, w, h));
      expect(Math.hypot(...cam.eye())).toBeLessThan(0.01 * cam.dist);
      for (const s of d.stars) {
        const p = cam.project(s.xyz)!;
        expect(p).not.toBeNull();
        expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(w); expect(p.y).toBeGreaterThan(0); expect(p.y).toBeLessThan(h);
      }
      // the sky the right way round: Betelgeuse (higher RA) is left of Bellatrix when north is up... in any roll, the shape is not mirrored
      const [a, b, c] = d.stars.map((s) => cam.project(s.xyz)!);
      const turn = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      expect(turn).toBeGreaterThan(0);
    }
  });
  it("shows Sun and stars together from the side", () => {
    const cam = new SpaceCamera(1280, 800);
    Object.assign(cam, sideView(d, 1280, 800));
    for (const p of [[0, 0, 0] as [number, number, number], ...d.stars.map((s) => s.xyz)]) {
      const q = cam.project(p)!;
      expect(q.x).toBeGreaterThan(0); expect(q.x).toBeLessThan(1280); expect(q.y).toBeGreaterThan(0); expect(q.y).toBeLessThan(800);
    }
  });
  it("says which star is nearest and which is farthest", () => {
    expect(depthCaption(d)).toBe("Bellatrix is 251 light-years away and Rigel 861. They only look like neighbours from Earth.");
  });
  it("needs at least two stars with known distances", () => {
    expect(buildDepth("X", [star("A", 0, 0, 10), star("B", 1, 1, NaN)], [[0, 1]])).toBeNull();
  });
  it("leaves out a star with no distance and the lines to it", () => {
    const e = buildDepth("Y", [star("A", 0, 0, 10), star("B", 1, 1, NaN), star("C", 2, 0, 20)], [[0, 1], [1, 2], [0, 2]])!;
    expect(e.stars).toHaveLength(2); expect(e.edges).toEqual([[0, 1]]); expect(e.missing).toBe(1);
  });
});
