// Writes the guide pages, the sitemap and the "page not found" page into the finished site. Runs at the end of the build:
//   node scripts/guide.mjs [dist]
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runnerImport } from "vite";

const dist = process.argv[2] ?? "dist", now = new Date(), today = now.toISOString().slice(0, 10);
const { guide, sitemap } = (await runnerImport("./scripts/guide/pages.ts")).module;
const { render, WRITTEN } = (await runnerImport("./scripts/guide/page.ts")).module;
const assets = readdirSync(join(dist, "assets")), font = (start) => { const f = assets.find((x) => x.startsWith(start) && x.endsWith(".woff2")); if (!f) throw new Error(`no font ${start}`); return f; };
const css = { fonts: { unbounded: font("unbounded-latin-wght-normal"), geist: font("geist-latin-wght-normal"), mono: font("dm-mono-latin-400-normal") }, hash: createHash("sha1").update(readFileSync(join(dist, "guide/guide.css"))).digest("hex").slice(0, 8) };
const { pages } = guide(now);
for (const p of pages) { const dir = join(dist, "guide", p.path); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "index.html"), render(p, css, today)); }
writeFileSync(join(dist, "sitemap.xml"), sitemap(pages, today, WRITTEN));
console.log(`guide: ${pages.length} pages`);
