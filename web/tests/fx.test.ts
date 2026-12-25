import { describe, expect, it } from "vitest";
import { asciiGlobe } from "../src/fx/ascii";
import { curl, fbm, noise, warped } from "../src/fx/noise";
import { lean } from "../src/fx/pointer";

describe("moving backgrounds", () => {
  it("noise stays between 0 and 1 and has no jumps", () => {
    for (let i = 0; i < 400; i++) { const x = i * 0.37 - 60, y = i * 0.91 - 20; for (const v of [noise(x, y), fbm(x, y), warped(x, y).v, warped(x, y).q]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); } expect(Math.abs(noise(x, y) - noise(x + 1e-4, y))).toBeLessThan(1e-3); }
  });
  it("the current never piles dust up: as much flows out of every place as into it", () => {
    const e = 0.01; // the same step the current itself is measured with
    for (let i = 0; i < 60; i++) { const x = i * 0.713 + 0.3, y = i * 1.37 + 0.2; const d = (curl(x + e, y, 1)[0] - curl(x - e, y, 1)[0] + curl(x, y + e, 1)[1] - curl(x, y - e, 1)[1]) / (2 * e); expect(Math.abs(d)).toBeLessThan(1e-6); }
  });
});
describe("the globe in letters", () => {
  it("is round, half as many lines as columns, and fills in as the data arrives", () => {
    const ink = (s: string) => s.replace(/[\s.]/g, "").length, full = asciiGlobe(60, 0, 1);
    expect(full.split("\n").length).toBe(30); expect(Math.max(...full.split("\n").map((l) => l.length))).toBeLessThanOrEqual(60);
    expect(ink(asciiGlobe(60, 0, 0))).toBe(0); expect(ink(asciiGlobe(60, 0, 0.5))).toBeGreaterThan(50); expect(ink(full)).toBeGreaterThan(ink(asciiGlobe(60, 0, 0.5)));
  });
});
describe("buttons that lean", () => {
  it("lean towards the pointer, never far, and not at all from a distance", () => {
    expect(lean(500, 0, 80, 25)).toEqual([0, 0]); expect(lean(0, 0, 80, 25)).toEqual([0, 0]);
    const [x, y] = lean(100, 20, 80, 25); expect(x).toBeGreaterThan(0); expect(y).toBeGreaterThan(0); expect(Math.hypot(x, y)).toBeLessThanOrEqual(6.001);
  });
});
