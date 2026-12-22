// Opens the pages that use day-to-day data and checks them against whatever is in dist/data (the real files, in CI).
// Usage: node scripts/live-check.mjs http://localhost:4173 out-dir
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
import { checkPages } from "./page-checks.mjs";

const [url = "http://localhost:4173", out = "shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const results = [], check = (name, ok, detail = "") => results.push({ name, ok, detail }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = await browser.newPage();
page.on("pageerror", (e) => check("no page errors", false, String(e)));
try {
  for (const [prefix, width, height] of [["live-desktop", 1280, 800], ["live-phone", 390, 844]]) {
    await page.setViewport({ width, height });
    await page.goto(`${url}#map`, { waitUntil: "load" });
    await page.waitForFunction(() => window.starmap?.pages, { timeout: 30000 });
    await checkPages(page, { check, wait, out, prefix, url });
  }
} catch (e) { check("the check ran to the end", false, String(e)); }
await browser.close();
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  (${r.detail})` : ""}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
