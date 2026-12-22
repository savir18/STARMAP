import { beforeEach, describe, expect, it } from "vitest";
import { cleanProgress, mergeProgress, readProgress, sameProgress, writeProgress, type Progress } from "../src/account/progress";

class Mem { m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }
let store: Mem;
beforeEach(() => { store = new Mem(); });
const P = (p: Partial<Progress>): Progress => ({ badges: [], tallies: {}, mine: [], huntBest: 0, ...p });

describe("progress that follows an account", () => {
  it("joins two devices without losing anything", () => {
    const m = mergeProgress(P({ badges: ["a", "b"], tallies: { x: ["1"] }, mine: ["Kite~1"], huntBest: 40 }), P({ badges: ["b", "c"], tallies: { x: ["2"], y: ["3"] }, mine: ["Kite~1", "Boat~2"], huntBest: 90 }));
    expect(m.badges.sort()).toEqual(["a", "b", "c"]);
    expect(m.tallies.x.sort()).toEqual(["1", "2"]); expect(m.tallies.y).toEqual(["3"]);
    expect(m.mine).toEqual(["Kite~1", "Boat~2"]); expect(m.huntBest).toBe(90);
  });
  it("gives the same answer whichever way round, and twice over", () => {
    const a = P({ badges: ["a"], huntBest: 3 }), b = P({ badges: ["b"], mine: ["m"] });
    expect(sameProgress(mergeProgress(a, b), mergeProgress(b, a))).toBe(true);
    const m = mergeProgress(a, b); expect(sameProgress(mergeProgress(m, b), m)).toBe(true);
  });
  it("reads and writes the browser's own copy", () => {
    const p = P({ badges: ["a"], tallies: { t: ["1"] }, mine: ["m"], huntBest: 7 });
    writeProgress(store, p);
    expect(sameProgress(readProgress(store), p)).toBe(true);
  });
  it("survives damaged or hostile data", () => {
    store.setItem("starmap.badges", "{oops"); store.setItem("starmap.huntBest", "NaN");
    expect(readProgress(store)).toEqual(P({}));
    expect(cleanProgress({ badges: ["ok", 5, "x".repeat(500)], tallies: { a: "no", b: ["1", null] }, mine: "?", huntBest: -4 })).toEqual(P({ badges: ["ok"], tallies: { b: ["1"] } }));
    expect(cleanProgress(null)).toEqual(P({}));
    expect(cleanProgress({ mine: Array.from({ length: 80 }, (_, i) => `f${i}`) }).mine).toHaveLength(20);
  });
  it("never includes the birthday, the class name or the place", () => {
    store.setItem("starmap.birthday", "2005-01-01"); store.setItem("starmap.className", "7B"); store.setItem("starmap.settings", '{"city":"1,2"}');
    expect(JSON.stringify(readProgress(store))).not.toMatch(/2005|7B|1,2/);
  });
});

import { authMessage } from "../src/account/account";
describe("sign-in messages", () => {
  it("stays quiet when someone closes the window, and explains the rest", () => {
    expect(authMessage("auth/popup-closed-by-user")).toBeNull();
    expect(authMessage("auth/popup-blocked")).toMatch(/pop-ups/);
    expect(authMessage("auth/network-request-failed")).toMatch(/still saved/);
    expect(authMessage("auth/anything-else")).toMatch(/didn't work/);
  });
});
describe("deleting a constellation while signed in", () => {
  it("stays deleted, while one made elsewhere still arrives", () => {
    const base = P({ mine: ["A", "B"] }), here = P({ mine: ["A"] }), cloud = P({ mine: ["A", "B", "C"] });
    expect(mergeProgress(cloud, here, base).mine).toEqual(["A", "C"]);
  });
});
