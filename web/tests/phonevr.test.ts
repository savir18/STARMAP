import { describe, expect, it } from "vitest";
import { lookAt } from "../src/astro/galactic";
import { radecToVec } from "../src/astro/vec";
import { Camera } from "../src/render/camera";
import { blend, eyeLayout, phoneView, viewFromLook, yawed } from "../src/ui/phonevr";

const close = (a: number[], b: number[]) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 5));

describe("phone VR", () => {
  it("looks down when the phone lies flat, screen up", () => {
    close(phoneView(0, 0, 0, 0).look, [0, 0, -1]);
  });

  it("looks north with the zenith up when held upright in portrait", () => {
    const v = phoneView(0, 90, 0, 0);
    close(v.look, [1, 0, 0]);
    close(v.up, [0, 0, 1]);
  });

  it("looks north with the zenith up when held upright in landscape (top of the phone to the left)", () => {
    const v = phoneView(90, 0, -90, 90);
    close(v.look, [1, 0, 0]);
    close(v.up, [0, 0, 1]);
  });

  it("keeps look and up at right angles for any pose", () => {
    for (const [a, b, g, s] of [[10, 70, -20, 90], [200, 30, 45, 270], [300, -10, 80, 0]]) {
      const v = phoneView(a, b, g, s);
      expect(v.look[0] * v.up[0] + v.look[1] * v.up[1] + v.look[2] * v.up[2]).toBeCloseTo(0, 9);
    }
  });

  it("turns the camera so the head's up is screen up, and the look direction is the screen centre", () => {
    const cam = new Camera(400, 400, { latDeg: 12.9, lonDeg: 79.1, date: new Date("2026-12-21T18:00:00Z") });
    cam.setMode("horizon");
    cam.perspective = true;
    cam.fovDeg = 85;
    for (const [a, b, g] of [[90, 0, -90], [130, 20, -60], [40, -15, -100]]) {
      const v = phoneView(a, b, g, 90);
      const r = viewFromLook(v.look, v.up, (c) => lookAt(c));
      cam.centre = { lon: r.lon, lat: r.lat };
      cam.roll = r.roll;
      const toSky = (h: number[]) => { const m = cam.base(); return [m[0] * h[0] + m[3] * h[1] + m[6] * h[2], m[1] * h[0] + m[4] * h[1] + m[7] * h[2], m[2] * h[0] + m[5] * h[1] + m[8] * h[2]]; };
      const centre = cam.project(toSky(v.look) as [number, number, number])!;
      expect(centre.x).toBeCloseTo(200, 3);
      expect(centre.y).toBeCloseTo(200, 3);
      const nudged = v.look.map((x, i) => x + 0.1 * v.up[i]);
      const above = cam.project(toSky(nudged) as [number, number, number])!;
      expect(above.x).toBeCloseTo(200, 3);
      expect(above.y).toBeLessThan(190);
    }
  });

  it("projects with a lens-like perspective: a star 30 degrees off centre lands at tan(30) of the half-field", () => {
    const cam = new Camera(400, 400, { latDeg: 0, lonDeg: 0, date: new Date() });
    cam.setMode("planetarium");
    cam.perspective = true;
    cam.fovDeg = 90;
    cam.lookAtRaDec(0, 0);
    const p = cam.project(radecToVec(0, 30))!;
    expect(200 - p.y).toBeCloseTo(200 * Math.tan(Math.PI / 6), 1);
    expect(cam.project(radecToVec(180, 0))).toBeNull(); // behind the viewer
    const back = cam.unproject(p.x, p.y)!;
    close(back, radecToVec(0, 30));
  });

  it("smooths and turns directions", () => {
    const b = blend([1, 0, 0], [0, 1, 0], 0.5);
    expect(Math.hypot(...b)).toBeCloseTo(1, 9);
    close(yawed([1, 0, 0], 90), [0, 1, 0]);
  });

  it("puts the two eye pictures one eye-distance apart", () => {
    const e = eyeLayout(844, 390, 63);
    expect(e.right - e.left).toBeCloseTo((63 * 390) / 68, 3);
    expect(e.left + e.right).toBeCloseTo(844, 6);
  });
});
