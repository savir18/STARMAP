import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBand, parseManifest } from "../src/data/catalog";
import { parseNames } from "../src/data/search";
import { PRESETS, runQuery, spectralClass, starFacts } from "../src/data/query";

const dir = new URL("./fixtures/", import.meta.url);
const manifest = parseManifest(JSON.parse(readFileSync(new URL("manifest.json", dir), "utf8")));
const raw = readFileSync(new URL(manifest.bands[1].file, dir));
const cat = parseBand(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), manifest, manifest.bands[1]);
const names = parseNames(JSON.parse(readFileSync(new URL("names.json", dir), "utf8")), cat);
const idx = (hip: number) => Array.from(cat.hip).indexOf(hip);
const labels = (r: { indices: number[] }) => r.indices.map((i) => cat.hip[i]);

describe("spectral class", () => {
  it("follows temperature", () => {
    expect(spectralClass(35000)).toBe("O");
    expect(spectralClass(9800)).toBe("A");
    expect(spectralClass(5772)).toBe("G");
    expect(spectralClass(3500)).toBe("M");
    expect(spectralClass(null)).toBeNull();
  });
});

describe("star facts", () => {
  it("derives distance, temperature and absolute magnitude when trustworthy", () => {
    const f = starFacts(cat, idx(32349));
    expect(f.distLy).toBeCloseTo(8.6, 1);
    expect(f.cls).toBe("A");
    expect(f.absMag!).toBeCloseTo(1.43, 1);
  });
  it("leaves unknowns empty instead of guessing", () => {
    const f = starFacts(cat, Array.from(cat.ids).indexOf(3n));
    expect(f.distLy).toBeNull();
    expect(f.cls).toBeNull();
  });
});

describe("property search", () => {
  it("filters by brightness and sorts brightest first", () => {
    const r = runQuery(cat, { magMax: 1 }, names);
    expect(labels(r)).toEqual([32349, 27989, 91262]);
  });
  it("filters by distance", () => {
    expect(labels(runQuery(cat, { distLyMax: 30 }, names))).toEqual([32349, 91262]);
  });
  it("filters by spectral class", () => {
    expect(labels(runQuery(cat, { classes: ["M"] }, names))).toEqual([27989]);
  });
  it("finds stars coming towards us", () => {
    const r = runQuery(cat, { rv: "approaching" }, names);
    expect(labels(r)).toEqual([32349, 91262]);
  });
  it("finds fast movers and sorts by motion", () => {
    const r = runQuery(cat, { pmMin: 100 }, names, "motion");
    expect(labels(r)).toEqual([32349, 91262]);
  });
  it("can require a proper name", () => {
    expect(runQuery(cat, { named: true }, names).indices.length).toBe(3);
  });
  it("combines conditions", () => {
    expect(labels(runQuery(cat, { classes: ["A"], distLyMax: 10 }, names))).toEqual([32349]);
  });
  it("caps the list but reports the full count", () => {
    const r = runQuery(cat, {}, names, "brightness", 2);
    expect(r.indices.length).toBe(2);
    expect(r.total).toBe(cat.count);
  });
  it("has presets that run", () => {
    for (const p of PRESETS) expect(() => runQuery(cat, p.query, names, p.sort)).not.toThrow();
  });
});
