import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBand, parseManifest } from "../src/data/catalog";
import { parseNames } from "../src/data/search";
import { detailsHtml } from "../src/ui/panel";

const dir = new URL("./fixtures/", import.meta.url);
const manifest = parseManifest(JSON.parse(readFileSync(new URL("manifest.json", dir), "utf8")));
const raw = readFileSync(new URL(manifest.bands[1].file, dir));
const cat = parseBand(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), manifest, manifest.bands[1]);
const names = parseNames(JSON.parse(readFileSync(new URL("names.json", dir), "utf8")), cat);
const extra = { ra: 0, dec: 0, epochLabel: "now" };

describe("details panel", () => {
  it("shows the exact 64-bit Gaia id", () => {
    const i = Array.from(cat.ids).indexOf(6917528997577384320n);
    expect(detailsHtml(i, cat, names, extra)).toContain("6917528997577384320");
  });
  it("never prints NaN", () => {
    for (let i = 0; i < cat.count; i++) expect(detailsHtml(i, cat, names, extra)).not.toMatch(/NaN/);
  });
  it("marks unreliable colour and hides an untrustworthy distance", () => {
    const i = Array.from(cat.ids).indexOf(3n);
    const html = detailsHtml(i, cat, names, extra);
    expect(html).toContain("unreliable");
    expect(html).toContain("Distance</dt><dd>unknown");
  });
  it("names Sirius and links SIMBAD by HIP", () => {
    const i = Array.from(cat.hip).indexOf(32349);
    const html = detailsHtml(i, cat, names, extra);
    expect(html).toContain("<h2>Sirius</h2>");
    expect(html).toContain("HIP%2032349");
    expect(html).toContain("8.6 light-years");
  });
  it("escapes names", () => {
    const evil = parseNames([{ hip: 32349, name: "<img src=x>", bayer: "" }], cat);
    expect(detailsHtml(Array.from(cat.hip).indexOf(32349), cat, evil, extra)).not.toContain("<img");
  });
});
