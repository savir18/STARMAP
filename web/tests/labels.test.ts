import { describe, expect, it } from "vitest";
import { LabelPlacer } from "../src/render/labels";

const measure = (t: string) => t.length * 6;

describe("label placer", () => {
  it("keeps the higher-priority label when two overlap", () => {
    const p = new LabelPlacer(800, 600, measure);
    p.add({ text: "Neptune", x: 100, y: 100, priority: 3 });
    p.add({ text: "Saturn", x: 102, y: 101, priority: 1 });
    expect(p.layout().map((l) => l.text)).toEqual(["Saturn"]);
  });
  it("tries another side before giving up", () => {
    const p = new LabelPlacer(800, 600, measure);
    p.add({ text: "Alpha", x: 100, y: 100, priority: 1 });
    p.add({ text: "Beta", x: 100, y: 112, priority: 2 });
    const out = p.layout();
    expect(out.map((l) => l.text).sort()).toEqual(["Alpha", "Beta"]);
  });
  it("never places a label under the controls", () => {
    const p = new LabelPlacer(800, 600, measure, [{ x: 0, y: 0, w: 800, h: 60 }]);
    p.add({ text: "Hidden", x: 100, y: 30, priority: 1 });
    p.add({ text: "Shown", x: 100, y: 300, priority: 1 });
    expect(p.layout().map((l) => l.text)).toEqual(["Shown"]);
  });
  it("respects a density budget", () => {
    const p = new LabelPlacer(400, 300, measure, [], 5);
    for (let i = 0; i < 50; i++) p.add({ text: `S${i}`, x: (i % 10) * 40, y: Math.floor(i / 10) * 60 + 20, priority: i });
    expect(p.layout().length).toBeLessThanOrEqual(5);
  });
  it("keeps labels on screen", () => {
    const p = new LabelPlacer(800, 600, measure);
    p.add({ text: "Edge", x: 798, y: 300, priority: 1 });
    const [l] = p.layout();
    expect(l.x + measure("Edge")).toBeLessThanOrEqual(800);
  });
});

describe("label placer obstacles", () => {
  it("keeps a label off another labelled object's dot", () => {
    const p = new LabelPlacer(800, 600, measure);
    p.add({ text: "Mars", x: 100, y: 100, priority: 2 });
    p.add({ text: "Jupiter", x: 130, y: 96, priority: 1 });
    const mars = p.layout().find((l) => l.text === "Mars")!;
    const overDot = 130 >= mars.x && 130 <= mars.x + mars.w && 96 >= mars.y && 96 <= mars.y + mars.h;
    expect(overDot).toBe(false);
  });
});
