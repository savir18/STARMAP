import { describe, expect, it } from "vitest";
import { litPath, moonAt, moonMonth, moonSvg, moonTimes, nextPhase } from "../src/astro/moon";
import { phaseName } from "../src/astro/tonight";
import { ageOn, jumpOn, weightOn, WORLDS } from "../src/astro/otherworlds";
import { compose } from "../src/ui/listen";

describe("the Moon", () => {
  it("knows real phases", () => {
    expect(moonAt(new Date("2025-03-14T06:55:00Z")).lit).toBeGreaterThan(0.995); // total lunar eclipse: full
    expect(moonAt(new Date("2024-04-08T18:21:00Z")).lit).toBeLessThan(0.005); // total solar eclipse: new
    expect(nextPhase(new Date("2025-03-01T00:00:00Z"), 180)!.toISOString().slice(0, 13)).toBe("2025-03-14T06");
  });
  it("names the main phases only near their moment", () => {
    expect([0, 8, 352, 45, 90, 164, 175, 200, 265, 300].map(phaseName)).toEqual(["New Moon", "New Moon", "New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous", "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"]);
  });
  it("covers every day of a month", () => {
    const m = moonMonth(2028, 1); expect(m).toHaveLength(29); // a leap year's February
    for (let i = 1; i < m.length; i++) { const d = (m[i].phase - m[i - 1].phase + 360) % 360; expect(d).toBeGreaterThan(10); expect(d).toBeLessThan(16); }
  });
  it("rises about 50 minutes later each day", () => {
    const a = moonTimes(new Date("2026-12-22T18:30:00Z"), 12.9, 79.1).rise!, b = moonTimes(new Date("2026-12-23T18:30:00Z"), 12.9, 79.1).rise!;
    const late = (b.getTime() - a.getTime()) / 60e3 - 1440; expect(late).toBeGreaterThan(20); expect(late).toBeLessThan(80);
  });
  it("draws the right side lit: the right in the north when waxing, the left in the south", () => {
    expect(litPath(60, 50)).toMatch(/^M0 -50A50 50 0 0 1 0 50/); expect(litPath(60, 50, true)).toMatch(/^M0 -50A50 50 0 0 0 0 50/); expect(litPath(300, 50)).toMatch(/^M0 -50A50 50 0 0 0 0 50/);
    // a crescent's inner edge curves back the same way, a gibbous Moon's bulges out
    expect(litPath(60, 50)).toMatch(/0 0 0 0 -50Z$/); expect(litPath(130, 50)).toMatch(/0 0 1 0 -50Z$/);
    expect(moonSvg(180, 100)).toContain("<svg");
  });
});
describe("other worlds", () => {
  const on = (n: string) => WORLDS.find((w) => w.name === n)!;
  it("counts birthdays in local years", () => {
    const a = ageOn(on("Mars"), new Date("2005-01-01"), new Date("2026-01-01")); expect(a.years).toBeCloseTo(11.16, 1); expect(a.turning).toBe(12);
    expect(a.next.getTime()).toBeGreaterThan(new Date("2026-01-01").getTime());
    expect(ageOn(on("Neptune"), new Date("2005-01-01"), new Date("2026-01-01")).years).toBeLessThan(0.2);
    expect(ageOn(on("Mars"), new Date("2030-01-01"), new Date("2026-01-01")).years).toBe(0);
  });
  it("weighs and jumps with the local gravity", () => { expect(weightOn(on("Moon"), 6)).toBeCloseTo(0.99, 1); expect(jumpOn(on("Moon"))).toBeCloseTo(242, 0); expect(weightOn(on("Jupiter"), 10)).toBeGreaterThan(25); });
});
describe("listening to the sky", () => {
  const s = (x: number, mag: number, bpRp: number) => ({ x, y: 10, mag, bpRp, colour: "#fff" });
  it("plays the stars from left to right, blue ones higher and bright ones louder", () => {
    const n = compose([s(900, 1, 1.9), s(100, 0, -0.2), s(500, 3, 0.8)], 1000, 10);
    expect(n.map((x) => x.at)).toEqual([1, 5, 9]); expect(n[0].hz).toBeGreaterThan(n[1].hz); expect(n[1].hz).toBeGreaterThan(n[2].hz); expect(n[0].loud).toBeGreaterThan(n[2].loud); expect(n[2].loud).toBeGreaterThan(n[1].loud);
  });
  it("copes with an empty view, a single star and unknown colours", () => { expect(compose([], 100)).toEqual([]); const [n] = compose([s(5, 2, NaN)], 100); expect(Number.isFinite(n.hz) && Number.isFinite(n.loud)).toBe(true); });
  it("keeps to the brightest few", () => { expect(compose(Array.from({ length: 300 }, (_, i) => s(i, i / 50, 1)), 300)).toHaveLength(60); });
});
