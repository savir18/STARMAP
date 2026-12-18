import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBand, parseManifest } from "../src/data/catalog";
import { parseNames, search, starLabel } from "../src/data/search";

const dir = new URL("./fixtures/", import.meta.url);
const manifest = parseManifest(JSON.parse(readFileSync(new URL("manifest.json", dir), "utf8")));
const entry = manifest.bands[1];
const raw = readFileSync(new URL(entry.file, dir));
const cat = parseBand(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), manifest, entry);
const names = parseNames(JSON.parse(readFileSync(new URL("names.json", dir), "utf8")), cat);
const sirius = Array.from(cat.hip).indexOf(32349);

describe("search", () => {
  for (const q of ["sirius", "Sir", "  SIRIUS ", "alp cma", "HIP 32349", "hip32349", "101.287 -16.716", "6h45m09s -16d42m58s", "06 45 08.9 -16 42 58"]) {
    it(`finds Sirius for "${q}"`, () => {
      expect(search(q, cat, names)[0]?.index).toBe(sirius);
    });
  }
  it("finds a Gaia id beyond 2^53 exactly", () => {
    const i = Array.from(cat.ids).indexOf(6917528997577384320n);
    expect(search("6917528997577384320", cat, names)[0]?.index).toBe(i);
    expect(search("6917528997577384321", cat, names)).toEqual([]);
  });
  it("finds coordinates across RA 0", () => {
    const i = Array.from(cat.ids).indexOf(3n);
    expect(search("0.02 -0.5", cat, names)[0]?.index).toBe(i);
  });
  it("ignores accents", () => {
    const n2 = parseNames([{ hip: 32349, name: "Sírius", bayer: "" }], cat);
    expect(search("sirius", cat, n2)[0]?.index).toBe(sirius);
  });
  it("returns nothing for empty or unknown", () => {
    expect(search("", cat, names)).toEqual([]);
    expect(search("notastar", cat, names)).toEqual([]);
  });
  it("labels stars", () => {
    expect(starLabel(sirius, cat, names)).toBe("Sirius");
    expect(starLabel(Array.from(cat.ids).indexOf(3n), cat, names)).toBe("Gaia DR4 3");
  });
});
