import { describe, expect, it } from "vitest";
import { radecToVec } from "../src/astro/vec";

describe("smoke", () => {
  it("imports astro core", () => {
    expect(radecToVec(0, 90)[2]).toBeCloseTo(1);
  });
});
