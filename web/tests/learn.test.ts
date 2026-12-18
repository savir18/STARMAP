import { describe, expect, it } from "vitest";
import { dlHtml, lightTravel, termFor, hrPoint } from "../src/ui/learn";

describe("glossary terms", () => {
  it("finds the explanation for a fact label", () => {
    expect(termFor("Magnitude (G)")).toBe("magnitude");
    expect(termFor("Brightness from Earth")).toBe("magnitude");
    expect(termFor("Absolute magnitude")).toBe("absmag");
    expect(termFor("RA (J2017.5)")).toBe("radec");
    expect(termFor("Gaia DR4")).toBe("gaia");
    expect(termFor("Sunset")).toBeNull();
  });
  it("renders a tappable label with a hidden explanation under it", () => {
    const h = dlHtml([["Distance", "8.6 light-years"], ["Sunset", "18:00"]]);
    expect(h).toContain('<button class="term" data-term="distance"');
    expect(h).toContain('class="explain" data-for="distance" hidden');
    expect(h).toContain("<dt>Sunset</dt>");
  });
});

describe("light travel", () => {
  it("says when the light left and ties it to a moment in history", () => {
    const t = lightTravel(8.6, 2026)!;
    expect(t.year).toBe(2017);
    const far = lightTravel(642, 2026)!; // Betelgeuse-ish
    expect(far.year).toBe(1384);
    expect(far.text).toMatch(/1384/);
    expect(lightTravel(57, 2026)!.text).toMatch(/Moon/); // left 1969
  });
  it("writes very old light as years ago, not a calendar year", () => {
    expect(lightTravel(25000, 2026)!.text).toMatch(/25,000 years ago/);
  });
  it("gives nothing for an unknown distance", () => {
    expect(lightTravel(NaN, 2026)).toBeNull();
  });
});

describe("star-types chart", () => {
  it("places hot bright stars top-left and cool faint stars bottom-right", () => {
    const hot = hrPoint(-0.2, -3, 200, 150)!, cool = hrPoint(3.0, 12, 200, 150)!;
    expect(hot.x).toBeLessThan(cool.x);
    expect(hot.y).toBeLessThan(cool.y);
    expect(hrPoint(NaN, 2, 200, 150)).toBeNull();
  });
});
