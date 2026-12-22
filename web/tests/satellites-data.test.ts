import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module used by the deploy
import { compactSatellites } from "../scripts/live/satellites.mjs";
import { GEO, GPS, ISS, MOLNIYA } from "./fixtures/omm";

describe("satellite data from CelesTrak", () => {
  const out = compactSatellites({ active: [ISS, GPS, GEO, MOLNIYA, { ...ISS, NORAD_CAT_ID: 1, MEAN_MOTION: "x" }], stations: [ISS], gnss: [GPS], geo: [GEO] }, new Date("2026-12-22T00:00:00Z"));
  it("keeps one row per satellite with its elements and category", () => {
    expect(out.sats).toHaveLength(4);
    const iss = out.sats.find((r: unknown[]) => r[1] === 25544);
    expect(iss[0]).toBe("ISS (ZARYA)");
    expect(iss[4]).toBeCloseTo(15.50103472);
    expect(iss.at(-1)).toBe("stations");
    expect(out.sats.find((r: unknown[]) => r[1] === 37753).at(-1)).toBe("gnss");
    expect(out.sats.find((r: unknown[]) => r[1] === 26824).at(-1)).toBe("comms");
    expect(out.sats.find((r: unknown[]) => r[1] === 28163).at(-1)).toBe("other");
    expect(out.fields).toHaveLength(iss.length);
  });
  it("drops broken entries and says when and where the data came from", () => {
    expect(out.sats.some((r: unknown[]) => r[1] === 1)).toBe(false);
    expect(out.updated).toBe("2026-12-22T00:00:00.000Z");
    expect(out.source).toMatch(/CelesTrak/);
  });
  it("accepts numbers written as text (Space-Track style)", () => {
    const s = compactSatellites({ active: [{ ...ISS, MEAN_MOTION: "15.5", NORAD_CAT_ID: "25544" }] });
    expect(s.sats[0][4]).toBe(15.5);
  });
});
