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

import { SOLAR_SYSTEM, climate, feelsLike, look, officialName, planetTitle, starSize } from "../src/worlds/data";
describe("planets in plain words", () => {
  const P = (name: string) => w.systems.flatMap((s) => s.planets).find((p) => p.name === name)!;
  it("says what a planet is like in two words", () => {
    expect(climate(P("TRAPPIST-1 e"))).toBe("Mild, rocky");
    expect(climate(P("TRAPPIST-1 h"))).toBe("Frozen, rocky");
    expect(climate(P("51 Peg b"))).toBe("Scorching, gas giant");
    expect(climate(P("K2-18 b"))).toBe("Mild, mini-Neptune");
    expect(climate({ ...P("K2-18 b"), radius: null, temp: null, flux: null, temperate: false })).toBe("Little known yet");
  });
  it("shows an official name where there is one, else the star's name and letter", () => {
    expect(officialName("51 Peg b")).toBe("Dimidium"); expect(officialName("TRAPPIST-1 e")).toBeNull();
    expect(planetTitle(P("51 Peg b"))).toBe("Dimidium"); expect(planetTitle(P("TRAPPIST-1 e"))).toBe("Planet e");
  });
  it("tells how heavy you would feel, only where there is ground to stand on", () => {
    const earth = SOLAR_SYSTEM.planets.find((p) => p.name === "Earth")!;
    expect(feelsLike(earth, SOLAR_SYSTEM)).toMatch(/same weight/);
    expect(feelsLike(P("TRAPPIST-1 e"), sys("TRAPPIST-1"))).toMatch(/0\.8/);
    expect(feelsLike(P("51 Peg b"), sys("51 Peg"))).not.toMatch(/weigh/);
  });
  it("knows how big the star looks from there", () => {
    expect(starSize(SOLAR_SYSTEM.planets[2], SOLAR_SYSTEM)).toBeCloseTo(1, 2);
    expect(starSize(P("TRAPPIST-1 e"), sys("TRAPPIST-1"))).toBeCloseTo(4.07, 1);
  });
  it("has our own Solar System to compare with, Earth in the green zone", () => {
    expect(SOLAR_SYSTEM.planets.map((p) => p.name)).toEqual(["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"]);
    expect(SOLAR_SYSTEM.planets.filter((p) => p.temperate).map((p) => p.name)).toEqual(["Earth", "Mars"]);
    expect(planetTitle(SOLAR_SYSTEM.planets[2])).toBe("Earth");
  });
  it("gives each planet a steady look that fits its size and warmth", () => {
    expect(look(P("TRAPPIST-1 e")).type).toBe("ocean"); expect(look(P("51 Peg b")).type).toBe("bands"); expect(look(P("55 Cnc e")).type).toBe("lava");
    expect(look(P("TRAPPIST-1 h")).type).toBe("ice"); expect(look(P("K2-18 b")).type).toBe("haze");
    expect(look(P("TRAPPIST-1 e"))).toEqual(look(P("TRAPPIST-1 e")));
    for (const s of [...w.systems, SOLAR_SYSTEM]) for (const p of s.planets) for (const c of look(p).colours) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("proportions", () => {
  it("use the real sizes of the Sun, Earth and Jupiter", async () => {
    const { EARTH_AU, SUN_AU, SUN_EARTHS } = await import("../src/worlds/scene");
    const R = (n: string) => SOLAR_SYSTEM.planets.find((p) => p.name === n)!.radius!;
    expect(SUN_AU / EARTH_AU).toBeCloseTo(SUN_EARTHS, 1);        // 695,700 km against 6,378 km
    expect(SUN_EARTHS / R("Jupiter")).toBeCloseTo(9.73, 1);
    expect(R("Jupiter") / R("Neptune")).toBeCloseTo(2.89, 1);
    expect(1 / SUN_AU).toBeCloseTo(215, 0);                      // Earth is 215 Suns away from the Sun
  });
  it("among the orbits, sizes are eased but keep their order, and the star is the largest", async () => {
    const { easedSize, easedStar } = await import("../src/worlds/scene");
    const all = SOLAR_SYSTEM.planets.map((p) => p.radius!).sort((a, b) => a - b), drawn = all.map((r) => easedSize(r, 11.21));
    drawn.forEach((d, i) => { if (i) expect(d).toBeGreaterThanOrEqual(drawn[i - 1]); });
    expect(easedSize(11.21, 11.21) / easedSize(1, 11.21)).toBeGreaterThan(4);
    for (const s of [0.1, 0.5, 1, 3, 40]) expect(easedStar(s) / easedSize(11.21, 11.21)).toBeGreaterThan(1.2);
  });
});
