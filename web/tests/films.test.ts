import { describe, expect, it } from "vitest";
import { clock, FILMS, hdUrl, uhdUrl } from "../src/ui/films";
import es from "../src/i18n/es.json";
import { existsSync } from "node:fs";

describe("films", () => {
  it("each has a poster in the repo, a size for both downloads and its own address", () => {
    for (const f of FILMS) {
      expect(existsSync(`public/films/${f.id}.webp`), f.id).toBe(true);
      expect(f.mb.hd).toBeGreaterThan(3); expect(f.mb.uhd).toBeGreaterThan(f.mb.hd);
      expect(f.mb.uhd, "GitHub takes files up to 100 MB").toBeLessThan(100);
    }
    expect(new Set(FILMS.flatMap((f) => [hdUrl(f.id), uhdUrl(f.id)])).size).toBe(2 * FILMS.length);
  });
  it("says everything in the other languages too", () => {
    for (const f of FILMS) for (const s of [f.title, f.say, f.real]) expect(Object.keys(es)).toContain(s);
  });
  it("shows a length as minutes and seconds", () => { expect(clock(40)).toBe("0:40"); expect(clock(125)).toBe("2:05"); });
});
