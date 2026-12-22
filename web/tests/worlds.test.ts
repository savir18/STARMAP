import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module
import { samplePlanets } from "../scripts/live/sample.mjs";
import { findSystems, habitableZone, keplerPosition, luminosity, parseWorlds, planetKind, PRESETS, starColour, yearWords } from "../src/worlds/data";

const w = parseWorlds(samplePlanets(new Date("2026-12-22T00:00:00Z")));
const sys = (n: string) => w.systems.find((s) => s.name === n)!;

describe("planetary systems", () => {
  it("groups planets by star, in order from the star", () => {
    expect(sys("TRAPPIST-1").planets.map((p) => p.letter)).toEqual(["b", "c", "d", "e", "f", "g", "h"]);
    expect(sys("Kepler-90").planets.map((p) => p.letter)).toEqual(["b", "c", "i", "d", "e", "f", "g", "h"]);
    expect(w.planetCount).toBe(31);
  });
  it("puts Earth inside the Sun's habitable zone, and Venus outside", () => {
    const [a, b] = habitableZone(1);
    expect(a).toBeGreaterThan(0.723); expect(a).toBeLessThan(1); expect(b).toBeGreaterThan(1.3); expect(b).toBeLessThan(1.8);
    expect(luminosity(5772, 1)).toBeCloseTo(1, 2);
    const [c, d] = habitableZone(luminosity(2566, 0.119)!);
    const e = sys("TRAPPIST-1").planets.find((p) => p.letter === "e")!;
    expect(e.au).toBeGreaterThan(c); expect(e.au).toBeLessThan(d);
    expect(e.temperate).toBe(true);
    expect(sys("TRAPPIST-1").planets[0].temperate).toBe(false);
  });
  it("names the kind of planet by its size", () => {
    expect(planetKind(1).id).toBe("rocky"); expect(planetKind(1.6).id).toBe("super"); expect(planetKind(2.6).id).toBe("mini");
    expect(planetKind(4).id).toBe("neptune"); expect(planetKind(12).id).toBe("giant"); expect(planetKind(null).id).toBe("unknown");
  });
  it("works out a missing orbit size from the period and the star's mass", () => {
    const p = parseWorlds({ updated: "2026-01-01", fields: ["name", "host", "period", "smass", "au"], planets: [["X b", "X", 365.25, 1, null], ["Y b", "Y", null, null, null]] });
    expect(p.systems.find((s) => s.name === "X")!.planets[0].au).toBeCloseTo(1, 3);
    expect(p.systems.find((s) => s.name === "Y")!.planets[0].au).toBeNull();
  });
  it("follows Kepler: closest at the start, right distance, back after one year", () => {
    const a = keplerPosition(1, 0.5, 0), b = keplerPosition(1, 0.5, 0.5), c = keplerPosition(1, 0.5, 1);
    expect(Math.hypot(...a)).toBeCloseTo(0.5, 5); expect(Math.hypot(...b)).toBeCloseTo(1.5, 5);
    expect(c[0]).toBeCloseTo(a[0], 5); expect(c[1]).toBeCloseTo(a[1], 5);
    expect(Number.isFinite(keplerPosition(1, 0.97, 0.01)[0])).toBe(true);
  });
  it("has lists worth exploring, each with something in it", () => {
    for (const p of PRESETS) expect(p.pick(w.systems).length, p.id).toBeGreaterThan(0);
    expect(PRESETS.find((p) => p.id === "near")!.pick(w.systems)[0].name).toBe("Proxima Cen");
    expect(PRESETS.find((p) => p.id === "many")!.pick(w.systems)[0].name).toBe("Kepler-90");
    expect(PRESETS.find((p) => p.id === "life")!.pick(w.systems).map((s) => s.name)).toContain("TRAPPIST-1");
  });
  it("finds systems by star or planet name", () => {
    expect(findSystems(w.systems, "trappist")[0].name).toBe("TRAPPIST-1");
    expect(findSystems(w.systems, "51 peg b")[0].name).toBe("51 Peg");
    expect(findSystems(w.systems, "kepler 186")[0].name).toBe("Kepler-186");
    expect(findSystems(w.systems, "zzz")).toEqual([]);
  });
  it("knows Kepler-90 by both its names, before any longer number", () => {
    const more = parseWorlds({ updated: "2026-01-01", fields: ["name", "host", "pc"], planets: [["Kepler-901 b", "Kepler-901", 1], ["KOI-351 b", "KOI-351", 855], ["Kepler-90 i", "KOI-351", 855], ["Foo-7 b", "HD 1", 5], ["Foo-7 c", "HD 1", 5]] }).systems;
    expect(findSystems(more, "kepler-90")[0].name).toBe("Kepler-90");
    expect(findSystems(more, "KOI-351")[0].name).toBe("Kepler-90");
    expect(findSystems(more, "kepler-90")[0].planets.map((p) => p.letter).sort()).toEqual(["b", "i"]);
    expect(findSystems(more, "foo-7")[0].name).toBe("HD 1"); // planets named after another of the star's names
  });
  it("writes a year length in plain words, and gives cool stars a warm colour", () => {
    expect(yearWords(0.7365)).toBe("17.7 hours"); expect(yearWords(4.23)).toBe("4.2 days"); expect(yearWords(384.8)).toBe("385 days"); expect(yearWords(170000)).toBe("465 years"); expect(yearWords(null)).toBe("not known");
    const [r, , b] = starColour(2566), hot = starColour(9500);
    expect(r).toBeGreaterThan(b); expect(hot[2]).toBeGreaterThanOrEqual(hot[0]);
  });
  it("refuses a file that is not a planet list", () => { expect(() => parseWorlds({})).toThrow(); });
});
