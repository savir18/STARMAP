import { beforeEach, describe, expect, it } from "vitest";
import { type Host, type Step, Trail } from "../src/ui/trail";

// A stand-in for the browser's history: a list of entries, and "go" that answers later, as the real one does.
class Hist implements Host {
  list: { state: unknown; url: string }[] = [{ state: null, url: "" }]; at = 0; waiting: number[] = [];
  state() { return this.list[this.at].state; }
  push(state: unknown, url: string) { this.list = [...this.list.slice(0, this.at + 1), { state, url }]; this.at++; }
  replace(state: unknown, url: string) { this.list[this.at] = { state, url }; }
  go(n: number) { this.waiting.push(n); }
}
const TITLE: Step = { d: 0, hash: "", key: "" }, MAP: Step = { d: 1, hash: "#map", key: "" }, TON: Step = { d: 1, hash: "#tonight", key: "" };
const DISC: Step = { d: 2, hash: "#discover", key: "" }, LEARN: Step = { d: 2, hash: "#learn", key: "" }, SAT: Step = { d: 3, hash: "#satellites", key: "" };
let h: Hist, now: Step, t: Trail;
const move = (s: Step) => { now = s; t.settle(); };
/** The browser finishes the waiting "go"s, or the visitor presses Back or Forward. */
const travel = (n?: number) => { for (const k of n === undefined ? h.waiting.splice(0) : [n]) { h.at += k; t.popped(h.state()); } };
beforeEach(() => { h = new Hist(); now = TITLE; t = new Trail(h, () => now, (s) => { now = s; }); t.settle(); });
const urls = () => h.list.slice(0, h.at + 1).map((x) => x.url);

describe("the trail of places", () => {
  it("adds a step for each level down", () => {
    move(MAP); move(DISC); move(SAT);
    expect(urls()).toEqual(["", "#map", "#discover", "#satellites"]);
  });
  it("Back goes up one level at a time and never skips one", () => {
    move(MAP); move(DISC); move(SAT);
    travel(-1); expect(now).toEqual(DISC);
    travel(-1); expect(now).toEqual(MAP);
    travel(-1); expect(now).toEqual(TITLE);
  });
  it("changing between places side by side does not pile up steps", () => {
    move(MAP); move(TON); move(MAP); move(DISC); move(LEARN);
    expect(urls()).toEqual(["", "#map", "#learn"]);
  });
  it("closing a page takes its step away again", () => {
    move(MAP); move(DISC); move(SAT); move(DISC); travel();
    expect(h.at).toBe(2); expect(now).toEqual(DISC); expect(h.waiting).toEqual([]);
    travel(-1); expect(now).toEqual(MAP);
  });
  it("closing two levels at once goes back two, and the address follows", () => {
    move(MAP); move(DISC); move(SAT); move(TON); travel();
    expect(h.at).toBe(1); expect(h.list[1].url).toBe("#tonight");
  });
  it("a link to somewhere else can be followed back", () => {
    const M31: Step = { d: 2, hash: "#objects/m31", key: "" };
    move({ d: 1, hash: "#objects", key: "" }); move(M31); t.jump(); move(MAP);
    expect(urls()).toEqual(["", "#objects", "#objects/m31", "#map"]);
    travel(-1); expect(now).toEqual(M31);
  });
  it("a tool open over a place is a step with the same address", () => {
    move(MAP); move({ d: 5, hash: "#map", key: "tour" });
    expect(urls()).toEqual(["", "#map", "#map"]);
    travel(-1); expect(now).toEqual(MAP);
  });
  it("moves made while the browser is still going back are not lost", () => {
    move(MAP); move(DISC); move(MAP); now = LEARN; t.settle(); travel();
    expect(urls()).toEqual(["", "#map", "#learn"]);
  });
  it("a link that lands deep has nothing below it: closing changes the address in place", () => {
    h = new Hist(); now = SAT; t = new Trail(h, () => now, (s) => { now = s; }); t.settle();
    move(MAP); expect(h.waiting).toEqual([]); expect(urls()).toEqual(["#map"]);
  });
  it("picks its steps up again after a reload", () => {
    move(MAP); move(DISC); move(SAT);
    const again = new Trail(h, () => now, (s) => { now = s; }); again.settle(); expect(h.at).toBe(3);
    now = DISC; again.settle(); expect(h.waiting).toEqual([-1]);
  });
  it("leaves windows with a step of their own alone", () => {
    move(MAP); h.push({ inside: true }, "#map"); h.at--; const before = now; t.popped(h.state()); expect(now).toEqual(before);
  });
  it("when something refuses to close, the step comes back", () => {
    const stay: Step = { d: 5, hash: "#map", key: "maker" };
    t = new Trail(h, () => now, () => { now = stay; }); move(MAP); move(stay);
    travel(-1); expect(now).toEqual(stay); expect(h.at).toBe(2);
  });
  it("a browser that answers late never carries the visitor off the site", () => {
    for (let k = 0; k < 6; k++) { // open and close quickly, with a browser that has not answered yet
      move(MAP); move(SAT); move(MAP); const first = t.away; t.unstick(first); move(SAT); move(MAP);
      t.unstick(first); // the alarm set for the first request must not cut the second one short
      let at = h.at; for (const n of h.waiting) { at += n; expect(at).toBeGreaterThanOrEqual(0); }
      travel(); expect(now).toEqual(MAP); expect(h.list[h.at].url).toBe("#map");
    }
    expect(h.at).toBeLessThanOrEqual(3);
  });
  it("a late answer does not close what was opened since", () => {
    move(MAP); move(SAT); move(MAP); t.unstick(t.away); move(DISC); travel(); expect(now).toEqual(DISC); expect(h.list[h.at].url).toBe("#discover");
    travel(-1); expect(now).toEqual(MAP);
  });
});
