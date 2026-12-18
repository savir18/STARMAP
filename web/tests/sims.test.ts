import { describe, expect, it } from "vitest";
import { GalaxyCollision } from "../src/sim/collision";

const sep = (c: GalaxyCollision) => Math.hypot(c.core[0] - c.core[3], c.core[1] - c.core[4], c.core[2] - c.core[5]);

describe("Milky Way and Andromeda collision", () => {
  it("starts with the two galaxies 780 kiloparsecs (2.5 million light-years) apart", () => {
    const c = new GalaxyCollision(600);
    c.frame(0);
    expect(sep(c)).toBeCloseTo(78, 0); // 1 unit = 10 kpc
  });
  it("keeps each disc together while the galaxies are still far apart", () => {
    const c = new GalaxyCollision(600);
    c.frame(0);
    const r0 = c.discRadius(0);
    c.frame(20); // a billion years in
    expect(c.discRadius(0)).toBeGreaterThan(r0 * 0.8);
    expect(c.discRadius(0)).toBeLessThan(r0 * 1.25);
  });
  it("brings them together: first close pass near 4 billion years, merged well before 10", () => {
    const c = new GalaxyCollision(400);
    let minSep = Infinity, minAt = 0;
    for (let f = 0; f <= 120; f++) { c.frame(f); const d = sep(c); if (d < minSep) { minSep = d; minAt = c.gyr(f); } }
    expect(minAt).toBeGreaterThan(3.4);
    expect(minAt).toBeLessThan(4.6);
    c.frame(c.frames - 1);
    expect(sep(c)).toBeLessThan(1.5);
  });
  it("gives the same picture when you scrub back to a moment", () => {
    const c = new GalaxyCollision(300);
    const a = c.frame(70).slice();
    c.frame(150);
    expect(Array.from(c.frame(70))).toEqual(Array.from(a));
  });
});

import { supernovaAt } from "../src/sim/supernova";
describe("Betelgeuse supernova timeline", () => {
  it("starts as today's red supergiant with no explosion", () => {
    const s = supernovaAt(0);
    expect(s.time).toBe("Today");
    expect(s.starTeff).toBeLessThan(4000);
    expect(s.flash).toBe(0);
    expect(s.shellRadius).toBe(0);
    expect(s.neutronStar).toBe(false);
  });
  it("flashes when the shock breaks out, then fades over the months after", () => {
    const peak = Math.max(...Array.from({ length: 101 }, (_, i) => supernovaAt(i / 100).flash));
    expect(peak).toBeGreaterThan(0.9);
    expect(supernovaAt(0.75).flash).toBeLessThan(0.2);
  });
  it("throws its outer layers outwards, ever wider, leaving a neutron star", () => {
    let last = -1;
    for (let i = 30; i <= 100; i += 5) { const r = supernovaAt(i / 100).shellRadius; expect(r).toBeGreaterThanOrEqual(last); last = r; }
    expect(supernovaAt(1).neutronStar).toBe(true);
    expect(supernovaAt(1).starRadius).toBe(0); // the supergiant itself is gone
  });
  it("reads out the time since the explosion in words", () => {
    const labels = Array.from({ length: 11 }, (_, i) => supernovaAt(i / 10).time);
    expect(labels[0]).toBe("Today");
    expect(labels[10]).toMatch(/years/);
    expect(new Set(labels).size).toBeGreaterThan(5);
  });
});

describe("supernova glow", () => {
  it("has a hot glowing surface that grows for a few months, cools, and is gone before the remnant stage", () => {
    expect(supernovaAt(0.2).photoRadius).toBe(0);
    expect(supernovaAt(0.4).photoRadius).toBeGreaterThan(supernovaAt(0.32).photoRadius);
    expect(supernovaAt(0.48).photoTeff).toBeLessThan(supernovaAt(0.3).photoTeff);
    expect(supernovaAt(0.6).photoRadius).toBe(0);
  });
});
