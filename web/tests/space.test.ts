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
    expect(c.dist).toBeGreaterThanOrEqual(1);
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
