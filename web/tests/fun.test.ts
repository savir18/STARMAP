import { describe, expect, it } from "vitest";
import { birthdayStars, decodeFigure, encodeFigure, spawnStreak, upcomingShowers, SHOWERS } from "../src/ui/fun";

describe("birthday stars", () => {
  const stars = [
    { name: "Altair", ly: 16.7, mag: 0.8, index: 1 }, { name: "Vega", ly: 25.0, mag: 0.0, index: 2 },
    { name: "Fomalhaut", ly: 25.1, mag: 1.2, index: 3 }, { name: "Pollux", ly: 33.8, mag: 1.1, index: 4 },
    { name: "Faint one", ly: 20.0, mag: 6.5, index: 5 }, { name: "Arcturus", ly: 36.7, mag: -0.1, index: 6 },
  ];
  it("finds the stars whose light left around your birthday", () => {
    const now = new Date("2026-12-22T00:00:00Z");
    const got = birthdayStars(stars, new Date("2001-12-01T00:00:00Z"), now); // 25 years old
    expect(got.slice(0, 2).map((s) => s.name).sort()).toEqual(["Fomalhaut", "Vega"]);
    expect(Math.abs(got[0].leftOn.getUTCFullYear() - 2001)).toBeLessThanOrEqual(1);
  });
  it("gives nothing for a birthday in the future", () => {
    expect(birthdayStars(stars, new Date("2030-01-01"), new Date("2026-12-22"))).toEqual([]);
  });
});

describe("home-made constellations", () => {
  it("survive a trip through a link", () => {
    const f = { name: "The Kite & Moon", lines: [[[10.5, 20.25], [11, 21], [12.333, -5]], [[100, 50], [101, 51]]] as [number, number][][] };
    const back = decodeFigure(encodeFigure(f))!;
    expect(back.name).toBe("The Kite & Moon");
    expect(back.lines.length).toBe(2);
    expect(back.lines[0][2][0]).toBeCloseTo(12.33, 2);
    expect(encodeFigure(f)).not.toMatch(/[ #?&]/);
  });
  it("ignore broken links", () => {
    expect(decodeFigure("nonsense")).toBeNull();
    expect(decodeFigure("x~1,2")).toBeNull(); // one point is not a line
    expect(decodeFigure("x~1,2;400,2")).toBeNull();
  });
});

describe("meteor showers", () => {
  it("lists the next peaks in order, counting tonight's", () => {
    const up = upcomingShowers(new Date(2026, 11, 22, 10));
    expect(up[0].shower.id).toBe("urs");
    expect(up[0].days).toBe(0);
    expect(up[1].shower.id).toBe("qua");
    expect(up[1].peak.getFullYear()).toBe(2027);
    expect(up.length).toBe(SHOWERS.length);
  });
  it("streaks start near the radiant and fade quickly", () => {
    const s = spawnStreak(1000, () => 0.5);
    expect(s.r0).toBeLessThan(0.6);
    expect(s.life).toBeLessThan(1100);
  });
});
