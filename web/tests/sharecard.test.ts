import { describe, expect, it } from "vitest";
import { cardFileName, wrapLines, type ShareCard } from "../src/ui/sharecard";

const mono = (s: string) => s.length * 10; // every letter 10 px wide

describe("share cards", () => {
  it("wraps text to the width without splitting words", () => {
    expect(wrapLines("the light left Vega in 1999", 120, mono)).toEqual(["the light", "left Vega in", "1999"]);
    expect(wrapLines("", 100, mono)).toEqual([]);
  });
  it("cuts off with an ellipsis past the line limit", () => {
    const out = wrapLines("one two three four five six seven eight", 100, mono, 2);
    expect(out).toHaveLength(2);
    expect(out[1].endsWith("…")).toBe(true);
    expect(mono(out[1])).toBeLessThanOrEqual(100);
  });
  it("breaks a single word that is too long for the line", () => {
    const out = wrapLines("Supercalifragilistic", 100, mono);
    expect(out.every((l) => mono(l) <= 100)).toBe(true);
    expect(out.join("")).toBe("Supercalifragilistic");
  });
  it("names the file after the card", () => {
    const c: ShareCard = { kind: "birthday", kicker: "My birthday star", title: "Arcturus", lines: [] };
    expect(cardFileName(c)).toBe("starloom-birthday-arcturus.png");
    expect(cardFileName({ ...c, title: "Ω Cen / “the big one”!" })).toBe("starloom-birthday-cen-the-big-one.png");
    expect(cardFileName({ ...c, title: "" })).toBe("starloom-birthday.png");
  });
});

import { figureShape } from "../src/ui/sharecard";
describe("constellation shape for the card", () => {
  it("fits the figure inside the square, keeping its proportions and lines", () => {
    // a 2:1 rectangle near RA 0 (wraps through 360) and the equator
    const s = figureShape([[[359, 0], [1, 0], [1, 1], [359, 1], [359, 0]]]);
    expect(s.pts).toHaveLength(4); // the repeated corner is merged
    expect(s.edges).toEqual([[0, 1], [1, 2], [2, 3], [3, 0]]);
    for (const [x, y] of s.pts) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1); }
    const xs = s.pts.map((p) => p[0]), ys = s.pts.map((p) => p[1]);
    expect((Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys))).toBeCloseTo(2, 1);
    // east is left on a sky chart: RA 1 is left of RA 359
    expect(s.pts[1][0]).toBeLessThan(s.pts[0][0]);
    // north is up
    expect(s.pts[2][1]).toBeLessThan(s.pts[1][1]);
  });
  it("copes with a single short line", () => {
    const s = figureShape([[[10, 10], [10.5, 10]]]);
    expect(s.pts).toHaveLength(2);
    expect(s.pts.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
  });
});
