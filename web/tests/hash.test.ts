import { describe, expect, it } from "vitest";
import { hashForView, viewFromHash } from "../src/ui/hash";

describe("view links", () => {
  it("maps views to short names and back", () => {
    for (const v of ["map", "planetarium", "horizon", "space", "objects"] as const) expect(viewFromHash(hashForView(v))).toBe(v);
    expect(hashForView("horizon")).toBe("#tonight");
    expect(hashForView("space")).toBe("#3d");
  });
  it("ignores anything else", () => {
    expect(viewFromHash("")).toBeNull();
    expect(viewFromHash("#settings")).toBeNull();
    expect(viewFromHash("#map?x=1")).toBeNull();
  });
});
