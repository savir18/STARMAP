import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { lensSource } from "../src/ui/phonevr";
import { nearestTo, skyMatrix } from "../src/ui/webxr";
import { skyToHorizonMatrix } from "../src/astro/time";
import { radecToVec } from "../src/astro/vec";

describe("lens correction", () => {
  it("leaves the centre alone and squeezes the edges, more with a stronger lens", () => {
    for (const lens of [0, 1, 2, 3]) expect(lensSource(0, lens)).toBe(0);
    expect(lensSource(0.6, 0)).toBe(0.6);
    expect(lensSource(0.05, 2)).toBeCloseTo(0.05, 3);
    expect(lensSource(0.6, 1)).toBeGreaterThan(0.6);
    expect(lensSource(0.6, 2)).toBeGreaterThan(lensSource(0.6, 1));
    expect(lensSource(0.6, 3)).toBeGreaterThan(lensSource(0.6, 2));
  });
  it("never folds the picture over itself", () => { for (let r = 0; r < 1.4; r += 0.02) expect(lensSource(r + 0.02, 3)).toBeGreaterThan(lensSource(r, 3)); });
});

describe("the sky in a headset", () => {
  const place = (ra: number, dec: number, lat: number, d: Date) => new THREE.Vector3(...radecToVec(ra, dec)).applyMatrix4(skyMatrix(skyToHorizonMatrix(lat, 77.2, d)));
  const d = new Date("2026-12-22T15:00:00Z");
  it("puts the Pole Star north (ahead, -z) at the height of your latitude", () => {
    const v = place(37.95, 89.26, 28.6, d);
    expect(v.z).toBeLessThan(-0.8);
    expect((Math.asin(v.y) * 180) / Math.PI).toBeCloseTo(28.6, -0.5);
  });
  it("lets stars rise on the right when facing north (east = +x) and is a true rotation", () => {
    const m = skyMatrix(skyToHorizonMatrix(28.6, 77.2, d));
    expect(m.determinant()).toBeCloseTo(1, 5);
    // a star on the equator now rising is due east
    let best = { ra: 0, y: 9 };
    for (let ra = 0; ra < 360; ra += 1) { const a = place(ra, 0, 28.6, d), later = place(ra, 0, 28.6, new Date(d.getTime() + 600e3)); if (later.y > a.y && Math.abs(a.y) < Math.abs(best.y)) best = { ra, y: a.y }; }
    expect(place(best.ra, 0, 28.6, d).x).toBeGreaterThan(0.95);
  });
  it("picks what is pointed at, preferring bright stars, or nothing", () => {
    const a = new THREE.Vector3(0, 0, -1), deg = (x: number) => new THREE.Vector3(Math.sin((x * Math.PI) / 180), 0, -Math.cos((x * Math.PI) / 180));
    expect(nearestTo(a, [{ v: deg(1), mag: 4 }, { v: deg(1.2), mag: 0 }])).toBe(1);
    expect(nearestTo(a, [{ v: deg(9), mag: 0 }])).toBe(-1);
  });
});
