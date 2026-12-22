import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module used by the deploy
import { compactSatellites } from "../scripts/live/satellites.mjs";
import { parseCatalog } from "../src/sat/catalog";
import { compass, inEarthShadow, nextPasses } from "../src/sat/passes";
import { GEO, ISS } from "./fixtures/omm";

const cat = parseCatalog(compactSatellites({ active: [ISS, GEO] }));
const iss = cat.sats.find((s) => s.norad === 25544)!, geo = cat.sats.find((s) => s.norad === 26824)!;

describe("when a satellite can be seen", () => {
  it("knows the shadow of the Earth", () => {
    expect(inEarthShadow([-7000, 0, 0], [1, 0, 0])).toBe(true);
    expect(inEarthShadow([7000, 0, 0], [1, 0, 0])).toBe(false);
    expect(inEarthShadow([-7000, 6500, 0], [1, 0, 0])).toBe(false);
  });
  it("names directions", () => {
    expect([0, 44, 90, 181, 350].map(compass)).toEqual(["N", "NE", "E", "S", "N"]);
  });
  it("finds visible ISS passes over Delhi: short, high enough, in the dark, in order", () => {
    const from = new Date("2026-12-20T12:00:00Z");
    const ps = nextPasses(iss, 28.61, 77.21, from, 10, 5);
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) {
      expect(p.end.getTime()).toBeGreaterThan(p.start.getTime());
      expect((p.end.getTime() - p.start.getTime()) / 60e3).toBeLessThan(8);
      expect(p.maxAlt).toBeGreaterThanOrEqual(10); expect(p.maxAlt).toBeLessThanOrEqual(90);
      expect(p.peak >= p.start && p.peak <= p.end).toBe(true);
      const localHour = (p.peak.getTime() / 3600e3 + 77.21 / 15) % 24; // only near dusk or dawn
      expect(localHour > 17 || localHour < 7.5).toBe(true);
    }
    for (let i = 1; i < ps.length; i++) expect(ps[i].start.getTime()).toBeGreaterThan(ps[i - 1].end.getTime());
  });
  it("finds none where the ISS never goes, or for a satellite that never rises or sets", () => {
    const from = new Date("2026-12-20T12:00:00Z");
    expect(nextPasses(iss, 88, 0, from, 2, 5)).toEqual([]);
    expect(nextPasses(geo, 28.61, 77.21, from, 2, 5)).toEqual([]);
  });
  it("is quick enough to run when a satellite is tapped", () => {
    const t0 = performance.now();
    nextPasses(iss, 12.9, 79.1, new Date("2026-12-20T12:00:00Z"), 7, 4);
    expect(performance.now() - t0).toBeLessThan(600);
  });
});
