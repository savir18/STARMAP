import { describe, expect, it } from "vitest";
import { BADGE_GROUPS, BADGES, badgeState, bestStreak, Logbook, nextBadge } from "../src/ui/games";
import { GLYPHS, medalSvg } from "../src/ui/badges";
import { TOURS } from "../src/ui/tour";

const book = () => { const m = new Map<string, string>(); return new Logbook({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }); };
describe("badges", () => {
  it("each have a name, a way to earn them, a group and a picture of their own", () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(new Set(BADGES.map((b) => b.name)).size).toBe(BADGES.length);
    for (const b of BADGES) {
      expect(b.how.length, b.id).toBeGreaterThan(8);
      expect(BADGE_GROUPS.some((g) => g.id === b.group), b.id).toBe(true);
      expect(GLYPHS[b.id], b.id).toBeTruthy();
    }
    expect(new Set(BADGES.map((b) => GLYPHS[b.id])).size).toBe(BADGES.length);
    expect(Object.keys(GLYPHS).filter((id) => !BADGES.some((b) => b.id === id))).toEqual([]);
  });
  it("rare ones look different", () => {
    expect(medalSvg("collector", true)).not.toContain("#fff1c2");
    expect(medalSvg("daily", true)).toContain("#fff1c2");
  });
  it("can be drawn twice on one page", () => { // a gradient with the same id inside a hidden copy leaves the visible one blank
    const id = (s: string) => /id="([^"]+)"/.exec(s)![1];
    expect(id(medalSvg("daily", true))).not.toBe(id(medalSvg("daily", true)));
  });
  it("count towards a goal, and are earned once it is reached", () => {
    const l = book(), id = "systems10";
    for (let i = 1; i < 10; i++) expect(l.toward(id, `star ${i}`)).toBe(false);
    expect(l.toward(id, "star 1")).toBe(false); // the same star again does not count
    expect(badgeState(l, id)).toEqual({ got: false, done: 9, goal: 10 });
    expect(l.toward(id, "star 10")).toBe(true);
    l.unlock(id);
    expect(l.toward(id, "star 11")).toBe(false);
    expect(badgeState(l, id)).toEqual({ got: true, done: 10, goal: 10 });
  });
  it("the grand tour needs every tour there is", () => { expect(BADGES.find((b) => b.id === "grand-tour")!.goal![1]).toBe(TOURS.length); });
  it("point to the one that is closest to done", () => {
    const l = book();
    expect(nextBadge(l)).toBeNull();
    l.toward("systems10", "a"); l.toward("orbits", "LEO"); l.toward("orbits", "GEO"); l.toward("orbits", "MEO");
    expect(nextBadge(l)!.id).toBe("orbits");
  });
});
describe("days in a row", () => {
  it("finds the longest run, across months and years, in any order", () => {
    expect(bestStreak([])).toBe(0);
    expect(bestStreak(["20261222"])).toBe(1);
    expect(bestStreak(["20270101", "20261231", "20261230", "20261225"])).toBe(3);
    expect(bestStreak(["20280228", "20280229", "20280301"])).toBe(3);
    expect(bestStreak(["20270228", "20270301", "20270303"])).toBe(2);
    expect(bestStreak(["junk", "20261222", "20261222"])).toBe(1);
  });
});

describe("a damaged logbook", () => {
  const from = (badges: string, tallies: string) => new Logbook({ getItem: (k) => (k === "starmap.badges" ? badges : tallies), setItem: () => {} });
  it("opens whatever was saved, and keeps what is still good", () => {
    for (const junk of ["12345", "{}", "[]", "null", '"hello"', "[null]", '{"a":[1,', '{"objects":7}']) { const l = from(junk, junk); expect(l.has("first-tour")).toBe(false); expect(l.tally("objects", "m1")).toBe(1); }
    const l = from('["first-tour",7,null]', '{"objects":["m1",3]}'); expect(l.has("first-tour")).toBe(true); expect(l.counted("objects")).toBe(1);
  });
});
