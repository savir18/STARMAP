import { describe, expect, it } from "vitest";
import { tonight } from "../src/astro/tonight";

const vellore = { latDeg: 12.9165, lonDeg: 79.1325 };
const ist = (d: Date | null) => (d ? new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(11, 16) : null);

describe("tonight", () => {
  const t = tonight(vellore.latDeg, vellore.lonDeg, new Date("2026-12-16T12:00:00+05:30"));
  it("finds sunset and sunrise around Vellore's December times", () => {
    expect(ist(t.sunset)! >= "17:30" && ist(t.sunset)! <= "18:10").toBe(true);
    expect(ist(t.sunrise)! >= "06:00" && ist(t.sunrise)! <= "06:40").toBe(true);
    expect(t.sunrise!.getTime()).toBeGreaterThan(t.sunset!.getTime());
  });
  it("puts astronomical darkness after sunset", () => {
    expect(t.darkStart!.getTime()).toBeGreaterThan(t.sunset!.getTime());
    expect(t.darkEnd!.getTime()).toBeLessThan(t.sunrise!.getTime());
  });
  it("describes the Moon", () => {
    expect(t.moon.phaseName).toMatch(/Moon|Quarter|Crescent|Gibbous/);
    expect(t.moon.illumination).toBeGreaterThanOrEqual(0);
    expect(t.moon.illumination).toBeLessThanOrEqual(1);
  });
  it("lists planets with their highest point during the night", () => {
    expect(t.planets.map((p) => p.name)).toEqual(["Mercury", "Venus", "Mars", "Jupiter", "Saturn"]);
    for (const p of t.planets) {
      expect(Number.isFinite(p.bestAlt)).toBe(true);
      if (p.visible) expect(p.bestAlt).toBeGreaterThan(10);
    }
  });
  it("works near the poles where the Sun may not set", () => {
    const polar = tonight(78.2, 15.6, new Date("2026-06-21T12:00:00Z"));
    expect(polar.sunset).toBeNull();
    expect(polar.note).toMatch(/does not set/);
  });
});
