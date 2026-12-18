import { describe, expect, it } from "vitest";
import { easeInOut, Slew, Glide } from "../src/render/motion";

describe("easeInOut", () => {
  it("starts slow, ends slow, hits the ends", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
    expect(easeInOut(0.1)).toBeLessThan(0.1);
    expect(easeInOut(0.9)).toBeGreaterThan(0.9);
  });
});

describe("Slew", () => {
  it("moves the view along the short way round and lands exactly", () => {
    const s = new Slew({ lon: 350, lat: 0 }, { lon: 10, lat: 0 }, 60, 30, 1000, 0);
    const mid = s.at(500);
    expect(mid.centre.lon === 0 || Math.abs(mid.centre.lon - 360) < 1e-6 || Math.abs(mid.centre.lon) < 1e-6).toBe(true);
    expect(mid.fov).toBeGreaterThan(30);
    expect(mid.fov).toBeLessThan(60);
    const end = s.at(1000);
    expect(end.done).toBe(true);
    expect(end.centre.lon).toBeCloseTo(10);
    expect(end.fov).toBeCloseTo(30);
  });
  it("passes over a pole without wild swings", () => {
    const s = new Slew({ lon: 0, lat: 80 }, { lon: 180, lat: 80 }, 60, 60, 1000, 0);
    expect(s.at(500).centre.lat).toBeCloseTo(90, 0);
  });
  it("is instant when asked for no time (reduced motion)", () => {
    const s = new Slew({ lon: 0, lat: 0 }, { lon: 90, lat: 10 }, 60, 60, 0, 0);
    expect(s.at(0).done).toBe(true);
  });
});

describe("Glide (drag fling)", () => {
  it("keeps moving after release and slows to a stop", () => {
    const g = new Glide();
    g.track(10, 0, 0); g.track(10, 0, 16); g.track(10, 0, 32);
    g.release(32);
    const first = g.step(16);
    expect(first.dx).toBeGreaterThan(0);
    let total = first.dx;
    for (let i = 0; i < 200; i++) total += g.step(16).dx;
    expect(g.active).toBe(false);
    expect(total).toBeGreaterThan(20);
    expect(total).toBeLessThan(400);
  });
  it("does not fling after a pause before release", () => {
    const g = new Glide();
    g.track(10, 0, 0); g.track(10, 0, 16);
    g.release(300);
    expect(g.active).toBe(false);
  });
});
