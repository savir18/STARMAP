// Makes sure web/public/data exists: uses real exported data if present, else the preview data.
import { cpSync, existsSync } from "node:fs";
const dst = new URL("../public/data/", import.meta.url);
if (!existsSync(new URL("manifest.json", dst))) {
  cpSync(new URL("../preview-data/", import.meta.url), dst, { recursive: true });
  console.log("Using preview star data (web/preview-data). Run `starmap-data all` for Gaia data.");
}
