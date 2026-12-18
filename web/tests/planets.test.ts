import { describe, expect, it } from "vitest";
import { solarSystem } from "../src/astro/planets";

const observer = { latDeg: 12.97, lonDeg: 79.16, date: new Date(Date.UTC(2026, 11, 16, 15)) };

describe("solar system", () => {
  const bodies = solarSystem(observer);
  it("lists the Sun, Moon and seven planets", () => {
    expect(bodies.map((b) => b.name)).toEqual(["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"]);
  });
  it("puts the Sun at the June 2026 solstice near dec +23.44 (J2000 frame)", () => {
    const sun = solarSystem({ ...observer, date: new Date(Date.UTC(2026, 5, 21, 8, 24)) })[0];
    expect(Math.abs(sun.dec - 23.44)).toBeLessThan(0.15);
  });
  it("gives finite positions and sensible magnitudes", () => {
    for (const b of bodies) {
      expect(Number.isFinite(b.ra) && Number.isFinite(b.dec) && Number.isFinite(b.mag)).toBe(true);
      expect(b.ra).toBeGreaterThanOrEqual(0);
      expect(b.ra).toBeLessThan(360);
    }
    expect(bodies.find((b) => b.name === "Jupiter")!.mag).toBeLessThan(-1.5);
    expect(bodies.find((b) => b.name === "Venus")!.mag).toBeLessThan(-3.5);
  });
  it("reports the Moon's lit fraction between 0 and 1", () => {
    const moon = bodies[1];
    expect(moon.phase).toBeGreaterThanOrEqual(0);
    expect(moon.phase).toBeLessThanOrEqual(1);
  });
  it("puts the Moon closer than the Sun", () => {
    expect(bodies[1].distAu).toBeLessThan(0.01);
  });
});
