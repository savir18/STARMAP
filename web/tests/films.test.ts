import { describe, expect, it } from "vitest";
import { existsSync, statSync } from "node:fs";
import { clock, FILMS, hdUrl, TOUR_FILMS } from "../src/ui/films";
import { filmUrl, pictureUrl, VIDEO_MB, videoUrl } from "../src/data/uhd-files";
import { FAMOUS } from "../src/data/objects";
import { TOURS } from "../src/ui/tour";
import { bestFormat, fileName, resolved, videoSeconds } from "../src/ui/uhd";
import { isUhd, photoWidth, pixelRatio, setUhd } from "../src/render/quality";
import es from "../src/i18n/es.json";

describe("films", () => {
  const all = [...FILMS, ...TOUR_FILMS];
  it("each has a poster in the repo, a size for both downloads and its own address", () => {
    for (const f of all) {
      expect(existsSync(`public/films/${f.id}.webp`), f.id).toBe(true);
      expect(f.seconds, f.id).toBeGreaterThan(20);
      expect(f.mb.hd, f.id).toBeGreaterThan(3); expect(f.mb.uhd, f.id).toBeGreaterThan(f.mb.hd);
      expect(f.mb.uhd, "GitHub takes files up to 100 MB").toBeLessThan(100);
    }
    expect(new Set(all.flatMap((f) => [hdUrl(f.id), filmUrl(f.id)])).size).toBe(2 * all.length);
  });
  it("the tour films are the site's tours", () => { for (const f of TOUR_FILMS) expect(TOURS.find((t) => `tour-${t.id}` === f.id)).toMatchObject({ title: f.title, blurb: f.say }); });
  it("says everything in the other languages too", () => {
    for (const f of all) for (const s of [f.title, f.say, f.real]) if (s) expect(Object.keys(es)).toContain(s);
  });
  it("shows a length as minutes and seconds", () => { expect(clock(40)).toBe("0:40"); expect(clock(125)).toBe("2:05"); });
});

describe("4K objects", () => {
  it("every object has a picture, and a video unless it is the supernova", () => {
    for (const f of FAMOUS) { expect(pictureUrl(f.id)).toMatch(/^https:.*-4k\.jpg$/); expect(!!videoUrl(f.id), f.id).toBe(f.id !== "sim-supernova"); }
    for (const id of Object.keys(VIDEO_MB)) expect(FAMOUS.some((f) => f.id === id), id).toBe(true);
  });
  it("the cards have sharp pictures", () => { for (const f of FAMOUS) expect(statSync(`public/thumbs/${f.id}.webp`).size, f.id).toBeGreaterThan(1500); });
  it("a video is one turn, or a whole simulation within reason", () => {
    expect(videoSeconds({})).toBe(12);
    expect(videoSeconds({ timeline: { duration: 24, seek: () => ({ time: "", caption: "" }) } })).toBe(24);
    expect(videoSeconds({ timeline: { duration: 300, seek: () => ({ time: "", caption: "" }) } })).toBe(40);
    expect(fileName("sim-supernova", "mp4")).toBe("starloom-sim-supernova-4k.mp4");
  });
  it("takes the largest size the device can encode, and says so when there is none", async () => {
    expect(await bestFormat(async () => true)).toEqual({ codec: "avc", width: 3840, height: 2160 });
    expect(await bestFormat(async (c, o) => c === "vp9" && o.height <= 1440)).toEqual({ codec: "vp9", width: 2560, height: 1440 });
    expect(await bestFormat(async () => { throw new Error("no"); })).toBeNull();
  });
  it("gives galaxies stars, inside the galaxy, and leaves everything else alone", async () => {
    const m51 = await FAMOUS.find((f) => f.id === "m51")!.scene(), more = resolved(m51, 500), c = more.clouds.at(-1)!;
    expect(more.clouds.length).toBe(m51.clouds.length + 1);
    for (let i = 0; i < 500; i++) expect(Math.hypot(c.pos[3 * i], c.pos[3 * i + 1], c.pos[3 * i + 2])).toBeLessThan(1.2 * m51.volume!.radius);
    const crab = await FAMOUS.find((f) => f.id === "m1")!.scene(); expect(resolved(crab)).toBe(crab);
  });
});

describe("4K quality", () => {
  it("draws at least 3840 pixels along the longer side, on any screen", () => {
    setUhd(true);
    expect(pixelRatio(2, 1920, 1080)).toBe(2); expect(pixelRatio(2, 1280, 720)).toBe(3); expect(pixelRatio(2, 412, 915)).toBe(4); expect(isUhd()).toBe(true); expect(photoWidth()).toBe(3840);
    setUhd(false);
    expect(pixelRatio(2, 1280, 720)).toBeLessThanOrEqual(2);
  });
});
