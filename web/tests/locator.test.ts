import { describe, expect, it } from "vitest";
import { nearestConstellation, facing, miniXY, wrapSegments, galacticDirection } from "../src/ui/locator";

const figs = [
  { name: "Orion", label: [83.8, 5] as [number, number] },
  { name: "Ursa Major", label: [165, 56] as [number, number] },
];

describe("where am I looking", () => {
  it("names the constellation the view is centred on", () => {
    expect(nearestConstellation(85, 2, figs)).toBe("Orion");
    expect(nearestConstellation(170, 50, figs)).toBe("Ursa Major");
    expect(nearestConstellation(300, -60, figs)).toBeNull();
  });
  it("says which way you face and how high", () => {
    expect(facing(135, 35)).toBe("Facing south-east, 35° up");
    expect(facing(0, 88)).toBe("Looking straight up");
    expect(facing(270, -5)).toBe("Facing west, just below the horizon");
  });
});

describe("mini map", () => {
  it("puts RA 0 in the middle with east to the left, like the sky map", () => {
    const c = miniXY(0, 0, 200, 100), e = miniXY(30, 0, 200, 100), n = miniXY(0, 60, 200, 100);
    expect(c.x).toBeCloseTo(100); expect(c.y).toBeCloseTo(50);
    expect(e.x).toBeLessThan(c.x);
    expect(n.y).toBeLessThan(c.y);
  });
  it("breaks an outline where it wraps round the edge", () => {
    const segs = wrapSegments([{ x: 10, y: 5 }, { x: 12, y: 6 }, { x: 190, y: 6 }, { x: 188, y: 7 }], 200);
    expect(segs.length).toBe(2);
  });
});

describe("3D locator", () => {
  it("names the sky direction of a point in space seen from the Sun", () => {
    // Sirius sits towards Canis Major
    expect(galacticDirection([-1.8, -1.9, -0.4])).toEqual({ ra: expect.any(Number), dec: expect.any(Number) });
    const d = galacticDirection([-1.8, -1.9, -0.4]);
    expect(Math.abs(d.ra - 101.3)).toBeLessThan(3);
    expect(Math.abs(d.dec - -16.7)).toBeLessThan(3);
  });
});
