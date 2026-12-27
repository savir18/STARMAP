// Lists every file of the finished site with its size and a fingerprint, so the app can download it for offline use
// and later fetch only what changed. Runs at the end of the build: node scripts/offline-list.mjs [dist]
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "dist";
const SKIP = /^(sw\.js|offline\.json|og\.png|sitemap\.xml|404\.html|[0-9a-f]{32}\.txt|guide\/.*|.*\.map|films\/.*\.mp4|.*ATTRIBUTION\.md)$/;
const PLAIN = existsSync(join(root, "data/pack")) ? /^data\/stars_/ : /^$/; // the packed copy (scripts/pack.mjs) is the one the site opens
const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath ?? f.path, f.name).slice(join(root, "/").length).replaceAll("\\", "/")).filter((f) => !SKIP.test(f) && !PLAIN.test(f)).sort();
const read = (f) => { try { return JSON.parse(readFileSync(join(root, f), "utf8")); } catch { return null; } };
const entry = (f) => { const b = readFileSync(join(root, f)); return [f, b.length, createHash("sha1").update(b).digest("base64url").slice(0, 8)]; };

// the star tiles come in levels, each adding fainter stars; level 0 is the site itself with its brightest stars
const levels = [{ stars: Math.max(0, ...(read("data/manifest.json")?.bands ?? []).map((b) => b.count)), gmax: Math.max(0, ...(read("data/manifest.json")?.bands ?? []).map((b) => b.gmax)), files: files.filter((f) => !f.startsWith("data/tiles/")).map(entry) }];
for (const l of existsSync(join(root, "data/tiles.json")) ? read("data/tiles.json")?.levels ?? [] : []) {
  const have = new Set(files), list = (l.tiles ?? []).map((t) => `data/${t.file}`).filter((f) => have.has(f)).map(entry);
  if (list.length) levels.push({ stars: l.stars, gmax: l.gmax, files: list });
}
writeFileSync(join(root, "offline.json"), JSON.stringify({ levels }));
console.log(`offline.json: ${levels.map((l, i) => `level ${i} ${l.files.length} files ${(l.files.reduce((a, f) => a + f[1], 0) / 1e6).toFixed(1)} MB`).join(", ")}`);
