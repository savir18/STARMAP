import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBand, parseManifest } from "../src/data/catalog";
import { bayerKey, bayerOf, constellationSpan, fold, gaiaIdFromQuery, gaiaIdPosition, parseDeepSky, searchConstellations, searchDeepSky, type Constellation } from "../src/data/find";
import { parseDso } from "../src/data/dso";
import { angSepDeg, radecToVec } from "../src/astro/vec";

const data = new URL("../public/data/", import.meta.url);
const consts: Constellation[] = JSON.parse(readFileSync(new URL("constellations.json", data), "utf8")).constellations;
const deep = parseDeepSky(JSON.parse(readFileSync(new URL("deepsky.json", data), "utf8")));
const messier = parseDso(JSON.parse(readFileSync(new URL("messier.json", data), "utf8")));

describe("search helpers", () => {
  it("folds Greek letters and accents", () => {
    expect(fold("ω Cen Cluster")).toBe("omega cen cluster");
    expect(fold("  Rigil   Kentaurus ")).toBe("rigil kentaurus");
  });

  it("turns Bayer names into the names.json form", () => {
    expect(bayerKey("Alpha Centauri", consts)).toBe("alp cen");
    expect(bayerKey("alpha cen", consts)).toBe("alp cen");
    expect(bayerKey("β Orionis", consts)).toBe("bet ori");
    expect(bayerKey("theta centauri", consts)).toBe("the cen");
    expect(bayerKey("Sirius", consts)).toBeNull();
    expect(bayerOf("Alp-1 Cen")).toBe("alp cen");
  });

  it("finds constellations by name, genitive, abbreviation and asterism", () => {
    expect(searchConstellations("Ursa Major", consts)[0].c.id).toBe("UMa");
    expect(searchConstellations("orion", consts)[0].c.id).toBe("Ori");
    expect(searchConstellations("Cygni", consts)[0].c.id).toBe("Cyg");
    expect(searchConstellations("swan", consts)[0].c.id).toBe("Cyg");
    const dipper = searchConstellations("big dipper", consts)[0];
    expect(dipper.c.id).toBe("UMa");
    expect(dipper.via).toBe("Big Dipper");
    expect(searchConstellations("southern cross", consts)[0].c.id).toBe("Cru");
    expect(constellationSpan(consts.find((c) => c.id === "Ori")!)).toBeGreaterThan(30);
  });

  it("finds clusters and nebulae beyond Messier", () => {
    const first = (q: string) => searchDeepSky(q, [messier, deep])[0]?.d;
    expect(first("Omega Centauri")?.id).toBe("NGC 5139");
    expect(first("ngc5139")?.id).toBe("NGC 5139");
    expect(first("Hyades")?.id).toBe("C 41");
    expect(first("double cluster")?.id).toMatch(/NGC 8(69|84)/);
    expect(first("47 tuc")?.id).toBe("NGC 104");
    expect(first("Horsehead")?.id).toBe("B 33");
    expect(first("pleiades")?.id).toBe("M45");
    expect(first("NGC 224")?.id).toBe("M31"); // a Messier object found by its NGC number
    expect(first("m13")?.id).toBe("M13");
  });

  it("reads Gaia ids with or without a prefix", () => {
    expect(gaiaIdFromQuery("Gaia DR4 4472832130942575872")).toBe(4472832130942575872n);
    expect(gaiaIdFromQuery("dr3 4472832130942575872")).toBe(4472832130942575872n);
    expect(gaiaIdFromQuery("4472832130942575872")).toBe(4472832130942575872n);
    expect(gaiaIdFromQuery("Vega")).toBeNull();
  });

  it("places a Gaia id on the sky from the HEALPix pixel in it", () => {
    // Barnard's Star (its Gaia DR3 id; DR4 numbers it 4472832822427129472, in the same HEALPix pixel)
    const p = gaiaIdPosition(4472832130942575872n)!;
    expect(angSepDeg(radecToVec(p.ra, p.dec), radecToVec(269.45, 4.74))).toBeLessThan(0.1);
    // and every Gaia star in the bright band sits within a pixel of where its id says
    const manifest = parseManifest(JSON.parse(readFileSync(new URL("manifest.json", data), "utf8")));
    const entry = manifest.bands[manifest.bands.length - 1];
    const buf = readFileSync(new URL(entry.file, data));
    const cat = parseBand(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), manifest, entry);
    let checked = 0, worst = 0;
    for (let i = 0; i < cat.count; i += 97) {
      if (cat.ids[i] <= 0n) continue;
      const q = gaiaIdPosition(cat.ids[i])!;
      worst = Math.max(worst, angSepDeg(radecToVec(q.ra, q.dec), radecToVec(cat.ra[i], cat.dec[i])));
      checked++;
    }
    expect(checked).toBeGreaterThan(100);
    expect(worst).toBeLessThan(0.1);
  });
});
