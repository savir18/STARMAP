import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { firstDark } from "../src/astro/tonight";
import { fits, recentSearches, rememberSearch, forgetSearches, THINGS } from "../src/data/things";
import { FAMOUS } from "../src/data/objects";
import { LAND_GLSL, landHeight, ROWS } from "../src/render/land";
import { SKY_PICTURES } from "../src/render/skypics";
import { repoStars, shortCount } from "../src/ui/repo";
import { LESSONS, TourPlayer, TOURS } from "../src/ui/tour";
import { stageModel } from "../src/ui/tourstage";
import { facingFrom, keepSpot, savedSpot, spotName } from "../src/ui/where";

const figures = new Set((((j) => (Array.isArray(j) ? j : j.constellations)) (JSON.parse(readFileSync("preview-data/constellations.json", "utf8"))) as { id: string }[]).map((c) => c.id));
const store = new Map<string, string>();
beforeEach(() => { store.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }); });
afterEach(() => vi.unstubAllGlobals());

describe("what a tour shows", () => {
  const steps = [...TOURS, ...LESSONS].flatMap((t) => t.steps.map((s) => ({ t: t.id, ...s })));
  it("every stop has a real model or something to look at on the sky", () => {
    for (const s of steps) {
      if (s.model) { const m = stageModel(s.model); expect(m, `${s.t}: ${s.title}`).not.toBeNull(); expect(m!.facts.length).toBeGreaterThan(0); }
      if (s.figure) expect(figures.has(s.figure), `${s.t}: ${s.figure}`).toBe(true);
      if (s.view === "planetarium") expect(!!(s.model || s.figure || s.path || s.cast), `${s.t}: ${s.title}`).toBe(true);
    }
  });
  it("points a model at the place its object really has", () => {
    const sep = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]);
    for (const s of steps) if (s.model && s.target && "look" in s.target) { const f = FAMOUS.find((o) => o.id === s.model); if (f?.sky) expect(sep(f.sky, s.target.look), s.title).toBeLessThan(0.3); }
  });
  it("has its pictures for VR and for the sky", () => {
    for (const t of TOURS) for (const s of t.steps) if (s.model && !(s.target && "fly" in s.target && s.target.fly === "sun")) expect(existsSync(`public/sky/vr/${s.model}.webp`), s.model).toBe(true);
    for (const p of SKY_PICTURES) expect(existsSync(`public/sky/${p.file}.webp`), p.file).toBe(true);
    for (const f of ["milkyway-4k.webp", "milkyway-2k.webp", "m57-big.webp"]) expect(existsSync(`public/sky/${f}`)).toBe(true);
  });
  it("jumps to any stop", () => {
    const seen: number[] = [], p = new TourPlayer((_, i) => seen.push(i), () => {}); p.manual = true;
    p.start("deep"); p.go(4); p.go(4); p.go(99); p.go(-1); p.back();
    expect(seen).toEqual([0, 4, 3]); p.stop();
  });
});

describe("the land in Tonight", () => {
  it("closes round the horizon, stays low, and is the same in the shader", () => {
    expect(landHeight(360)).toBeCloseTo(landHeight(0), 6); expect(landHeight(-90)).toBeCloseTo(landHeight(270), 6);
    for (let a = 0; a < 360; a += 1) { expect(landHeight(a)).toBeGreaterThanOrEqual(0); expect(landHeight(a)).toBeLessThan(5); }
    const js = LAND_GLSL.replace(/float (row\d)\(float a\)/g, "function $1(a)").replace(/\bsin\(/g, "Math.sin(");
    const rows = new Function(`${js}; return [row0, row1, row2];`)() as ((a: number) => number)[];
    for (const deg of [0, 37, 180, 301]) expect(Math.max(0, ...rows.map((r) => r((deg * Math.PI) / 180)))).toBeCloseTo(landHeight(deg), 6);
    expect(ROWS.every((r) => r.waves.every(([, n]) => Number.isInteger(n)))).toBe(true);
  });
});

describe("tonight, from where you are", () => {
  it("waits for dark by day, and not at night", () => {
    const d = firstDark(12.92, 79.13, new Date("2026-12-24T06:00:00Z"))!; // half past eleven in the morning in Vellore
    expect(d.getTime()).toBeGreaterThan(Date.parse("2026-12-24T12:40:00Z")); expect(d.getTime()).toBeLessThan(Date.parse("2026-12-24T13:40:00Z"));
    expect(firstDark(12.92, 79.13, new Date("2026-12-24T17:00:00Z"))).toBeNull();
    expect(firstDark(78, 16, new Date("2026-06-21T12:00:00Z"))).toBeNull(); // the midnight sun: nothing to wait for
  });
  it("names the place by the nearest city", () => {
    const c = [{ name: "Vellore", lat: 12.9165, lon: 79.1325 }, { name: "Delhi", lat: 28.6139, lon: 77.209 }];
    expect(spotName({ lat: 12.97, lon: 79.16 }, c)).toBe("Vellore"); expect(spotName({ lat: 13.6, lon: 79.4 }, c)).toBe("near Vellore"); expect(spotName({ lat: -23.44, lon: -46.6 }, c)).toBe("23.4°S 46.6°W");
  });
  it("keeps the position roughly, and only on this device", () => {
    expect(savedSpot()).toBeNull(); expect(keepSpot({ lat: 12.916517, lon: 79.132499 })).toEqual({ lat: 12.92, lon: 79.13 }); expect(savedSpot()).toEqual({ lat: 12.92, lon: 79.13 });
    store.set("starmap.gps", '{"lat":999,"lon":0}'); expect(savedSpot()).toBeNull(); store.set("starmap.gps", "{oops"); expect(savedSpot()).toBeNull();
  });
  it("reads which way you face, with the phone held up or lying in the hand", () => {
    const near = (a: number, b: number) => expect(Math.abs(((a - b + 540) % 360) - 180)).toBeLessThan(1);
    near(facingFrom(0, 90, 0, 0), 0); near(facingFrom(270, 90, 0, 0), 90); near(facingFrom(180, 60, 0, 0), 180); // upright
    near(facingFrom(0, 5, 0, 0), 0); near(facingFrom(90, 5, 0, 0), 270); // flat: where its top edge points
  });
});

describe("one search for everything", () => {
  it("finds things by name, by part, and by other words", () => {
    expect(fits("tonight's sky", "Tonight's sky")).toBe(0); expect(fits("holo", "Hologram")).toBe(1); expect(fits("maker", "Make a constellation", "draw maker")).not.toBeNull();
    const top = (q: string) => THINGS.map((t) => ({ t, s: fits(q, t.label, t.words) })).filter((x) => x.s !== null).sort((a, b) => a.s! - b.s!)[0]?.t.go;
    expect(top("vr headset")).toBe("vr"); expect(top("iss")).toBe("page:satellites"); expect(top("night vision")).toBe("toggle:red"); expect(top("gps")).toBe("gps"); expect(top("exoplanets")).toBe("page:planets"); expect(top("quiz")).toBeDefined(); expect(top("zzz")).toBeUndefined(); expect(top("a")).toBeUndefined();
  });
  it("finds the name in the reader's own language", () => { expect(fits("खेल", "Games", "", "खेल")).toBe(0); });
  it("remembers the last five, newest first", () => {
    for (const s of ["Vega", "Sirius", "Vega", "M31", "Hologram", "Games", "Rigel"]) rememberSearch(s);
    expect(recentSearches()).toEqual(["Rigel", "Games", "Hologram", "M31", "Vega"]); forgetSearches(); expect(recentSearches()).toEqual([]);
    store.set("starmap.recent", '{"a":1}'); expect(recentSearches()).toEqual([]);
  });
});

describe("the star count", () => {
  const answer = (o: unknown, ok = true) => vi.fn(async () => ({ ok, json: async () => o }) as Response);
  it("asks GitHub, then keeps the answer for half an hour", async () => {
    const ask = answer({ stargazers_count: 12 });
    expect(await repoStars(1e12, ask)).toBe(12); expect(await repoStars(1e12 + 60e3, ask)).toBe(12); expect(ask).toHaveBeenCalledTimes(1);
    expect(await repoStars(1e12 + 31 * 60e3, answer({ stargazers_count: 15 }))).toBe(15);
  });
  it("shows the last number, or none, when GitHub doesn't answer", async () => {
    expect(await repoStars(1e12, answer({}, false))).toBeNull(); expect(await repoStars(1e12, answer({ stargazers_count: "lots" }))).toBeNull();
    store.set("starmap.stars", '{"n":7,"at":1}'); expect(await repoStars(1e12, vi.fn(async () => { throw new Error("offline"); }))).toBe(7);
  });
  it("writes big numbers short", () => { expect([0, 999, 1000, 1250, 45_300, 130_000].map(shortCount)).toEqual(["0", "999", "1k", "1.2k", "45.3k", "130k"]); });
});
