import { describe, expect, it } from "vitest";
import { alsoKnown, nearest, slips } from "../src/data/suggest";
const NAMES = ["Betelgeuse", "Bellatrix", "Sirius", "Vega", "Vela", "Orion", "Cassiopeia", "Pleiades", "Andromeda Galaxy", "Aldebaran", "Jupiter", "Saturn", "Proxima Centauri", "Rigel", "Regulus"];
describe("a kinder search", () => {
  it("knows everyday and Indian names", () => {
    expect(alsoKnown("North Star")?.name).toBe("Polaris"); expect(alsoKnown("north st")?.name).toBe("Polaris"); expect(alsoKnown("ध्रुव")?.name).toBe("Polaris");
    expect(alsoKnown("rohini")?.name).toBe("Aldebaran"); expect(alsoKnown("evening star")?.name).toBe("Venus"); expect(alsoKnown("no")).toBeNull(); expect(alsoKnown("sirius")).toBeNull();
  });
  it("counts slips", () => { expect(slips("vega", "vega", 2)).toBe(0); expect(slips("betelguese", "betelgeuse", 2)).toBe(1); expect(slips("abc", "xyz", 2)).toBe(3); expect(slips("a", "abcd", 2)).toBe(3); });
  it("finds the name behind a slip", () => {
    for (const [q, n] of [["betelguese", "Betelgeuse"], ["cassiopea", "Cassiopeia"], ["pleides", "Pleiades"], ["orian", "Orion"], ["aldeberan", "Aldebaran"], ["jupitor", "Jupiter"], ["siruis", "Sirius"], ["proxima centuri", "Proxima Centauri"], ["cassiop", "Cassiopeia"]]) expect(nearest(q, NAMES)[0], q).toBe(n);
  });
  it("leaves numbers, short words and nonsense alone", () => { for (const q of ["m31", "ngc 7001", "abc", "qqqqqqqq", "", "x".repeat(200)]) expect(nearest(q, NAMES), q).toEqual([]); });
});
