import { describe, expect, it } from "vitest";
import { layoutPlan, pyramidPiece, template, type Face, type Plan } from "../src/ui/hologram";

/** Where a point of a picture (x right, y up, from its middle) lands on the screen (y down). */
const onScreen = (p: Plan, f: Face, x: number, y: number): [number, number] => { const yy = f.out + (f.flip ? y : -y), c = Math.cos(f.turn), s = Math.sin(f.turn); return [p.cx + c * x - s * yy, p.cy + s * x + c * yy]; };
/** What someone at the near edge sees in a sheet that leans at 45 degrees up towards them (screen lying face up). */
const seen = (p: Plan, [sx, sy]: [number, number]) => ({ right: sx - p.cx, up: sy - p.cy });

describe("the hologram layout", () => {
  it("shows an upright, unmirrored picture to someone in front of the pyramid", () => {
    const p = layoutPlan("four", 1000, 800), f = p.faces[0], at = (x: number, y: number) => seen(p, onScreen(p, f, x, y));
    expect(at(0, 50).up).toBeGreaterThan(at(0, -50).up);
    expect(at(50, 0).right).toBeGreaterThan(at(-50, 0).right);
  });
  it("gives each side the view from where that person stands", () => {
    // the second picture faces the person on the left of the screen: they stand at -x, so they see the model from yaw -90
    const p = layoutPlan("four", 800, 800), f = p.faces[1], [x, y] = onScreen(p, f, 0, 0);
    expect(x).toBeLessThan(p.cx - 100); expect(y).toBeCloseTo(p.cy); expect(f.yaw).toBeCloseTo(-Math.PI / 2);
    // and with the screen face down above (turned over front to back), left is still left, near is the far edge
    const q = layoutPlan("four", 800, 800, 1, true), left = q.faces.find((k) => onScreen(q, k, 0, 0)[0] < q.cx - 100)!;
    expect(Math.cos(left.yaw)).toBeCloseTo(0); expect(Math.sin(left.yaw)).toBeCloseTo(-1);
    expect(onScreen(q, q.faces[0], 0, 0)[1]).toBeLessThan(q.cy); expect(onScreen(q, q.faces[0], 0, 50)[1]).toBeGreaterThan(onScreen(q, q.faces[0], 0, -50)[1]); // tops towards the middle
  });
  it("keeps every picture on the screen", () => {
    for (const l of ["four", "three", "one", "flat"] as const) for (const [w, h] of [[390, 844], [1280, 800], [800, 800]]) for (const above of [false, true]) {
      const p = layoutPlan(l, w, h, 1, above), a = p.size / 2;
      for (const f of p.faces) for (const [x, y] of [[-a, -a], [a, a], [a, -a], [-a, a]]) { const [sx, sy] = onScreen(p, f, x, y); expect(sx).toBeGreaterThan(-1); expect(sx).toBeLessThan(w + 1); expect(sy).toBeGreaterThan(-1); expect(sy).toBeLessThan(h + 1); }
    }
  });
});
describe("the pyramid pattern", () => {
  it("has sides that lean at 45 degrees", () => { const p = pyramidPiece(6, 1); expect(p.height).toBeCloseTo(3.54, 2); expect(p.tall).toBeCloseTo(2.5); });
  it("prints four pieces at full size, inside the sheet", () => {
    const s = template(7), [, w, , vw] = /width="([\d.]+)mm" height="([\d.]+)mm" viewBox="0 0 ([\d.]+)/.exec(s)!;
    expect(w).toBe(vw); expect(s.match(/<path d="M[^"]+z"/g)).toHaveLength(4); expect(s).toContain("5 cm");
  });
});
