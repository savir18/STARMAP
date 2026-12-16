import { describe, expect, it } from "vitest";
import { Camera, type ViewMode } from "../src/render/camera";
import { angSepDeg, radecToVec } from "../src/astro/vec";
import { altAz } from "../src/astro/time";
import { mat3MulVec, mat3Transpose, EQ_TO_GAL } from "../src/astro/galactic";

const observer = { latDeg: 12.97, lonDeg: 79.16, date: new Date(Date.UTC(2026, 11, 16, 15, 0)) };

function cam(mode: ViewMode, frame: "equatorial" | "galactic" = "equatorial") {
  const c = new Camera(800, 600, observer);
  c.setMode(mode);
  c.frame = frame;
  return c;
}

describe("camera", () => {
  for (const mode of ["map", "planetarium", "horizon"] as ViewMode[]) {
    it(`${mode}: unproject(project(v)) returns v near centre and corners`, () => {
      const c = cam(mode);
      c.zoom(2);
      for (const [px, py] of [[400, 300], [380, 290], [60, 40], [740, 560], [60, 560]]) {
        const v = c.unproject(px, py);
        if (!v) continue;
        const p = c.project(v)!;
        expect(Math.hypot(p.x - px, p.y - py)).toBeLessThan(1e-6);
        expect(angSepDeg(c.unproject(p.x, p.y)!, v)).toBeLessThan(1e-6);
      }
    });
  }

  it("planetarium: centre star at the screen centre, east to the left", () => {
    const c = cam("planetarium");
    c.lookAtRaDec(83.8, -5.4);
    const p = c.project(radecToVec(83.8, -5.4))!;
    expect(p.x).toBeCloseTo(400, 6);
    expect(p.y).toBeCloseTo(300, 6);
    expect(c.project(radecToVec(90, -5.4))!.x).toBeLessThan(400);
    expect(c.project(radecToVec(83.8, 5))!.y).toBeLessThan(300); // north is up
  });

  it("map: higher RA is left of the centre, north up", () => {
    const c = cam("map");
    c.lookAtRaDec(180, 0);
    expect(c.project(radecToVec(190, 0))!.x).toBeLessThan(400);
    expect(c.project(radecToVec(180, 30))!.y).toBeLessThan(300);
  });

  it("galactic map: galactic centre at the middle", () => {
    const c = cam("map", "galactic");
    c.lookAtRaDec(266.405, -28.936);
    const p = c.project(radecToVec(266.405, -28.936))!;
    expect(Math.abs(p.x - 400)).toBeLessThan(1);
    expect(Math.abs(p.y - 300)).toBeLessThan(1);
    expect(mat3MulVec(mat3Transpose(EQ_TO_GAL), [1, 0, 0])[0]).toBeLessThan(0);
  });

  it("horizon: facing south, east is to the left and up is the zenith", () => {
    const c = cam("horizon");
    c.lookAtAltAz(20, 180);
    const south = c.unproject(400, 300)!;
    expect(altAz(south, observer.latDeg, observer.lonDeg, observer.date).az).toBeCloseTo(180, 4);
    const left = c.unproject(300, 300)!;
    const { az } = altAz(left, observer.latDeg, observer.lonDeg, observer.date);
    expect(az).toBeLessThan(180); // towards east (90)
    const up = c.unproject(400, 200)!;
    expect(altAz(up, observer.latDeg, observer.lonDeg, observer.date).alt).toBeGreaterThan(20);
  });

  it("panning never pushes the centre past a pole", () => {
    const c = cam("planetarium");
    c.pan(0, 1e6);
    expect(c.centre.lat).toBeLessThanOrEqual(90);
    c.pan(0, -1e7);
    expect(c.centre.lat).toBeGreaterThanOrEqual(-90);
  });

  it("zoom is clamped", () => {
    const c = cam("planetarium");
    c.zoom(1e6);
    expect(c.fovDeg).toBeGreaterThanOrEqual(0.5);
    c.zoom(1e-6);
    expect(c.fovDeg).toBeLessThanOrEqual(200);
  });

  it("projects the hidden hemisphere to null in planetarium", () => {
    const c = cam("planetarium");
    c.lookAtRaDec(0, 0);
    expect(c.project(radecToVec(180, 0))).toBeNull();
  });
});

describe("effective field", () => {
  it("treats a small screen as a wider field so it is not crowded", () => {
    const big = new Camera(1600, 1000, observer), small = new Camera(390, 700, observer);
    expect(small.effectiveFieldDeg()).toBeGreaterThan(big.effectiveFieldDeg());
    expect(big.effectiveFieldDeg()).toBe(big.fieldDeg());
  });
});
