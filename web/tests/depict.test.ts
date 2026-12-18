import { describe, expect, it } from "vitest";
import { describeStar, radiusSun } from "../src/ui/depict";

describe("star description", () => {
  it("estimates radius from luminosity and temperature", () => {
    expect(radiusSun(4.67, 5772)).toBeCloseTo(1, 1);
    const sirius = radiusSun(1.43, 9900)!;
    expect(sirius).toBeGreaterThan(1.3);
    expect(sirius).toBeLessThan(2.3);
    expect(radiusSun(-6.4, 3500)!).toBeGreaterThan(300);
    expect(radiusSun(null, 5000)).toBeNull();
  });
  it("names the kind of star", () => {
    expect(describeStar({ absMag: 1.43, teff: 9900, cls: "A" }).kind).toBe("main sequence");
    expect(describeStar({ absMag: -6.4, teff: 3500, cls: "M" }).kind).toBe("supergiant");
    expect(describeStar({ absMag: 0.6, teff: 4300, cls: "K" }).kind).toBe("giant");
    expect(describeStar({ absMag: 11.2, teff: 9000, cls: "A" }).kind).toBe("white dwarf");
    expect(describeStar({ absMag: null, teff: 5000, cls: "K" }).kind).toBe("star");
  });
  it("writes a plain label", () => {
    expect(describeStar({ absMag: -6.4, teff: 3500, cls: "M" }).label).toBe("Red supergiant");
    expect(describeStar({ absMag: 4.7, teff: 5770, cls: "G" }).label).toBe("Yellow main-sequence star, like the Sun");
    expect(describeStar({ absMag: null, teff: null, cls: null }).label).toBe("Star");
  });
});
