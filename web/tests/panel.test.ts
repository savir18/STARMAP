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
    expect(html).toContain("Distance</button></dt><dd>unknown");
  });
  it("names Sirius and links SIMBAD by HIP", () => {
    const i = Array.from(cat.hip).indexOf(32349);
    const html = detailsHtml(i, cat, names, extra);
    expect(html).toContain("<h2>Sirius</h2>");
    expect(html).toContain("Ident=HIP+32349");
    expect(html).toContain("8.6 light-years");
  });
  it("escapes names", () => {
    const evil = parseNames([{ hip: 32349, name: "<img src=x>", bayer: "" }], cat);
    expect(detailsHtml(Array.from(cat.hip).indexOf(32349), cat, evil, extra)).not.toContain("<img");
  });
});

describe("solar system panel", () => {
  it("describes the Moon with its phase and altitude", async () => {
    const { bodyHtml } = await import("../src/ui/panel");
    const html = bodyHtml({ name: "Moon", ra: 346.7, dec: -3.3, mag: -9.8, phase: 0.44, distAu: 0.0026 }, { alt: 40.2, az: 200 });
    expect(html).toContain("<h2>Moon</h2>");
    expect(html).toContain("44% lit");
    expect(html).toContain("389,000 km");
    expect(html).toContain("40.2°");
  });
  it("gives planets a distance in AU and minutes of light", async () => {
    const { bodyHtml } = await import("../src/ui/panel");
    const html = bodyHtml({ name: "Jupiter", ra: 149, dec: 13, mag: -2.3, phase: 0.99, distAu: 4.803 }, null);
    expect(html).toContain("4.80 AU");
    expect(html).toContain("40 light-minutes");
  });
});

describe("nearby star panel", () => {
  it("gives distance, brightness and luminosity", async () => {
    const { nearHtml } = await import("../src/ui/panel");
    const { parseNear } = await import("../src/render/space");
    const near = parseNear({ count: 1, id: ["-32349"], hip: [32349], x: [-1.2], y: [-2.3], z: [-0.4],
      g: [-1.44], absmag: [1.45], rgb: [0xccd9ff] });
    const html = nearHtml(0, near, "Sirius");
    expect(html).toContain("<h2>Sirius</h2>");
    expect(html).toContain("light-years");
    expect(html).toContain("1.45");
    expect(html).toMatch(/about 2\d times the Sun/);
    expect(html).not.toContain("NaN");
  });
});

describe("tonight panel", () => {
  it("lists sunset, darkness, the Moon and visible planets", async () => {
    const { tonightHtml } = await import("../src/ui/panel");
    const { tonight } = await import("../src/astro/tonight");
    const t = tonight(12.9165, 79.1325, new Date("2026-12-16T12:00:00+05:30"));
    const fmt = (d: Date) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(11, 16);
    const html = tonightHtml(t, "Vellore", fmt);
    expect(html).toContain("Sunset");
    expect(html).toContain("Dark sky");
    expect(html).toContain(t.moon.phaseName);
    for (const p of t.planets.filter((x) => x.visible)) expect(html).toContain(p.name);
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("null");
  });
});

describe("deep-sky panel", () => {
  it("describes a Messier object", async () => {
    const { dsoHtml } = await import("../src/ui/panel");
    const html = dsoHtml({ id: "M42", name: "Orion Nebula", ngc: "NGC 1976", kind: "nebula (star-forming region)", mag: 4, size: "66x60", sizeArcmin: 66, ra: 83.85, dec: -5.45 }, { alt: 50, az: 120 });
    expect(html).toContain("<h2>Orion Nebula</h2>");
    expect(html).toContain("M42 · NGC 1976");
    expect(html).toContain("66x60′");
    expect(html).toContain("50.0°");
  });
});

describe("help panel", () => {
  it("lists the keyboard shortcuts and how to share a view", async () => {
    const { helpHtml } = await import("../src/ui/panel");
    const html = helpHtml();
    for (const k of ["/", "1", "4", "Space", "Esc", "#tonight"]) expect(html).toContain(k);
  });
});

describe("external links", () => {
  it("open in a new tab normally, but not inside a sandboxed preview frame", async () => {
    const { extLink } = await import("../src/ui/panel");
    expect(extLink("https://x.test/", "X", false)).toContain('target="_blank"');
    expect(extLink("https://x.test/", "X", true)).not.toContain("target=");
  });
  it("look up Gaia-only stars in SIMBAD by position", async () => {
    const { simbadUrl } = await import("../src/ui/panel");
    expect(simbadUrl({ hip: 32349 })).toBe("https://simbad.cds.unistra.fr/simbad/sim-id?Ident=HIP+32349");
    expect(simbadUrl({ ra: 10.5, dec: -5.25 })).toBe("https://simbad.cds.unistra.fr/simbad/sim-coo?Coord=10.500000+-5.250000&CooFrame=ICRS&Radius=10&Radius.unit=arcsec");
    expect(simbadUrl({ id: "M42" })).toBe("https://simbad.cds.unistra.fr/simbad/sim-id?Ident=M42");
  });
});
