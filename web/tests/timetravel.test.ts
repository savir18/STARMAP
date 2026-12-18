import { describe, expect, it } from "vitest";
import { TimeTravel, MAX_YEARS } from "../src/astro/timetravel";

describe("time travel", () => {
  it("stops playing at the end instead of holding the slider there", () => {
    const t = new TimeTravel();
    t.play(+1);
    for (let i = 0; i < 2000; i++) t.tick(0.1);
    expect(t.years).toBe(MAX_YEARS);
    expect(t.playing).toBe(false);
  });
  it("lets the slider move after playback has ended", () => {
    const t = new TimeTravel();
    t.play(+1);
    for (let i = 0; i < 2000; i++) t.tick(0.1);
    t.setFromSlider(-50);
    expect(t.years).toBeLessThan(0);
    expect(t.sliderValue()).toBe(-50);
  });
  it("pauses playback when the slider is dragged", () => {
    const t = new TimeTravel();
    t.play(+1);
    t.tick(0.5);
    t.setFromSlider(20);
    expect(t.playing).toBe(false);
    const y = t.years;
    t.tick(1);
    expect(t.years).toBe(y);
  });
  it("moves the slider thumb at a steady pace while playing", () => {
    const t = new TimeTravel();
    t.play(+1);
    const steps: number[] = [];
    for (let i = 0; i < 5; i++) { const before = t.sliderPosition(); t.tick(0.5); steps.push(t.sliderPosition() - before); }
    for (const s of steps) expect(s).toBeCloseTo(steps[0], 6);
  });
  it("does not depend on frame rate", () => {
    const a = new TimeTravel(), b = new TimeTravel();
    a.play(+1); b.play(+1);
    for (let i = 0; i < 60; i++) a.tick(1 / 60);
    for (let i = 0; i < 30; i++) b.tick(1 / 30);
    expect(a.years).toBeCloseTo(b.years, 6);
  });
  it("plays backwards and restarts from today when started at the end", () => {
    const t = new TimeTravel();
    t.play(-1);
    t.tick(1);
    expect(t.years).toBeLessThan(0);
    t.setYears(MAX_YEARS);
    t.play(+1);
    expect(t.years).toBe(0);
  });
  it("round-trips slider values", () => {
    const t = new TimeTravel();
    for (const v of [-100, -37, -1, 0, 1, 50, 100]) {
      t.setFromSlider(v);
      expect(t.sliderValue()).toBe(v);
    }
  });
  it("reset goes back to today and stops", () => {
    const t = new TimeTravel();
    t.play(1); t.tick(1); t.reset();
    expect(t.years).toBe(0);
    expect(t.playing).toBe(false);
  });
});
