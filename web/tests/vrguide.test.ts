import { describe, expect, it } from "vitest";
import { VrGuide } from "../src/ui/vrguide";
import { gazeMenu, MENU_BELOW, smoothing } from "../src/ui/phonevr";

describe("a tour in VR", () => {
  const stops = [{ title: "Orion", text: "The hunter." }, { title: "Sirius", text: "The brightest." }];
  it("waits for the person to look, tells the stop, pauses, and moves on", () => {
    const said: string[] = []; let end: (() => void) | undefined;
    const g = new VrGuide("Highlights", stops, (t, e) => { said.push(t); end = e; }, 0);
    g.tick(1000, 60, false); expect(g.phase).toBe("find");
    g.tick(1200, 5, false); expect(g.phase).toBe("find"); // only just looked
    g.tick(1600, 5, false); expect(g.phase).toBe("talk"); expect(said.at(-1)).toBe("Orion. The hunter.");
    g.tick(9000, 90, false); expect(g.phase).toBe("talk"); // may look away while listening
    end!(); g.tick(9100, 0, false); g.tick(11000, 0, false); expect(g.i).toBe(0);
    g.tick(11700, 0, false); expect(g.i).toBe(1); expect(said.at(-1)).toBe("Next: Sirius.");
    g.tick(12500, 1, true); expect(said.at(-1)).toContain("below your horizon");
    end!(); g.tick(12600, 0, false); g.tick(15200, 0, false);
    expect(g.phase).toBe("done"); expect(g.stop).toBeNull();
    const n = said.length; g.tick(16000, 0, false); g.next(17000); expect(said.length).toBe(n); // says goodbye once
  });
  it("a late end of an old story does not skip the next stop", () => {
    const ends: (() => void)[] = []; const g = new VrGuide("T", stops, (_, e) => { if (e) ends.push(e); }, 0);
    g.tick(600, 0, false); g.next(700); ends[0](); expect(g.phase).toBe("find");
  });
});
describe("the look-down menu", () => {
  const items = [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }];
  it("lays the items out in front of the person, below the horizon", () => {
    const m = gazeMenu(items, 100);
    expect(m.map((x) => x.id)).toEqual(["a", "b", "c"]);
    for (const x of m) expect(x.lat).toBeLessThan(MENU_BELOW);
    expect(m[1].lon).toBeCloseTo(100); expect(m[0].lon).toBeGreaterThan(m[2].lon); // lon grows to the left
  });
  it("does not overlap in a row", () => { const m = gazeMenu(items, 0); expect(Math.abs(m[0].lon - m[1].lon) * Math.cos((m[0].lat * Math.PI) / 180)).toBeGreaterThan(15); });
});
describe("head smoothing", () => {
  it("is steady when still and quick when turning", () => {
    expect(smoothing(0.02)).toBeLessThan(0.25); expect(smoothing(8)).toBeGreaterThan(0.9); expect(smoothing(1)).toBeGreaterThan(smoothing(0.3));
  });
});
