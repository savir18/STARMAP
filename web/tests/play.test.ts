import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { TOURS, TourPlayer } from "../src/ui/tour";
import { StarHunt, conName, quizPool } from "../src/ui/quiz";

const names: { hip: number }[] = JSON.parse(readFileSync(new URL("../preview-data/names.json", import.meta.url), "utf8"));
const messier: { objects: { id: string }[] } = JSON.parse(readFileSync(new URL("../preview-data/messier.json", import.meta.url), "utf8"));

describe("tours", () => {
  it("only visit stars and objects the map knows by name", () => {
    const hips = new Set(names.map((n) => n.hip));
    const ids = new Set(messier.objects.map((o) => o.id));
    for (const t of TOURS) for (const s of t.steps) {
      const tg = s.target;
      if (tg && "star" in tg) expect(hips.has(tg.star), `${t.id}: HIP ${tg.star}`).toBe(true);
      if (tg && "fly" in tg && tg.fly !== "sun") expect(hips.has(tg.fly), `${t.id}: HIP ${tg.fly}`).toBe(true);
      if (tg && "dso" in tg) expect(ids.has(tg.dso), `${t.id}: ${tg.dso}`).toBe(true);
    }
  });
  it("steps forward, back, and ends after the last step", () => {
    const seen: number[] = [];
    const end = vi.fn();
    const p = new TourPlayer((_s, i) => seen.push(i), end);
    p.start("highlights"); p.toggle(); // pause auto-play
    p.next(); p.next(); p.back();
    expect(seen).toEqual([0, 1, 2, 1]);
    for (let i = 0; i < 20; i++) p.next();
    expect(end).toHaveBeenCalledOnce();
    expect(p.tour).toBeNull();
  });
  it("plays on its own when not paused", () => {
    vi.useFakeTimers();
    const seen: number[] = [];
    const p = new TourPlayer((_s, i) => seen.push(i), () => {}, 2);
    p.start("neighbours");
    vi.advanceTimersByTime(4100);
    expect(seen).toEqual([0, 1, 2]);
    p.stop();
    vi.useRealTimers();
  });
});

describe("star hunt", () => {
  const pool = [{ hip: 1, name: "A", con: "Orion" }, { hip: 2, name: "B", con: "Lyra" }, { hip: 3, name: "C", con: "Leo" }];
  it("scores a first-try find highest and builds a streak", () => {
    const q = new StarHunt(pool, 3, () => 0.5);
    const t = q.target!.hip;
    expect(q.guess(t)).toEqual({ result: "right", points: 100 });
    q.nextRound();
    const r = q.guess(q.target!.hip);
    expect(r).toEqual({ result: "right", points: 110 });
    expect(q.score).toBe(210);
  });
  it("reveals after three misses and hints cost points", () => {
    const q = new StarHunt(pool, 3, () => 0.1);
    const wrong = pool.find((p) => p.hip !== q.target!.hip)!.hip;
    q.guess(wrong); q.guess(wrong);
    expect(q.guess(wrong)).toMatchObject({ result: "wrong", reveal: true });
    q.nextRound();
    expect(q.hint()).toMatch(/It's in /);
    expect(q.guess(q.target!.hip)).toEqual({ result: "right", points: 80 });
  });
  it("ends after the set number of rounds", () => {
    const q = new StarHunt(pool, 2);
    q.nextRound(); q.nextRound();
    expect(q.done).toBe(true);
  });
  it("builds its pool from bright named stars with their constellation", () => {
    const p = quizPool([{ hip: 9, name: "Vega", bayer: "Alp Lyr", index: 0 }, { hip: 8, name: "", bayer: "Bet Lyr", index: 1 },
                        { hip: 7, name: "Faint", bayer: "Gam Lyr", index: 2 }], (i) => [0, 3, 5][i]);
    expect(p).toEqual([{ hip: 9, name: "Vega", con: "Lyra" }]);
    expect(conName("Alp UMa")).toMatch(/Ursa Major/);
  });
});

describe("star hunt pacing", () => {
  const pool = [{ hip: 1, name: "A", con: "Orion" }, { hip: 2, name: "B", con: "Lyra" }, { hip: 3, name: "C", con: "Leo" }];
  it("does not score the same find twice while waiting for the next round", () => {
    const q = new StarHunt(pool, 3, () => 0.5);
    const t = q.target!.hip;
    expect(q.guess(t).result).toBe("right");
    expect(q.guess(t).result).toBe("idle");
    expect(q.score).toBe(100);
  });
  it("ignores taps after the answer is revealed, until the next round", () => {
    const q = new StarHunt(pool, 3, () => 0.5);
    const wrong = pool.find((p) => p.hip !== q.target!.hip)!.hip;
    q.guess(wrong); q.guess(wrong); q.guess(wrong);
    expect(q.guess(q.target!.hip).result).toBe("idle");
    q.nextRound();
    expect(q.guess(q.target!.hip).result).toBe("right");
  });
  it("can reveal (skip) only once per round", () => {
    const q = new StarHunt(pool, 3, () => 0.5);
    expect(q.reveal()).toBe(true);
    expect(q.reveal()).toBe(false);
  });
});

import { LESSONS } from "../src/ui/tour";
describe("Sky school lessons", () => {
  it("are tours with a check question at the end", () => {
    expect(LESSONS.length).toBe(4);
    for (const l of LESSONS) {
      expect(l.steps.length).toBeGreaterThanOrEqual(3);
      expect(l.check).toBeDefined();
      expect(l.check!.choices[l.check!.answer]).toBeTruthy();
    }
  });
  it("say whether a lesson ended by finishing it or by leaving early", () => {
    const ends: boolean[] = [];
    const p = new TourPlayer(() => {}, (finished) => ends.push(finished));
    p.start(LESSONS[0].id);
    p.stop();
    p.start(LESSONS[0].id);
    for (let i = 0; i < LESSONS[0].steps.length; i++) p.next();
    expect(ends).toEqual([false, true]);
  });
});
