import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FAMOUS, dsoScene, findByDso, findByHip, starScene, spiralGalaxy, globularCluster } from "../src/data/objects";

const names: { hip: number }[] = JSON.parse(readFileSync(new URL("../preview-data/names.json", import.meta.url), "utf8"));
const messier: { objects: { id: string }[] } = JSON.parse(readFileSync(new URL("../preview-data/messier.json", import.meta.url), "utf8"));

describe("famous objects", () => {
  it("each builds a scene with something to draw and finite numbers", () => {
    for (const f of FAMOUS) {
      const s = f.scene();
      expect(s.spheres.length + s.clouds.length, f.id).toBeGreaterThan(0);
      expect(s.dist, f.id).toBeGreaterThan(0);
      for (const c of s.clouds) {
        expect(c.pos.length).toBe(c.size.length * 3);
        expect(c.pos.every(Number.isFinite), f.id).toBe(true);
      }
    }
  });
  it("link to stars and Messier objects the map has", () => {
    const hips = new Set(names.map((n) => n.hip));
    const ids = new Set(messier.objects.map((o) => o.id));
    for (const f of FAMOUS) {
      for (const h of f.hip ?? []) expect(hips.has(h), `${f.id} HIP ${h}`).toBe(true);
      if (f.dso) expect(ids.has(f.dso), `${f.id} ${f.dso}`).toBe(true);
    }
    expect(findByHip(27989)?.id).toBe("betelgeuse");
    expect(findByHip(71681)?.id).toBe("alphacen");
    expect(findByDso("M57")?.id).toBe("m57");
  });
  it("have unique ids", () => {
    expect(new Set(FAMOUS.map((f) => f.id)).size).toBe(FAMOUS.length);
  });
});

describe("star scenes", () => {
  it("put the Sun beside small stars and planet orbits around huge ones", () => {
    const small = starScene(9600, 2.6);
    expect(small.spheres.some((s) => s.label?.startsWith("Sun"))).toBe(true);
    const huge = starScene(3600, 764);
    // the buried inner orbits share one label, so they don't pile on top of each other
    expect(huge.rings.map((r) => r.label).filter(Boolean)).toEqual(["Mercury to Mars orbits (inside the star)", "Jupiter's orbit"]);
    expect(huge.rings.map((r) => r.label)).toContain("Jupiter's orbit");
    expect(huge.dist).toBeGreaterThan(764 * 2);
  });
  it("keeps white dwarfs visible", () => {
    expect(starScene(25000, 0.008).spheres[0].minPx).toBeGreaterThan(0);
  });
});

describe("generators", () => {
  it("are repeatable and sized as asked", () => {
    const a = spiralGalaxy(5, { arms: 2, n: 1000, tilt: 30 }), b = spiralGalaxy(5, { arms: 2, n: 1000, tilt: 30 });
    expect(Array.from(a[0].pos.slice(0, 30))).toEqual(Array.from(b[0].pos.slice(0, 30)));
    expect(globularCluster(1, 2000).size.length).toBeLessThanOrEqual(2000);
    expect(dsoScene("globular cluster", 3).clouds.length).toBeGreaterThan(0);
  });
});

import { sceneFor } from "../src/ui/gallery";
describe("object models are built once", () => {
  it("hands back the same model when an object is opened again", async () => {
    const f = FAMOUS.find((x) => x.id === "m31")!;
    const a = await sceneFor(f);
    const b = await sceneFor(f);
    expect(b).toBe(a);
  });
});

describe("nothing leaves the picture", () => {
  // the camera turns round the middle, 40° high and 16:9 wide: anything within this distance of the middle stays in view from every side
  const room = (dist: number) => dist * Math.sin((20 * Math.PI) / 180) * 1.5;
  it("a black hole's star, at the far end of a long orbit", async () => {
    const { blackHoleBinary } = await import("../src/data/objects");
    const { sphereAt } = await import("../src/render/scene");
    for (const [ecc, mBh] of [[0.74, 31.1], [0.45, 9.6], [0.52, 8.9]]) {
      const s = blackHoleBinary({ teff: 5200, rStar: 5, mStar: 0.81, mBh, ecc, a: 60 });
      for (let t = 0; t < 14; t += 0.25) expect(Math.hypot(...sphereAt(s.spheres[0], t))).toBeLessThan(room(s.dist));
    }
  });
  it("the Sun beside a much smaller star", () => {
    const s = starScene(3040, 0.154);
    for (const o of s.spheres) expect(Math.hypot(...o.pos) + o.r).toBeLessThan(room(s.dist));
  });
});
