// Bad internet: every data file missing, broken or never arriving, one at a time; then a slow line.
import { launch, open, PHONE, report, usable, wait } from "./lib.mjs";
const { check, note, end } = report("network"), browser = await launch();
const FILES = [["data/names.json"], ["data/constellations.json"], ["data/deepsky.json", "search"], ["data/messier.json"], ["data/milkyway.json"], ["data/tiles.json"], ["data/pack/g5"], ["data/pack/g6.5"], ["data/pack/g8"], ["data/near.json", "view:space"], ["data/tiles/L"], ["models/blackholes.json"], ["models/exoplanets.json"], ["models/starprops.json"], ["models/pleiades.json", "pleiades"], ["data/satellites.json", "satellites"], ["data/exoplanets.json", "planets"], ["data/news.json", "news"], ["data/launches.json", "news"], ["offline.json", "offline"], ["thumbs/", "view:objects"]];
const WAYS = { missing: (r) => r.respond({ status: 404, body: "not found" }), "cut off": (r) => r.respond({ status: 200, contentType: "application/json", body: '{"a":[1,2' }), "the wrong page": (r) => r.respond({ status: 200, contentType: "text/html", body: "<!doctype html><title>Sign in to WiFi</title>" }), "no connection": (r) => r.abort("internetdisconnected") };
const only = process.argv[2];
for (const [file, place] of FILES.filter(([f]) => !only || f.includes(only))) for (const [way, act] of Object.entries(WAYS)) {
  let hit = 0;
  const page = await open(browser, { viewport: PHONE, intercept: (r) => { if (r.url().includes(`/${file}`)) { hit++; return act(r); } return r.continue(); }, ready: false });
  await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 25000 }).catch(() => {});
  await wait(500);
  if (place === "search") { await page.focus("#search"); await page.keyboard.type("ngc 70"); await wait(300); }
  else if (place === "pleiades") { await page.evaluate(() => window.starmap.setView("objects")); await wait(700); await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Pleiades/.test(b.textContent) && b.querySelector("img"))?.click()); }
  else if (place?.startsWith("view:")) await page.evaluate((v) => window.starmap.setView(v), place.slice(5)); else if (place) await page.evaluate((p) => window.starmap.start(p), place);
  if (file.includes("tiles/L")) await page.evaluate(() => { window.starmap.cam.fovDeg = 12; window.starmap.setView("planetarium"); window.starmap.cam.fovDeg = 12; window.starmap.redraw(); });
  if (/starprops|names/.test(file)) await page.evaluate(() => window.starmap.select(window.starmap.search("vega")[0]?.index ?? 5, true));
  await wait(1200);
  const bad = page.errors[0] ?? await usable(page);
  check(`${file} ${way}: the rest still works`, hit > 0 && !bad, hit ? bad : "the file was never asked for");
  await page.done();
}
// nothing but the page itself: it must say so, not stay blank
{ const page = await open(browser, { viewport: PHONE, ready: false, intercept: (r) => (/\/data\//.test(r.url()) ? r.abort("internetdisconnected") : r.continue()) }); await wait(4000);
  const says = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ")); check("no star data at all: the page says so", /unavailable|could ?n.t|not load|try again/i.test(says), says.slice(0, 160)); await page.done(); }
// a slow phone on a slow line
{ const ctx = await browser.createBrowserContext(), page = await ctx.newPage(); await page.setViewport(PHONE); const c = await page.createCDPSession();
  await c.send("Network.enable"); await c.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const t = Date.now(); await page.goto((process.env.STARLOOM_URL ?? "http://localhost:4173") + "/", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => { const h = document.querySelector("#intro h1"); return h && h.getBoundingClientRect().height > 0; }, { timeout: 60000 }); const title = (Date.now() - t) / 1000; // the start-up screen; the title page comes out from under it with the first stars
  await page.waitForFunction(() => document.querySelector("#intro.booted"), { timeout: 60000 }); const sky = (Date.now() - t) / 1000;
  await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 120000 }); const stars = (Date.now() - t) / 1000;
  note(`slow 3G and a slow phone: start-up screen after ${title.toFixed(1)} s, title page and first stars after ${sky.toFixed(1)} s, all stars after ${stars.toFixed(1)} s`);
  check("title page and first stars within 10 s on a slow line", sky < 10, `${sky.toFixed(1)} s`); check("stars within 20 s on a slow line", stars < 20, `${stars.toFixed(1)} s`); await ctx.close(); }
await browser.close(); end();
