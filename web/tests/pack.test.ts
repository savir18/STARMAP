import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { loadCatalog, parseManifest, type Manifest } from "../src/data/catalog";
import { shuffle, unshuffle } from "../src/data/pack";

const fixtures = new URL("./fixtures/", import.meta.url).pathname;
let root = "", manifest: Manifest, html = "";
/** Serves the built folder; `spoil` changes or drops an answer. */
const serve = (spoil: (path: string, b: Uint8Array) => Uint8Array | null = (_, b) => b) => {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (u: string) => { asked.push(u); const b = spoil(u, new Uint8Array(readFileSync(join(root, "data", u.slice(2))))); return b ? new Response(b as BodyInit) : new Response("", { status: 404 }); });
  return asked;
};
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "pack-")); mkdirSync(join(root, "data"));
  for (const f of readdirSync(fixtures).filter((f) => /^(manifest\.json|stars_.*\.bin)$/.test(f))) cpSync(join(fixtures, f), join(root, "data", f));
  writeFileSync(join(root, "index.html"), "<head>\n</head>");
  for (let i = 0; i < 2; i++) execFileSync("node", [new URL("../scripts/pack.mjs", import.meta.url).pathname, root]); // running it twice changes nothing
  html = readFileSync(join(root, "index.html"), "utf8");
  manifest = parseManifest(JSON.parse(/id="star-files">(.*?)<\/script>/.exec(html)![1]));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("star files made smaller", () => {
  it("come back as they were, byte for byte", () => {
    const cols = [{ dtype: "<i8" }, { dtype: "<f4" }, { dtype: "u1" }], raw = Uint8Array.from({ length: 13 * 7 }, (_, i) => (i * 37) % 251);
    expect(unshuffle(shuffle(raw, cols, 7), cols, 7)).toEqual(raw); expect(shuffle(raw, cols, 7)).not.toEqual(raw);
  });
  it("give the same stars as the plain files", async () => {
    const plain = parseManifest(JSON.parse(readFileSync(join(root, "data/manifest.json"), "utf8")));
    for (const g of [6.5, 8]) { const asked = serve(), a = await loadCatalog(".", g, manifest), b = await loadCatalog(".", g, plain); expect(a).toEqual(b); expect(asked[0]).toMatch(/pack\//); expect(asked[1]).toMatch(/stars_g/); }
  });
  it("and without the browser's own unpacker (Safari before 16.4)", async () => {
    serve(); const a = await loadCatalog(".", 8, manifest); vi.stubGlobal("DecompressionStream", undefined); delete (globalThis as { DecompressionStream?: unknown }).DecompressionStream;
    expect(await loadCatalog(".", 8, manifest)).toEqual(a);
  });
  it("fall back to the plain file when the small one is missing or cut off", async () => {
    for (const spoil of [(b: Uint8Array) => b.slice(0, 40), () => null]) { serve((u, b) => (/pack\//.test(u) ? spoil(b) : b)); expect((await loadCatalog(".", 8, manifest)).count).toBe(6); }
  });
  it("start with a band of the stars brighter than magnitude 5, which has no plain file", async () => {
    serve(); const first = manifest.bands[0], c = await loadCatalog(".", first.gmax, manifest), all = await loadCatalog(".", 6.5, manifest);
    expect(first.file).toBe(""); expect([...c.ids]).toEqual([...all.ids].filter((_, i) => all.g[i] < 5));
    serve(() => null); await expect(loadCatalog(".", first.gmax, manifest)).rejects.toThrow();
  });
  it("are asked for by the page before the program arrives, once", () => {
    expect(html.match(/rel="preload"/g)).toHaveLength(3); expect(html).toContain(`./data/${manifest.bands[0].pack}`); expect(html.match(/id="star-files"/g)).toHaveLength(1);
  });
});
