import { describe, expect, it } from "vitest";
import { GaiaExtras, evolLabel, variLabel } from "../src/data/gaia-extras";

const props = { count: 2, id: ["5", "6"], teff: [5207, null], r: [9.68, 1.1], lum: [123.05, null], mass: [2.1, null], age: [1.23, null],
  evol: [490, null], sptype: ["K", null], vari: [null, "LPV"] };
const bhs = [{ name: "Gaia BH3", id: "4318465066420528000", ra: 294.83, dec: 14.93, ly: 1955, g: 11.25, bp_rp: 1.22, m_star: 0.81, m_bh: 31.1, period_yr: 12.05, ecc: 0.74, incl: 110 }];
const exo = { count: 2, name: ["Gaia-ASOI-1", "Gaia-4b"], ra: [10, 20], dec: [1, 2], g: [12, 13], ly: [326, null], kind: ["a", "t"], confirmed: [0, 1], known: [null, null] };

describe("Gaia extras", () => {
  const x = new GaiaExtras(props, bhs, exo);
  it("finds Gaia's measurements for a star by its source id", () => {
    expect(x.props(5n)).toMatchObject({ teff: 5207, r: 9.68, mass: 2.1, age: 1.23, sptype: "K" });
    expect(x.props(6n)?.vari).toBe("LPV");
    expect(x.props(7n)).toBeNull();
  });
  it("lists markers for black holes and planets, confirmed planets always, candidates when zoomed in", () => {
    expect(x.markers(true).map((m) => m.label)).toEqual(["Gaia BH3", "Gaia-ASOI-1", "Gaia-4b"]);
    expect(x.markers(false).map((m) => m.label)).toEqual(["Gaia BH3", "Gaia-4b"]);
  });
  it("searches by name", () => {
    expect(x.search("bh3")[0].label).toBe("Gaia BH3");
    expect(x.search("gaia-4")[0].label).toBe("Gaia-4b");
    expect(x.search("x")).toEqual([]);
  });
  it("explains Gaia's codes in plain words", () => {
    expect(variLabel("LPV")).toMatch(/long-period/i);
    expect(variLabel("ECL")).toMatch(/eclips/i);
    expect(variLabel("ZZZ")).toBe("ZZZ");
    expect(evolLabel(300)).toBe("main sequence");
    expect(evolLabel(600)).toBe("red giant");
    expect(evolLabel(null)).toBeNull();
    expect(evolLabel(450, 32)).toBe("giant");   // Schedar: a big star past the main sequence is a giant, not a subgiant
    expect(evolLabel(450, 2.5)).toBe("subgiant");
  });
});
