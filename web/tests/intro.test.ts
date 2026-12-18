import { describe, expect, it } from "vitest";
import { introSkipped, setIntroSkipped, shouldShowIntro, thousands } from "../src/ui/intro";

describe("title screen", () => {
  it("shows on a plain visit and not when a link names a view", () => {
    expect(shouldShowIntro("", false)).toBe(true);
    expect(shouldShowIntro("#", false)).toBe(true);
    expect(shouldShowIntro("#intro", false)).toBe(true);
    expect(shouldShowIntro("#objects", false)).toBe(false);
    expect(shouldShowIntro("#3d", false)).toBe(false);
  });
  it("stays hidden once the visitor chose to skip it", () => {
    expect(shouldShowIntro("", true)).toBe(false);
    expect(shouldShowIntro("#intro", true)).toBe(false);
  });
  it("remembers the skip choice, and survives storage that throws", () => {
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    expect(introSkipped(st)).toBe(false);
    setIntroSkipped(true, st);
    expect(introSkipped(st)).toBe(true);
    setIntroSkipped(false, st);
    expect(introSkipped(st)).toBe(false);
    const broken = { getItem: () => { throw new Error("blocked"); } };
    expect(introSkipped(broken)).toBe(false);
  });
  it("formats star counts with thousands separators", () => {
    expect(thousands(3052326)).toBe("3,052,326");
  });
});

import { globeDots } from "../src/ui/intro";
describe("halftone sky globe", () => {
  it("fills a disc with dots, brightest along the Milky Way and dimmer towards the edge", () => {
    const d = globeDots(20, 0);
    expect(d.length).toBeGreaterThan(1100);
    expect(d.length).toBeLessThan(1400); // about π·20²
    expect(d.every((p) => p.x * p.x + p.y * p.y <= 1 && p.v >= 0 && p.v <= 1)).toBe(true);
    const v = d.map((p) => p.v).sort((a, b) => a - b);
    expect(v[v.length - 1] - v[0]).toBeGreaterThan(0.5); // a visible band, not a flat disc
    expect(globeDots(20, 1).map((p) => p.v)).not.toEqual(d.map((p) => p.v)); // it turns
  });
});
