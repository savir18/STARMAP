import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dazzled, parseBand, parseManifest } from "../src/data/catalog";

const dir = new URL("./fixtures/", import.meta.url);
const manifest = parseManifest(JSON.parse(readFileSync(new URL("manifest.json", dir), "utf8")));
function band(gmax: number) {
  const entry = manifest.bands.find((b) => b.gmax === gmax)!;
  const buf = readFileSync(new URL(entry.file, dir));
  return parseBand(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), manifest, entry);
}

describe("catalogue", () => {
  it("reads the manifest", () => {
    expect(manifest.refEpoch).toBe(2017.5);
    expect(manifest.release).toBe("gaiadr4");
    expect(manifest.bands.map((b) => b.gmax)).toEqual([6.5, 8]);
  });
  it("keeps a 64-bit Gaia id exact", () => {
    expect(Array.from(band(8).ids)).toContain(6917528997577384320n);
  });
  it("reads columns brightest first", () => {
    const c = band(8);
    expect(c.count).toBe(6);
    expect(c.ids[0]).toBe(-32349n);
    expect(c.ra[0]).toBeCloseTo(101.287155, 9);
    expect(c.g[0]).toBeCloseTo(-1.46, 5);
    expect(c.hip[0]).toBe(32349);
  });
  it("keeps NaN as NaN", () => {
    const c = band(8);
    const i = Array.from(c.ids).indexOf(3n);
    expect(Number.isNaN(c.bpRp[i])).toBe(true);
    expect(c.flags[i] & 1).toBe(0);
    expect(c.rgb[i]).toBe(0xffffff);
  });
  it("does not trust Gaia for the brightest stars: Hipparcos where it is good, else unknown", () => {
    expect(dazzled(2.2, 12)).toBe(true); expect(dazzled(2.2, 60)).toBe(false); expect(dazzled(5, 12)).toBe(false); expect(dazzled(-1.4, NaN)).toBe(false);
    const c = band(8); expect(c.plx[0]).toBeGreaterThan(300); // Sirius
    const m = parseManifest(JSON.parse(readFileSync(new URL("../public/data/manifest.json", import.meta.url), "utf8"))), b = m.bands[0], buf = readFileSync(new URL(`../public/data/${b.file}`, import.meta.url));
    const all = parseBand(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, m, b), at = (hip: number) => all.plx[all.hip.indexOf(hip)];
    expect(at(25930)).toBeNaN(); // Mintaka
    expect(3261.56 / at(11767)).toBeCloseTo(432.6, 0); expect(3261.56 / at(14576)).toBeCloseTo(89.9, 0); // Polaris, Algol
    expect(1000 / at(91262) * 3.26156).toBeCloseTo(25, 0); // Vega
  });
  it("only loads stars inside the band", () => {
    const c = band(6.5);
    expect(Math.max(...c.g)).toBeLessThan(6.5);
  });
  it("rejects a file of the wrong size", () => {
    const entry = manifest.bands[0];
    expect(() => parseBand(new ArrayBuffer(10), manifest, entry)).toThrow(/size/);
  });
});

describe("base64 band files", () => {
  it("decodes a band shipped as base64 JSON", async () => {
    const { decodeBase64Band } = await import("../src/data/catalog");
    const entry = manifest.bands[1];
    const raw = readFileSync(new URL(entry.file, dir));
    const decoded = decodeBase64Band({ data: raw.toString("base64") });
    const c = parseBand(decoded, manifest, entry);
    expect(Array.from(c.ids)).toContain(6917528997577384320n);
  });
});

describe("band choice", () => {
  it("picks the deeper band only when the manifest has one", async () => {
    const { deeperBand } = await import("../src/data/catalog");
    expect(deeperBand(manifest, 6.5)?.gmax).toBe(8);
    expect(deeperBand(manifest, 8)).toBeNull();
  });
});
