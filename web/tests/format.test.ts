import { describe, expect, it } from "vitest";
import { formatDec, formatDistance, formatRa, temperatureFromBpRp } from "../src/ui/format";
import { limitingMag } from "../src/render/limits";

describe("format", () => {
  it("formats RA and Dec", () => {
    expect(formatRa(101.287155)).toBe("06h 45m 08.9s");
    expect(formatDec(-16.716116)).toBe("−16° 42′ 58″");
    expect(formatRa(359.99999)).toBe("00h 00m 00.0s");
    expect(formatDec(0.00001)).toBe("+00° 00′ 00″");
  });
  it("shows distance only when it is trustworthy", () => {
    expect(formatDistance(379.2, NaN, true)).toBe("8.6 light-years (2.64 pc)");
    expect(formatDistance(10, 50, false)).toBe("326 light-years (100 pc)");
    expect(formatDistance(10, 5, false)).toBe("unknown (parallax too uncertain)");
    expect(formatDistance(-1, 50, false)).toBe("unknown");
    expect(formatDistance(NaN, NaN, false)).toBe("unknown");
  });
  it("estimates temperature from colour", () => {
    expect(Math.abs(temperatureFromBpRp(0.82)! - 5772)).toBeLessThan(150);
    expect(temperatureFromBpRp(NaN)).toBeNull();
  });
});

describe("limiting magnitude", () => {
  it("keeps the zoomed-out sky uncluttered and goes deeper when zoomed in", () => {
    expect(limitingMag(180, 10)).toBeCloseTo(6.2, 1);
    expect(limitingMag(20, 10)).toBeGreaterThan(8);
    expect(limitingMag(1, 8)).toBe(8);
    expect(limitingMag(500, 8)).toBe(5.5);
  });
});
