import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module used by the deploy
import { compactSatellites } from "../scripts/live/satellites.mjs";
import { launchYear, meanAltitude, orbitClass, orbitPath, parseCatalog, periodMinutes, positions, stateOf } from "../src/sat/catalog";
import { GEO, GPS, ISS, MOLNIYA, synthetic } from "./fixtures/omm";

const cat = parseCatalog(compactSatellites({ active: [ISS, GPS, GEO, MOLNIYA], stations: [ISS], gnss: [GPS], geo: [GEO] }));
const by = (id: number) => cat.sats.find((s) => s.norad === id)!;
const when = new Date("2026-12-20T18:00:00Z");

describe("satellite orbits", () => {
  it("sorts orbits into LEO, MEO, GEO and highly elliptical", () => {
    expect(orbitClass(15.5, 0.0005)).toBe("LEO");
    expect(orbitClass(2.0056, 0.009)).toBe("MEO");
    expect(orbitClass(1.0027, 0.0002)).toBe("GEO");
    expect(orbitClass(2.0064, 0.72)).toBe("HEO");
    expect(cat.sats.map((s) => s.orbit).sort()).toEqual(["GEO", "HEO", "LEO", "MEO"]);
  });
  it("knows how high and how long the famous orbits are", () => {
    expect(meanAltitude(15.5)).toBeGreaterThan(400); expect(meanAltitude(15.5)).toBeLessThan(430);
    expect(meanAltitude(2.0056) / 20200).toBeCloseTo(1, 1);
    expect(meanAltitude(1.0027) / 35786).toBeCloseTo(1, 2);
    expect(periodMinutes(15.5)).toBeCloseTo(92.9, 1);
  });
  it("reads the launch year from the international designator", () => {
    expect(launchYear("1998-067A")).toBe(1998);
    expect(launchYear("")).toBeNull();
  });
  it("puts the ISS at its height and speed, inside its inclination", () => {
    const s = stateOf(by(25544), when)!;
    expect(s.altitude).toBeGreaterThan(395); expect(s.altitude).toBeLessThan(440);
    expect(s.speed).toBeCloseTo(7.66, 1);
    expect(Math.abs(s.lat)).toBeLessThanOrEqual(51.9);
    expect(s.lon).toBeGreaterThanOrEqual(-180); expect(s.lon).toBeLessThanOrEqual(180);
  });
  it("keeps a geostationary satellite over one spot on Earth", () => {
    const a = stateOf(by(26824), when)!, b = stateOf(by(26824), new Date(when.getTime() + 6 * 3600e3))!;
    expect(Math.abs(a.lon - b.lon)).toBeLessThan(0.5);
    expect(Math.abs(b.lat)).toBeLessThan(0.3);
  });
  it("draws an orbit that closes on itself", () => {
    const p = orbitPath(by(37753), when, 120);
    expect(p.length).toBe(121 * 3);
    const gap = Math.hypot(p[0] - p[360], p[1] - p[361], p[2] - p[362]);
    expect(gap).toBeLessThan(200); // km, on a 26,600 km orbit
  });
  it("works out thousands of positions quickly, marking failures instead of crashing", () => {
    const big = parseCatalog(compactSatellites({ active: synthetic(10000) }));
    const t0 = performance.now();
    const { pos, vel } = positions(big.sats, when);
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(pos.length).toBe(30000); expect(vel.length).toBe(30000);
    const r = Math.hypot(pos[0], pos[1], pos[2]);
    expect(r).toBeGreaterThan(6500);
  });
  it("refuses a file that is not a satellite list", () => {
    expect(() => parseCatalog({} as never)).toThrow();
    expect(() => parseCatalog(null as never)).toThrow();
  });
});
