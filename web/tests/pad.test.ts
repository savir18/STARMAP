import { describe, expect, it } from "vitest";
import { radecToVec } from "../src/astro/vec";
import { Camera, type ViewMode } from "../src/render/camera";

const cam = (mode: ViewMode, w = 390, h = 844) => { const c = new Camera(w, h, { latDeg: 12.9, lonDeg: 79.1, date: new Date("2026-12-25T18:00:00Z") }); c.setMode(mode); return c; };
describe("a view that keeps clear of the panels", () => {
  it("puts what you look at in the middle of the part left free", () => {
    for (const mode of ["planetarium", "horizon"] as const) {
      const c = cam(mode); c.pad = { l: 0, r: 0, t: 90, b: 520 };
      if (mode === "planetarium") c.lookAtRaDec(88.8, 7.4); else c.lookAtAltAz(40, 120);
      const p = c.project(c.centreVec())!;
      expect(p.x).toBeCloseTo(195, 3); expect(p.y).toBeCloseTo((90 + 324) / 2, 3);
    }
  });
  it("still finds the star under a finger", () => {
    for (const mode of ["map", "planetarium", "horizon"] as const) {
      const c = cam(mode, 1280, 800); c.pad = { l: 100, r: 380, t: 60, b: 0 };
      const at = { x: 430, y: 380 }, v = c.unproject(at.x, at.y)!, p = c.project(v)!;
      expect(p.x).toBeCloseTo(at.x, 3); expect(p.y).toBeCloseTo(at.y, 3);
    }
  });
  it("fits the whole-sky map between the menu and the edge", () => {
    const c = cam("map", 1280, 800); c.pad = { l: 100, r: 0, t: 0, b: 0 };
    const left = c.projectView(radecToVec(179.99, 0))!, right = c.projectView(radecToVec(-179.99, 0))!;
    expect(Math.min(left.x, right.x)).toBeGreaterThan(100); expect(Math.max(left.x, right.x)).toBeLessThan(1280);
  });
});
