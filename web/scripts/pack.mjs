// The last step for the star files of a finished build: node scripts/pack.mjs [dist]
// Writes each band smaller (src/data/pack.ts reads it back, bit for bit), and a small first band of the brightest stars, so that
// there is a sky within moments. Their names carry a fingerprint, so a browser that has one never asks for it again. The list of
// them goes into the page itself, which also asks for the first files before the program has arrived.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const root = process.argv[2] ?? "dist", data = join(root, "data"), FIRST = 5; // magnitude 5: what you see from a town
const manifest = JSON.parse(readFileSync(join(data, "manifest.json"), "utf8")), sizes = manifest.columns.map((c) => Number(/\d+$/.exec(c.dtype)[0])), row = sizes.reduce((a, b) => a + b, 0);
rmSync(join(data, "pack"), { recursive: true, force: true }); mkdirSync(join(data, "pack"));
const raw = (b) => { const f = readFileSync(join(data, b.file)); return b.file.endsWith(".json") ? Buffer.from(JSON.parse(f).data, "base64") : f; };
const shuffle = (b, n) => { const out = Buffer.alloc(b.length); let o = 0; for (const s of sizes) { for (let i = 0; i < n; i++) for (let k = 0; k < s; k++) out[o + k * n + i] = b[o + i * s + k]; o += n * s; } return out; };
const write = (b, n, gmax) => { const z = deflateSync(shuffle(b, n), { level: 9 }), pack = `pack/g${gmax}.${createHash("sha256").update(z).digest("hex").slice(0, 10)}.z`; writeFileSync(join(data, pack), z); return pack; };
/** The stars of a band that are brighter than `gmax`, as a band of their own. */
const brighter = (b, n, gmax) => {
  let o = 0; const at = manifest.columns.map((_, i) => { const a = o; o += n * sizes[i]; return a; }), g = at[manifest.columns.findIndex((c) => c.name === "g")];
  const keep = []; for (let i = 0; i < n; i++) if (b.readFloatLE(g + i * 4) < gmax) keep.push(i);
  return [Buffer.concat(sizes.flatMap((s, c) => keep.map((i) => b.subarray(at[c] + i * s, at[c] + (i + 1) * s)))), keep.length];
};
const bands = [], small = manifest.bands.reduce((a, b) => (b.gmax < a.gmax ? b : a));
if (small.gmax > FIRST) { const [b, count] = brighter(raw(small), small.count, FIRST); if (count) bands.push({ gmax: FIRST, file: "", count, bytes: count * row, pack: write(b, count, FIRST) }); }
let saved = 0; for (const b of manifest.bands) { const r = raw(b), pack = write(r, b.count, b.gmax); saved += r.length - readFileSync(join(data, pack)).length; bands.push({ ...b, pack }); }

const page = join(root, "index.html"), early = [...(bands[0].file ? [] : [`data/${bands[0].pack}`]), "data/names.json", "data/constellations.json"];
let html = readFileSync(page, "utf8").replace(/\n?  <!-- stars -->[^]*?<!-- \/stars -->/, "");
html = html.replace("</head>", `  <!-- stars -->\n${early.map((f) => `  <link rel="preload" as="fetch" fetchpriority="low" crossorigin href="./${f}" />`).join("\n")}\n  <script type="application/json" id="star-files">${JSON.stringify({ ...manifest, bands }).replace(/</g, "\\u003c")}</script><!-- /stars -->\n</head>`);
writeFileSync(page, html);
console.log(`stars: ${bands.map((b) => `${b.count} to magnitude ${b.gmax}`).join(", ")}; ${(saved / 1e6).toFixed(1)} MB less to send`);
