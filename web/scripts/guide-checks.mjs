// Opens the guide pages in Chrome on a desktop, a phone and a small phone: nothing cut off, every picture there, no accessibility faults.
// Then the ways in and out: links to a constellation, sharing, showing the map on another page, and the one time we ask for a star.
//   node scripts/guide-checks.mjs http://localhost:4173 [folder for screenshots]
import { createServer } from "node:http";
import { mkdirSync, readFileSync } from "node:fs";
import puppeteer from "puppeteer-core";

const [url = "http://localhost:4173", out = "shots"] = process.argv.slice(2), axe = readFileSync(new URL("../node_modules/axe-core/axe.min.js", import.meta.url), "utf8");
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), results = [], check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail && !ok ? `: ${detail}` : ""}`); };
const PAGES = ["", "constellations", "constellations/orion", "constellations/triangulum-australe", "constellations/camelopardalis", "objects", "objects/orion-nebula", "objects/milky-way-andromeda-collision", "tonight", "meteor-showers", "eclipses", "moon-phases", "brightest-stars", "nearest-stars", "blaze-star", "gaia-dr4", "black-holes", "satellites", "exoplanets", "vr", "teachers", "embed"];
for (const [w, h, name] of [[1440, 900, "desktop"], [390, 844, "phone"], [320, 568, "small phone"]]) {
  const page = await browser.newPage(), bad = []; await page.setViewport({ width: w, height: h, isMobile: w < 500, hasTouch: w < 500 }); await page.setBypassCSP(true);
  page.on("console", (m) => m.type() === "error" && bad.push(m.text())); page.on("response", (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
  for (const p of PAGES) {
    await page.goto(`${url}/guide/${p ? `${p}/` : ""}`, { waitUntil: "load" }); await page.evaluate(() => document.fonts.ready);
    const found = await page.evaluate(async () => {
      for (const i of document.images) i.loading = "eager";
      await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
      const wide = [...document.querySelectorAll("main *, header *, footer *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest(".table:not(.folds), svg, pre, thead"); });
      return { pictures: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src), sideways: document.documentElement.scrollWidth - innerWidth, wide: wide.slice(0, 3).map((e) => `${e.tagName} ${e.textContent.slice(0, 30)}`) };
    });
    if (found.pictures.length) bad.push(`${p}: no picture ${found.pictures[0]}`); if (found.sideways > 0) bad.push(`${p}: scrolls sideways by ${found.sideways}`); if (found.wide.length) bad.push(`${p}: past the edge: ${found.wide}`);
    if (w !== 320) { await page.evaluate(axe); const a = await page.evaluate(() => axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] })); for (const v of a.violations) bad.push(`${p}: ${v.id} ${v.nodes[0].target}`); }
    if (/orion$|eclipses/.test(p)) await page.screenshot({ path: `${out}/guide-${name.replace(" ", "-")}-${p.replace("/", "-")}.png`, fullPage: true });
  }
  check(`guide on a ${name}: ${PAGES.length} pages fit, with every picture and no accessibility faults`, !bad.length, bad.slice(0, 8).join(" | ")); await page.close();
}
{
  const page = await browser.newPage(), errors = []; page.on("pageerror", (e) => errors.push(String(e))); await page.setViewport({ width: 1280, height: 800 });
  await browser.defaultBrowserContext().overridePermissions(url, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"]);
  await page.goto(`${url}/guide/constellations/cygnus/`); await Promise.all([page.waitForNavigation(), page.click(".acts .main")]);
  await page.waitForFunction(() => /Cygnus/.test(document.querySelector("#details-body h2")?.textContent ?? ""), { timeout: 30000 }).catch(() => {});
  check("a constellation's page opens it in the live sky", await page.evaluate(() => /Cygnus/.test(document.querySelector("#details-body h2")?.textContent ?? "") && document.querySelector("#intro").hidden));
  await page.evaluate(() => document.querySelector("[data-share-con]").click()); await wait(400);
  check("sharing a constellation copies its page's address", (await page.evaluate(() => navigator.clipboard.readText())).endsWith("/guide/constellations/cygnus/"));
  await page.goto("about:blank"); await page.goto(`${url}/?see=ori&in=3d#planetarium`); await page.waitForFunction(() => window.starmap?.depth?.name === "Orion", { timeout: 30000 }).catch(() => {});
  check("and can show it from the side", await page.evaluate(() => window.starmap?.depth?.name === "Orion"));
  await page.goto("about:blank"); await page.goto(`${url}/#objects/m31`); await page.waitForSelector("[data-act=share]", { timeout: 30000 }); await page.evaluate(() => document.querySelector("[data-act=share]").click()); await wait(400);
  check("sharing an object copies its page's address", (await page.evaluate(() => navigator.clipboard.readText())).endsWith("/guide/objects/andromeda-galaxy/"));
  // three badges already, then one more: the question comes once things are quiet, and never again
  await page.evaluate(() => { localStorage.setItem("starmap.coached", "1"); localStorage.setItem("starmap.badges", '["night","reader","planner"]'); });
  const moon = async () => { await page.goto("about:blank"); await page.goto(`${url}/?play=moon#planetarium`); await page.waitForSelector("[data-moon-day]", { visible: true, timeout: 30000 }); await page.evaluate(() => document.querySelector('[data-moon-day="12"]').click()); await wait(300); };
  await moon(); await wait(7500);
  check("it does not ask for a star while a panel is open", await page.$eval("#askstar", (e) => e.hidden));
  await page.keyboard.press("Escape"); await page.waitForFunction(() => !document.querySelector("#askstar").hidden, { timeout: 25000 }).catch(() => {});
  check("it asks for a star once things are quiet", await page.$eval("#askstar", (e) => !e.hidden && getComputedStyle(e).display !== "none")); await page.screenshot({ path: `${out}/guide-ask.png` });
  const seen = () => page.$eval("#askstar", (e) => e.getClientRects().length > 0), aside = [];
  const turns = async (to) => { for (let k = 0; k < 60; k++) { if ((await seen()) === to) return true; await wait(500); } return false; }; // a slow machine takes its time
  for (const [what, on, off] of [["an object", () => { location.hash = "#objects/m31"; }, () => { location.hash = "#planetarium"; }], ["the Learn tab", () => document.querySelector('[data-hub="learn"]').click(), () => document.querySelector("#hub-close").click()], ["a star's card", () => window.starmap && document.querySelector("#help").click(), () => document.querySelector("#close-details").click()]]) {
    await page.evaluate(on); if (!(await turns(false))) aside.push(`stays over ${what}`); await page.evaluate(off); if (!(await turns(true))) aside.push(`does not come back after ${what}`);
  }
  check("it steps aside for whatever is opened, and comes back", !aside.length, aside.join(", "));
  await page.evaluate(() => document.querySelector("#askstar button").click()); check("Not now closes it", await page.$eval("#askstar", (e) => e.hidden));
  await page.evaluate(() => localStorage.setItem("starmap.badges", '["night","reader","planner"]')); await moon(); await page.keyboard.press("Escape"); await wait(12000);
  check("it never asks again", await page.$eval("#askstar", (e) => e.hidden));
  const other = createServer((_, res) => { res.setHeader("Content-Type", "text/html"); res.end(`<!doctype html><title>x</title><iframe src="${url}/#planetarium" width="1000" height="560" allow="fullscreen; geolocation"></iframe>`); }).listen(0); await new Promise((r) => other.on("listening", r));
  await page.goto(`http://127.0.0.1:${other.address().port}/`); await wait(1000); const inner = page.frames().find((f) => f.parentFrame());
  await inner.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 30000 }).catch(() => {}); check("the map runs inside another site's page", await inner.evaluate(() => window.starmap?.gmax > 0 && document.querySelector("#intro").hidden)); other.close();
  await page.goto(`${url}/404.html`); check("the page for a wrong address is there", /Nothing at this address/.test(await page.evaluate(() => document.body.innerText)));
  check("no errors on the way", !errors.length, errors.join(" | "));
}
await browser.close();
const n = results.filter((r) => !r).length; console.log(n ? `${n} of ${results.length} failed` : `all ${results.length} passed`); process.exit(n ? 1 : 0);
