// Shared by the stress tests: a browser, pages that record their own errors, and a tidy list of results.
import puppeteer from "puppeteer-core";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

export const URL_ = process.env.STARLOOM_URL ?? "http://localhost:4173";
export const OUT = process.env.STRESS_OUT ?? "stress-out";
mkdirSync(OUT, { recursive: true });
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const PHONE = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
export const DESKTOP = { width: 1280, height: 800 };
/** Every place `start()` can open. */
export const PLACES = ["discover", "learn", "games", "badges", "moon", "worlds", "listen", "offline", "calendar", "meteors", "birthday", "teach", "maker", "depth", "scale", "satellites", "planets", "news", "films", "hologram", "hunt", "con", "compare", "light", "daily", "lessons"];
export const VIEWS = ["map", "planetarium", "horizon", "space", "objects"];

export async function launch(extra = []) {
  const executablePath = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => p && existsSync(p));
  return puppeteer.launch({ executablePath, protocolTimeout: 240000, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required", "--js-flags=--expose-gc", ...extra] });
}
// Requests the test machine may not be allowed to make, and the browser's own notes about them.
const NOISE = /wikipedia|wikimedia|Failed to load resource|net::ERR|GPU stall|GL Driver|swiftshader|Service ?Worker/i;
/** Opens the site in a clean profile. `page.errors` fills with anything the page throws or logs as an error. */
export async function open(browser, { viewport = DESKTOP, at = "/#map", before, storage, ready = true, sw = false, intercept } = {}) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(`threw: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !NOISE.test(m.text())) page.errors.push(`logged: ${m.text().slice(0, 200)}`); });
  page.on("dialog", (d) => d.dismiss().catch(() => {}));
  await page.setViewport(viewport);
  if (!sw) await page.evaluateOnNewDocument(() => { try { Object.defineProperty(navigator, "serviceWorker", { value: undefined }); } catch { /* fixed */ } });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem("starmap.welcomed", "1"); } catch { /* none */ } });
  if (storage) await page.evaluateOnNewDocument((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
  if (before) await page.evaluateOnNewDocument(before);
  if (intercept) { await page.setRequestInterception(true); page.on("request", (r) => { Promise.resolve(intercept(r)).catch(() => {}); }); }
  await page.goto(URL_ + at, { waitUntil: "domcontentloaded" });
  if (ready) { await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 60000 }); await wait(800); }
  page.done = () => ctx.close();
  return page;
}
/** The user can still get about: nothing covers the main bar, and its first button brings the map back. */
export async function usable(page) {
  for (let i = 0; i < 6; i++) { await page.keyboard.press("Escape").catch(() => {}); await wait(120); }
  await wait(350);
  await page.evaluate(() => { const b = document.querySelector("#view-btn"); if (b?.getClientRects().length && getComputedStyle(b).visibility !== "hidden") b.click(); }); await wait(300); // on a phone the views are in a list
  const box = await page.evaluate(() => {
    const vis = (e) => e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
    const b = [...document.querySelectorAll('.rail [role="tab"]')].find(vis);
    if (!b) return { why: "no bar on the screen" };
    const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
    return b.contains(top) ? { x, y } : { why: `the bar is covered by ${top?.id || top?.className || top?.tagName}` };
  });
  if (box.why) return box.why;
  await page.mouse.click(box.x, box.y); await wait(900);
  return page.evaluate(() => (location.hash === "#map" && window.starmap.starsDrawn > 0 ? "" : `pressing Sky map left ${location.hash}, ${window.starmap.starsDrawn} stars`));
}
export function report(name) {
  const rows = [];
  return {
    rows,
    check(what, ok, detail = "") { rows.push({ what, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || !detail ? "" : `  (${detail})`}`); return !!ok; },
    note(text) { rows.push({ note: text }); console.log(`      ${text}`); },
    end() {
      const bad = rows.filter((r) => r.ok === false).length, good = rows.filter((r) => r.ok).length;
      writeFileSync(`${OUT}/${name}.json`, JSON.stringify(rows, null, 1));
      console.log(`${name}: ${good} passed, ${bad} failed`);
      process.exitCode = bad ? 1 : 0;
    },
  };
}
export function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
