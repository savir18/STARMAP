// Makes sure web/public/data exists: uses real exported data if present, else the preview data.
// Gaia exports carry only star files, so the shared extras (names, constellations, Messier) come
// from preview-data whenever they are missing.
import { cpSync, existsSync } from "node:fs";
const dst = new URL("../public/data/", import.meta.url);
const src = new URL("../preview-data/", import.meta.url);
if (!existsSync(new URL("manifest.json", dst))) {
  cpSync(src, dst, { recursive: true });
  console.log("Using preview star data (web/preview-data). Run `starmap-data all` for Gaia data.");
} else {
  for (const f of ["names.json", "constellations.json", "messier.json"]) {
    if (!existsSync(new URL(f, dst))) cpSync(new URL(f, src), new URL(f, dst));
  }
}
