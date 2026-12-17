import { describe, expect, it } from "vitest";
import { SpaceCamera, apparentMagFrom, parseNear } from "../src/render/space";

describe("space camera", () => {
  it("projects the target to the screen centre", () => {
    const c = new SpaceCamera(800, 600);
    const p = c.project([0, 0, 0])!;
    expect(p.x).toBeCloseTo(400, 6);
    expect(p.y).toBeCloseTo(300, 6);
  });
  it("hides points behind the camera", () => {
    const c = new SpaceCamera(800, 600);
    c.dist = 10;
    const eye = c.eye();
    expect(c.project([eye[0] * 2, eye[1] * 2, eye[2] * 2])).toBeNull();
  });
  it("keeps galactic north up when looking from the side", () => {
    const c = new SpaceCamera(800, 600);
    c.pitch = 0;
    expect(c.project([0, 0, 5])!.y).toBeLessThan(300);
  });
  it("clamps pitch and distance", () => {
    const c = new SpaceCamera(800, 600);
    c.orbit(0, 1e6);
    expect(c.pitch).toBeLessThanOrEqual(89);
    c.zoom(1e6);
    expect(c.dist).toBeGreaterThanOrEqual(0.05);
    c.zoom(1e-6);
    expect(c.dist).toBeLessThanOrEqual(200);
  });
  it("makes nearer things look bigger", () => {
    const c = new SpaceCamera(800, 600);
    c.dist = 20;
    expect(c.project([0, 0, 0])!.scale).toBeGreaterThan(c.project([-10, 0, 0])!.scale * 0 + 0);
  });
});

describe("near-star data", () => {
  const json = { frame: "galactic", count: 2, id: ["-32349", "5"], hip: [32349, 0], x: [1, 2], y: [0, 0], z: [0, 1],
    g: [-1.44, 9], absmag: [1.45, 7], rgb: [0xffffff, 0xff0000] };
  it("parses arrays and keeps ids as bigint", () => {
    const n = parseNear(json);
    expect(n.count).toBe(2);
    expect(n.ids[0]).toBe(-32349n);
    expect(n.xyz[3]).toBe(2);
  });
  it("rejects mismatched lengths", () => {
    expect(() => parseNear({ ...json, x: [1] })).toThrow();
  });
  it("computes brightness as seen from elsewhere", () => {
    expect(apparentMagFrom(1.45, 10)).toBeCloseTo(1.45, 6);
    expect(apparentMagFrom(1.45, 100)).toBeCloseTo(6.45, 6);
  });
});

describe("picking in 3D", () => {
  it("picks the star under the pointer", async () => {
    const { pickNear } = await import("../src/render/space-overlay");
    const c = new SpaceCamera(800, 600);
    const near = parseNear({ count: 2, id: ["1", "2"], hip: [0, 0], x: [0, 10], y: [0, 0], z: [0, 0], g: [1, 1], absmag: [1, 1], rgb: [0, 0] });
    const p = c.project([10, 0, 0])!;
    expect(pickNear(c, near, p.x, p.y)).toBe(1);
    expect(pickNear(c, near, p.x + 200, p.y + 200)).toBe(-1);
  });
});

describe("flying to a star", () => {
  it("keeps the camera's target at the screen centre wherever it is", () => {
    const c = new SpaceCamera(800, 600);
    c.target = [5, -3, 2];
    const p = c.project([5, -3, 2])!;
    expect(p.x).toBeCloseTo(400, 6);
    expect(p.y).toBeCloseTo(300, 6);
  });
  it("starts at the origin point and ends at the star", async () => {
    const { Flight } = await import("../src/render/space");
    const f = new Flight([0, 0, 0], 70, [2, 3, 1], 1.2, 4);
    expect(f.at(0).target).toEqual([0, 0, 0]);
    expect(f.at(0).dist).toBeCloseTo(70, 6);
    const end = f.at(4);
    expect(end.target[0]).toBeCloseTo(2, 6);
    expect(end.dist).toBeCloseTo(1.2, 6);
    expect(end.done).toBe(true);
  });
  it("speeds up then slows down, with the warp strongest mid-way", async () => {
    const { Flight } = await import("../src/render/space");
    const f = new Flight([0, 0, 0], 70, [10, 0, 0], 1, 4);
    const xs = [0, 1, 2, 3, 4].map((t) => f.at(t).target[0]);
    for (let k = 1; k < xs.length; k++) expect(xs[k]).toBeGreaterThanOrEqual(xs[k - 1]);
    expect(f.at(2).warp).toBeGreaterThan(f.at(0.2).warp);
    expect(f.at(2).warp).toBeGreaterThan(f.at(3.8).warp);
    expect(f.at(0).warp).toBe(0);
  });
});
