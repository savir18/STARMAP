import { describe, expect, it } from "vitest";
import { centreFor, describeLength, positionOf, STOPS, tAt, THINGS, viewAt } from "../src/ui/scale";

describe("scale of the universe", () => {
  it("maps the slider to view widths and back", () => {
    expect(viewAt(0)).toBeCloseTo(3e7, -3);
    expect(viewAt(1) / 1.2e27).toBeCloseTo(1, 6);
    expect(tAt(viewAt(0.37))).toBeCloseTo(0.37, 9);
  });
  it("puts things at their real distances", () => {
    const [mx, my] = positionOf("Moon");
    expect(Math.hypot(mx, my)).toBeCloseTo(3.844e8, -5);
    const [sx, sy] = positionOf("Sun"), [jx, jy] = positionOf("Jupiter");
    expect(Math.hypot(jx - sx, jy - sy) / 1.496e11).toBeCloseTo(5.2, 3);
    const [px, py] = positionOf("Proxima Centauri");
    expect(Math.hypot(px, py) / 9.4607e15).toBeCloseTo(4.24, 3);
  });
  it("says lengths in plain words", () => {
    expect(describeLength(12742e3)).toBe("12,742 km");
    expect(describeLength(1.496e11)).toBe("1.0 × Earth–Sun distance");
    expect(describeLength(9.4607e15 * 4.24)).toBe("4.2 light-years");
    expect(describeLength(9.4607e15 * 2.5e6)).toBe("2.5 million light-years");
    expect(describeLength(9.4607e15 * 46.5e9)).toBe("47 billion light-years");
  });
  it("centres on Earth, then the Sun, then the galaxy, then back on us", () => {
    expect(centreFor(1e8)).toEqual([0, 0]);
    expect(Math.hypot(...centreFor(1e13))).toBeCloseTo(1.496e11, -6);
    const gal = positionOf("Milky Way");
    expect(Math.hypot(centreFor(1e22)[0] - gal[0], centreFor(1e22)[1] - gal[1])).toBeLessThan(1);
    expect(Math.hypot(...centreFor(1.2e27))).toBeLessThan(1e20);
  });
  it("has guided stops in zooming-out order, each with something to show", () => {
    for (let i = 1; i < STOPS.length; i++) expect(STOPS[i].view).toBeGreaterThan(STOPS[i - 1].view);
    for (const s of STOPS) expect(THINGS.some((t) => (!t.minView || s.view >= t.minView) && (!t.maxView || s.view <= t.maxView) && t.kind !== "orbit")).toBe(true);
  });
});
