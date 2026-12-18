import { describe, expect, it } from "vitest";
import { parseDso, searchDso } from "../src/data/dso";

const json = { objects: [
  { id: "M42", name: "Orion Nebula", ngc: "NGC 1976", kind: "nebula (star-forming region)", mag: 4, size: "66x60", ra: 83.85, dec: -5.45 },
  { id: "M31", name: "Andromeda Galaxy", ngc: "NGC 224", kind: "galaxy", mag: 3.4, size: "178x63", ra: 10.68, dec: 41.27 },
  { id: "M4", name: "M4", ngc: "NGC 6121", kind: "globular cluster", mag: 5.6, size: "36", ra: 245.9, dec: -26.5 },
] };

describe("deep-sky objects", () => {
  const list = parseDso(json);
  it("parses objects", () => {
    expect(list).toHaveLength(3);
    expect(list[0].sizeArcmin).toBe(66);
  });
  for (const q of ["M42", "m 42", "orion neb", "NGC 1976", "ngc1976"]) {
    it(`finds the Orion Nebula for "${q}"`, () => {
      expect(searchDso(q, list)[0]?.id).toBe("M42");
    });
  }
  it("does not match M4 for M42", () => {
    expect(searchDso("m42", list).map((d) => d.id)).toEqual(["M42"]);
    expect(searchDso("m4", list).map((d) => d.id)).toEqual(["M4"]);
  });
  it("tolerates bad input", () => {
    expect(parseDso(null)).toEqual([]);
    expect(searchDso("", list)).toEqual([]);
  });
});
