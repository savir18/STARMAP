// Headless check: loads the built site, exercises the UI, saves screenshots, fails on console errors.
// Usage: node scripts/shots.mjs http://localhost:4173 out-dir
import puppeteer from "puppeteer-core";
import { mkdirSync, readFileSync } from "node:fs";
import { checkPages } from "./page-checks.mjs";
import { checkExtras } from "./extra-checks.mjs";
import { checkTours } from "./tour-checks.mjs";
import { checkFirst, checkNav } from "./nav-checks.mjs";

const [url = "http://localhost:4173", out = "shots"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const errors = [];
const page = await browser.newPage();
{ // something still sliding can be over a button for a moment on a slow machine: a person would wait for it too
  // on a phone the views are under one button, Layers and Time step aside for a card, and a card's facts are folded
  const press = async (q, o) => {
    if (await page.evaluate((q) => {
      const seen = (e) => !!e?.getClientRects().length, tap = (s) => { const e = document.querySelector(s); if (seen(e)) e.click(); }, e = document.querySelector(q);
      if (innerWidth > 720 || (seen(e) && !e.closest("#details"))) return false;
      const panel = document.querySelector(".pop:not([hidden], .hub)"), mine = e?.getAttribute("aria-expanded") === "true"; if (e?.closest(".tools")) tap("#coach button:last-child"); if (e?.closest(".tools") && panel) { panel.querySelector(".pop-x").click(); if (mine) return true; }
      if (e?.closest("#views")) tap("#view-btn"); else if (e?.closest(".lp-card")) tap("#start-more"); else if (e?.closest(".tools")) tap("#close-details"); else if (e?.closest("#details:not(.open)") && q !== "#close-details") tap("#details .fold-more");
      return false;
    }, q).catch(() => false)) return;
    return click(q, o);
  }, click = page.click.bind(page);
  page.click = async (...a) => { for (let k = 0; ; k++) try { return await press(...a); } catch (e) { if (k > 11 || !/covered/.test(e.message)) throw new Error(`${a[0]}: ${e.message}`); await new Promise((r) => setTimeout(r, 250)); } };
}
// Requests to Wikipedia may be blocked where this runs; those are not the site's errors.
page.on("console", (m) => { if (m.type() === "error" && !/wikipedia\.org|wikimedia\.org|api\.github\.com/.test(m.location()?.url ?? "")) errors.push(m.text()); });
page.on("error", (e) => console.error("the page crashed:", e.message));
page.on("pageerror", (e) => errors.push(String(e)));
// the one request for a star comes by the clock, so it would turn up at a different place on every run: guide-checks.mjs tests it
await page.evaluateOnNewDocument(() => { try { localStorage.setItem("starmap.asked", "1"); } catch { /* no storage on this page */ } });
// nothing may lead off the site: every link that ever appears is noted, and so is every new tab
await page.evaluateOnNewDocument(() => {
  window.leads = new Set(JSON.parse(sessionStorage.getItem("leads") ?? "[]"));
  const look = () => { for (const a of document.querySelectorAll("a[href]")) if (!/^(blob|data):/.test(a.href) && !a.classList.contains("by-star") && (new URL(a.href).origin !== location.origin || a.target)) { window.leads.add(a.outerHTML.slice(0, 160)); sessionStorage.setItem("leads", JSON.stringify([...window.leads])); } };
  new MutationObserver(look).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["href", "target"] });
});
const tabs = []; browser.on("targetcreated", (t) => { if (t.type() === "page") tabs.push(t.url()); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); };

async function run(width, height, prefix) {
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  // the title screen keeps the sky moving, so wait for "load" and the data, not for network quiet
  await page.goto(url, { waitUntil: "load" });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem("starmap.welcomed", "1"); });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector("#status")?.textContent === "", { timeout: 20000 });
  await wait(700);
  // title screen first
  const introUp = await page.$eval("#intro", (e) => !e.hidden);
  check(`${prefix}: title screen shows first`, introUp);
  await page.waitForFunction(() => /READY/.test(document.querySelector(".intro-status")?.textContent ?? ""), { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector("#intro")?.classList.contains("booted"), { timeout: 20000 }).catch(() => {});
  await wait(600);
  const introStatus = await page.$eval(".intro-status", (e) => e.textContent);
  check(`${prefix}: title screen says the data is ready`, /READY/.test(introStatus ?? ""), introStatus);
  const launchFocused = await page.evaluate(() => document.activeElement?.dataset?.intro === "launch");
  check(`${prefix}: launch button has focus`, launchFocused);
  await page.screenshot({ path: `${out}/${prefix}-0-intro.png` });
  // the space calendar and the Play section on the title page
  await page.waitForFunction(() => document.querySelectorAll("#lp-cal-list .cal-item").length > 0, { timeout: 15000 }).catch(() => {});
  const lpCal = await page.$$eval("#lp-cal-list .cal-item", (l) => l.length);
  check(`${prefix}: title page has the space calendar`, lpCal === 4, `${lpCal} events`);
  await page.evaluate(() => document.querySelector('[data-cal="eclipse"]').click());
  await wait(200);
  const ecl = await page.$$eval("#lp-cal-list .cal-item", (l) => l.every((x) => x.classList.contains("cal-eclipse")) && l.length > 0);
  check(`${prefix}: calendar filters to eclipses`, ecl);
  await page.evaluate(() => document.querySelector('[data-cal="all"]').click());
  check(`${prefix}: title page lists the three tabs and a row of badges`, await page.evaluate(() => document.querySelectorAll(".lp-col").length === 3 && document.querySelectorAll("#lp-medal-row .medal").length === 8));
  check(`${prefix}: the app can be installed (manifest with PNG icons)`, await page.evaluate(async () => { const m = await fetch("manifest.webmanifest").then((r) => r.json()); return m.icons.some((i) => i.sizes === "512x512") && m.display === "standalone"; }));
  await page.keyboard.press("Escape");
  await wait(600);
  check(`${prefix}: Escape closes the title screen`, await page.$eval("#intro", (e) => e.hidden));
  await page.click(".brand");
  await wait(300);
  check(`${prefix}: the logo brings the title screen back`, await page.$eval("#intro", (e) => !e.hidden));
  await page.click("[data-intro=objects]");
  await wait(700);
  check(`${prefix}: "Objects in 3D" on the title screen opens Objects`, await page.evaluate(() => document.body.classList.contains("mode-objects") && location.hash === "#objects"));
  await page.goto(url, { waitUntil: "load" });
  await page.waitForSelector("#intro.booted");
  await wait(700);
  await page.click("#intro-skip");
  await page.click("[data-intro=launch]");
  await page.goto(url, { waitUntil: "networkidle0" });
  await page.waitForFunction(() => document.querySelector("#status")?.textContent === "", { timeout: 20000 });
  await wait(500);
  check(`${prefix}: "go straight to the map" skips it next time`, await page.$eval("#intro", (e) => e.hidden));
  const view = await page.evaluate(() => location.hash);
  if (view === "#objects") { await page.goto(`${url}#map`, { waitUntil: "networkidle0" }); await wait(500); }
  await page.screenshot({ path: `${out}/${prefix}-1-map.png` });

  await page.click("#search");
  await page.type("#search", "sirius");
  await wait(200);
  const firstHit = await page.$eval("#results li", (li) => li.textContent);
  check(`${prefix}: search finds Sirius`, /Sirius/.test(firstHit ?? ""), firstHit);
  await page.keyboard.press("Enter");
  await wait(400);
  const title = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: details open for Sirius`, title === "Sirius", title);
  const depict = await page.$eval("#details-media .depict-label", (e) => e.textContent).catch(() => null);
  check(`${prefix}: Sirius shown as a white main-sequence star`, /main-sequence/.test(depict ?? ""), depict);
  await page.screenshot({ path: `${out}/${prefix}-2-sirius.png` });

  await page.click('[data-view="planetarium"]');
  await wait(400);
  await page.screenshot({ path: `${out}/${prefix}-3-planetarium.png` });

  await page.click("#close-details").catch(() => {});
  await page.click("#find");
  await page.waitForSelector('.finder:not([hidden]) [data-preset="0"]', { visible: true, timeout: 3000 }).catch(async () => {
    console.log("finder state:", await page.evaluate(() => [document.querySelector(".finder")?.hidden, document.body.className]));
  });
  await page.click('[data-preset="0"]');
  await wait(400);
  const count = await page.$eval(".finder .count", (e) => e.textContent);
  const first = await page.$eval(".finder .results li span", (e) => e.textContent).catch(() => null);
  check(`${prefix}: find nearest stars`, /match/.test(count ?? "") && !!first, `${count}; first ${first}`);
  await page.screenshot({ path: `${out}/${prefix}-3a-finder.png` });
  await page.click(".finder .results li button");
  await wait(400);
  const pickedResult = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: picking a result opens it`, pickedResult === first, pickedResult);
  await page.click(".finder .close");

  await page.click("#search", { count: 3 });
  await page.type("#search", "jupiter");
  await wait(200);
  await page.keyboard.press("Enter");
  await wait(400);
  const planet = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: search finds Jupiter`, planet === "Jupiter", planet);
  await page.screenshot({ path: `${out}/${prefix}-3b-jupiter.png` });

  await page.click("#search", { count: 3 });
  await page.type("#search", "M42");
  await wait(200);
  await page.keyboard.press("Enter");
  await wait(400);
  const neb = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: search finds the Orion Nebula (M42)`, neb === "Orion Nebula", neb);
  await page.screenshot({ path: `${out}/${prefix}-3c-m42.png` });

  // constellations, star patterns, Bayer names, NGC objects and Gaia ids
  for (const [q, want, label] of [
    ["Ursa Major", "Ursa Major", "a constellation"],
    ["big dipper", "Ursa Major", "a star pattern (Big Dipper)"],
    ["alpha centauri", "Rigil Kentaurus", "a Bayer name (alpha Centauri)"],
    ["Omega Centauri", "Omega Centauri", "a cluster beyond Messier (Omega Centauri)"],
    ["NGC 7000", "North America Nebula", "an NGC number"],
    ["Gaia DR4 4472832822427129472", "HIP 87937", "a Gaia DR4 id (Barnard's Star)"],
  ]) {
    await page.click("#search", { count: 3 });
    await page.type("#search", q);
    await wait(500);
    await page.keyboard.press("Enter");
    await page.waitForFunction((w) => document.querySelector("#details h2")?.textContent === w, { timeout: 12000 }, want).catch(() => {});
    const got = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
    check(`${prefix}: search finds ${label}`, got === want, got);
  }
  await page.screenshot({ path: `${out}/${prefix}-3d-search-gaia.png` });

  await page.click('[data-view="horizon"]');
  await page.click("#close-details").catch(() => {});
  await page.click("#place-btn");
  check(`${prefix}: place chip opens where-and-when`, await page.$eval("#placepanel", (e) => !e.hidden));
  await page.click("#tonight");
  await page.keyboard.press("Escape");
  await wait(500);
  await page.screenshot({ path: `${out}/${prefix}-4-tonight.png` });
  await page.click("#whatsup");
  await wait(600);
  const wu = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: what's up tonight`, /^Tonight from Vellore/.test(wu ?? ""), wu);
  await page.screenshot({ path: `${out}/${prefix}-4b-whatsup.png` });

  await page.click("#close-details").catch(() => {});
  await page.evaluate(() => document.querySelector('.rail [data-toggle="red"]').click());
  await wait(300);
  const red = await page.evaluate(() => document.body.classList.contains("red"));
  check(`${prefix}: red light on`, red);
  await page.screenshot({ path: `${out}/${prefix}-5-red.png` });
  await page.reload({ waitUntil: "networkidle0" });
  await wait(500);
  check(`${prefix}: red light remembered after reload`, await page.evaluate(() => document.body.classList.contains("red")));
  await page.evaluate(() => document.querySelector('.rail [data-toggle="red"]').click());

  await page.click("#layers-btn");
  const layersOpen = await page.$eval("#layers", (e) => !e.hidden);
  check(`${prefix}: layers panel opens`, layersOpen);
  await page.screenshot({ path: `${out}/${prefix}-5b-layers.png` });
  await page.click("#layers-btn");

  await page.click('[data-view="map"]');
  await page.evaluate(() => {
    const r = document.querySelector("#travel");
    r.value = "100"; r.dispatchEvent(new Event("input"));
  });
  await wait(400);
  const label = await page.$eval("#travel-label", (e) => e.textContent);
  check(`${prefix}: time travel label`, /\+100,000 yr/.test(label ?? ""), label);
  const arcturus = await page.evaluate(() => window.starmap.starScreen("Arcturus"));
  if (arcturus) {
    await page.mouse.click(arcturus.x, arcturus.y);
    await wait(300);
  }
  const moved = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: clicking a star after time travel finds it where it moved`, moved === "Arcturus", `${moved}`);
  await page.screenshot({ path: `${out}/${prefix}-6-future.png` });
  const timeBtnText = await page.$eval("#time-btn", (b) => b.title);
  check(`${prefix}: time travel shows on its button`, /100,000/.test(timeBtnText ?? ""), timeBtnText);
  await page.click("#close-details").catch(() => {});
  await page.click("#time-btn");
  await page.click("#travel-reset");
  // regression: after playing to the end, the slider must still move by hand
  await page.select("#speed", "30");
  await page.click("#play");
  await page.waitForFunction(() => /100,000/.test(document.querySelector("#travel-label").textContent), { timeout: 15000 }).catch(() => {});
  await wait(300);
  const box = await page.$eval("#travel", (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await page.mouse.click(box.x + box.w * 0.25, box.y + box.h / 2);
  await wait(300);
  const afterDrag = await page.$eval("#travel-label", (e) => e.textContent);
  check(`${prefix}: slider moves by hand after playing to the end`, /−/.test(afterDrag ?? ""), afterDrag);
  await page.click("#travel-reset");
  await page.click("#time-btn");

  // click picking: click where Sirius is drawn
  await page.click('[data-view="planetarium"]');
  await page.click("#close-details").catch(() => {});
  await page.evaluate(() => window.starmap.cam.lookAtRaDec(101.287, -16.716));
  await wait(300);
  await page.mouse.click(width / 2, height / 2);
  await wait(300);
  const picked = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: clicking a star selects it`, picked === "Sirius", picked);
  const locTitle = await page.$eval("#locator .loc-text b", (e) => e.textContent).catch(() => null);
  check(`${prefix}: locator names where the view points`, /(Canis Major|Big Dog|Great Dog)/i.test(locTitle ?? ""), locTitle);

  await page.evaluate(() => { window.starmap.cam.fovDeg = 15; window.starmap.redraw(); });
  await page.waitForFunction(() => window.starmap.gmax > 8, { timeout: 15000 }).catch(() => {});
  const gmax = await page.evaluate(() => window.starmap.gmax);
  await wait(400);
  const still = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: zooming in loads fainter stars and keeps the selection`, gmax > 8 && still === "Sirius", `gmax ${gmax}, ${still}`);
  await page.screenshot({ path: `${out}/${prefix}-7-deep.png` });
  // the deepest Gaia tiles (12 <= G < 13) arrive when zoomed in close, if the data has them
  const hasL3 = await page.evaluate(async () => {
    const j = await fetch("data/tiles.json").then((r) => r.json()).catch(() => null);
    return !!j?.levels?.some((l) => l.level === 3);
  });
  if (hasL3) {
    await page.evaluate(() => { window.starmap.cam.lookAtRaDec(305.5, 40.3); window.starmap.cam.fovDeg = 2; window.starmap.redraw(); });
    await page.waitForFunction(() => window.starmap.gmax >= 13, { timeout: 20000 }).catch(() => {});
    await wait(800);
    const deep = await page.evaluate(() => ({ gmax: window.starmap.gmax, drawn: window.starmap.starsDrawn }));
    check(`${prefix}: zooming in close loads Gaia stars to G 13`, deep.gmax >= 13, JSON.stringify(deep));
    await page.screenshot({ path: `${out}/${prefix}-7b-deepest.png` });
    await page.evaluate(() => { window.starmap.cam.lookAtRaDec(101.287, -16.716); window.starmap.cam.fovDeg = 15; window.starmap.redraw(); });
    await wait(400);
  }

  await page.click('[data-view="space"]');
  await page.waitForFunction(() => window.starmap.nearCount > 0, { timeout: 15000 }).catch(() => {});
  await wait(500);
  const nearCount = await page.evaluate(() => window.starmap.nearCount);
  check(`${prefix}: 3D view loads nearby stars`, nearCount > 1000, `${nearCount}`);
  await page.screenshot({ path: `${out}/${prefix}-8-space.png` });
  await page.click("#search", { count: 3 });
  await page.type("#search", "sirius");
  await wait(200);
  await page.keyboard.press("Enter");
  await wait(400);
  const nearTitle = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: search selects Sirius in 3D`, nearTitle === "Sirius", nearTitle);
  await page.click(".details .fly");
  await wait(1200);
  await page.screenshot({ path: `${out}/${prefix}-9b-warp.png` });
  await page.waitForFunction(() => !window.starmap.flying, { timeout: 15000 }).catch(() => {});
  await wait(400);
  const hud = await page.$eval("#space-hud span", (e) => e.textContent).catch(() => null);
  check(`${prefix}: fly to Sirius`, /At Sirius, 8\.6 light-years/.test(hud ?? ""), hud);
  const loc3d = await page.$eval("#locator .loc-text", (e) => e.textContent).catch(() => null);
  check(`${prefix}: 3D locator says where you are`, /At Sirius.*8\.6 light-years from the Sun/.test(loc3d ?? ""), loc3d);
  check(`${prefix}: no "Fly here" once there`, !(await page.$(".details .fly")));
  await page.screenshot({ path: `${out}/${prefix}-9c-at-sirius.png` });
  await page.click("#home");
  await page.waitForFunction(() => !window.starmap.flying, { timeout: 15000 }).catch(() => {});
  await page.screenshot({ path: `${out}/${prefix}-9-space-sirius.png` });
  await page.click('[data-view="map"]');

  // learning: light-travel fact, star-types chart, tap-to-explain
  await page.click("#search", { count: 3 });
  await page.type("#search", "sirius");
  await wait(200);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !window.starmap.slewing, { timeout: 5000 }).catch(() => {});
  const light = await page.$eval(".details .light", (e) => e.textContent).catch(() => null);
  check(`${prefix}: says when Sirius's light left`, /left it in 2017/.test(light ?? ""), light);
  check(`${prefix}: star-types chart shown`, !!(await page.$(".details .hr canvas")));
  await page.click('.details .term[data-term="distance"]');
  await wait(250);
  const explain = await page.$eval('.details .explain[data-for="distance"]', (e) => !e.hidden && e.textContent).catch(() => null);
  check(`${prefix}: tapping a fact explains it`, /light-year is how far/.test(explain || ""), explain);
  await page.evaluate(() => document.querySelector(".details .hr")?.scrollIntoView());
  await wait(300);
  await page.screenshot({ path: `${out}/${prefix}-10-learn.png` });
  await page.click("#close-details");

  // Gaia's measurements and discoveries
  for (const [q, want, re] of [["schedar", "Schedar", /Temperature \(Gaia\)/], ["gaia bh3", "Gaia BH3", /Black hole mass/]]) {
    await page.click("#search", { count: 3 });
    await page.type("#search", q);
    await wait(250);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => !window.starmap.slewing, { timeout: 5000 }).catch(() => {});
    await wait(700);
    const h = await page.$eval("#details h2", (e) => e.textContent).catch(() => null);
    const body = await page.$eval("#details-body", (e) => e.textContent).catch(() => "");
    check(`${prefix}: ${want} shows Gaia data`, h === want && re.test(body ?? ""), `${h}`);
    await page.screenshot({ path: `${out}/${prefix}-10b-${q.replace(/ /g, "")}.png` });
  }
  await page.click("#close-details");

  // guided tour
  await page.click("#tours-btn");
  await wait(250);
  check(`${prefix}: the Learn tab opens with its own link`, await page.evaluate(() => location.hash === "#learn" && document.querySelectorAll("#tour-list [data-tour]").length >= 3 && document.querySelector("#tours-btn").getAttribute("aria-current") === "page"));
  await page.click('[data-tour="highlights"]');
  await wait(600);
  const t1 = await page.$eval("#tour-title", (e) => e.textContent);
  check(`${prefix}: tour starts`, t1 === "Orion, the hunter", t1);
  await page.click("#tour-play"); // pause auto-play
  await page.click("#tour-next");
  await page.waitForFunction(() => !window.starmap.slewing, { timeout: 5000 }).catch(() => {});
  await wait(300);
  const t2 = await page.$eval("#tour-title", (e) => e.textContent);
  const ring = await page.evaluate(() => { const c = document.querySelector("#cine"), p = window.starmap.starScreen("Betelgeuse"); return c.classList.contains("spot") && !!p && Math.hypot(p.x - parseFloat(c.style.getPropertyValue("--sx")), p.y - parseFloat(c.style.getPropertyValue("--sy"))) < 12; });
  check(`${prefix}: tour moves to Betelgeuse and marks it`, t2 === "Betelgeuse" && ring, `${t2}, marked ${ring}`);
  await page.screenshot({ path: `${out}/${prefix}-11-tour.png` });
  const cinematic = await page.evaluate(() => document.body.classList.contains("touring") && document.querySelector("#cine").classList.contains("spot"));
  check(`${prefix}: tour clears the screen and rings the stop`, cinematic);
  await page.click("#tour-exit");
  check(`${prefix}: tour ends`, await page.$eval("#tourcard", (e) => e.hidden));

  // phone VR: the sheet, two eye views, look-to-select, and a clean exit
  await page.evaluate(() => document.querySelector("#tours-btn").click());
  await wait(300);
  await page.evaluate(() => document.querySelector("#vr-open").click());
  await wait(300);
  check(`${prefix}: phone VR sheet offers free look and tours`, await page.$$eval("#vr-modes input", (i) => i.length) >= 2);
  await page.evaluate(() => document.querySelector("#vr-start").click());
  await wait(1200);
  // a bright star that is up right now
  const up = await page.evaluate(() => { const b = window.starmap.cam.base(), r = Math.PI / 180; return [["Vega", 279.23, 38.78], ["Sirius", 101.29, -16.72], ["Capella", 79.17, 46], ["Arcturus", 213.92, 19.18], ["Canopus", 95.99, -52.7], ["Achernar", 24.43, -57.24], ["Regulus", 152.09, 11.97]].map(([n, ra, dec]) => ({ n, ra, dec, z: b[6] * Math.cos(dec * r) * Math.cos(ra * r) + b[7] * Math.cos(dec * r) * Math.sin(ra * r) + b[8] * Math.sin(dec * r) })).sort((p, q) => q.z - p.z)[0]; });
  await page.evaluate((u) => window.starmap.vrAim(u.ra, u.dec), up);
  await page.waitForFunction((n) => window.starmap.vr?.locked === n, { timeout: 10000 }, up.n).catch(() => {}); // it may first meet another star on the way
  const vrState = await page.evaluate(() => ({ vr: window.starmap.vr, half: document.querySelector("#gl").width < document.querySelector("#vr-canvas").width }));
  check(`${prefix}: in phone VR, looking at a star opens its card`, vrState.vr?.locked === up.n && vrState.half, JSON.stringify(vrState));
  await page.screenshot({ path: `${out}/${prefix}-11v-vr.png` });
  // looking down brings up the menu; holding the gaze on an item does it
  await page.evaluate(() => window.starmap.vrTilt(-45)); await page.waitForFunction(() => window.starmap.vr?.menu, { timeout: 10000 }).catch(() => {});
  const menu = await page.evaluate(() => window.starmap.vr.menu);
  check(`${prefix}: in phone VR, looking down opens the menu`, menu?.includes("exit") && menu.some((m) => m.startsWith("tour:")), JSON.stringify(menu));
  await page.evaluate(() => window.starmap.vrTilt(-37)); // the middle of the top row: the second tour
  await wait(500); await page.screenshot({ path: `${out}/${prefix}-11w-vr-menu.png` });
  await page.waitForFunction(() => window.starmap.vr?.stop === 0, { timeout: 10000 }).catch(() => {}); // slow machines draw few frames a second
  const onTour = await page.evaluate(() => window.starmap.vr);
  check(`${prefix}: holding the gaze on a tour starts it`, onTour?.stop === 0 && onTour.menu?.includes("stop"), JSON.stringify(onTour));
  await page.evaluate(() => document.querySelector("#vr-exit").click());
  await wait(500);
  check(`${prefix}: leaving phone VR restores the map`, await page.evaluate(() => !window.starmap.vr && !window.starmap.cam.perspective && document.querySelector("#vr").hidden));

  // play & learn panel
  const clickEl = (sel) => page.evaluate((q) => document.querySelector(q).click(), sel);
  await clickEl("#hunt-btn");
  await wait(400);
  check(`${prefix}: the Games tab shows games only`, await page.evaluate(() => location.hash === "#games" && !document.querySelector('[data-pane="games"]').hidden && [...document.querySelectorAll("[data-pane]")].filter((p) => !p.hidden).length === 1));
  const lessons = await page.$$eval("#lesson-list [data-lesson]", (b) => b.length);
  check(`${prefix}: play panel lists the sky school lessons and games`, !(await page.$eval("#playpanel", (e) => e.hidden)) && lessons === 4, `${lessons} lessons`);
  await page.screenshot({ path: `${out}/${prefix}-12-play.png` });
  await clickEl('[data-game="daily"]');
  await wait(1500);
  let answered = 0;
  for (let k = 0; k < 5; k++) {
    const n = await page.$$eval("#quiz-choices button", (b) => b.length);
    if (!n) break;
    if (k === 0) await page.screenshot({ path: `${out}/${prefix}-12a-daily.png` });
    await clickEl("#quiz-choices button");
    await wait(150);
    if (await page.$eval("#quiz-explain", (e) => !e.hidden && e.textContent.length > 10)) answered++;
    await clickEl("#quiz-next");
    await wait(900);
  }
  const final = await page.$eval("#quiz-prompt", (e) => e.textContent);
  const badge = await page.evaluate(() => (localStorage.getItem("starmap.badges") ?? "").includes("daily"));
  check(`${prefix}: daily challenge runs five questions and scores them`, answered === 5 && /out of 5/.test(final ?? "") && badge, `${answered} answered, "${final}", badge ${badge}`);
  await page.screenshot({ path: `${out}/${prefix}-12b-daily-done.png` });
  check(`${prefix}: today counts towards the badges for playing often`, await page.evaluate(() => JSON.parse(localStorage.getItem("starmap.tallies")).days?.length === 1));
  await clickEl("#quiz-next");
  await wait(200);
  check(`${prefix}: quiz closes`, await page.$eval("#quizcard", (e) => e.hidden));
  await clickEl("#hunt-btn");
  await wait(300);
  await clickEl("#badges-btn"); await wait(150);
  await clickEl('#badge-list [data-badge="systems10"]');
  check(`${prefix}: tapping a badge tells how to earn it, and how far you are`, /Visit 10 planetary systems.*of 10/.test((await page.$eval("#badge-say", (e) => e.textContent)) ?? ""));
  await page.evaluate(() => document.querySelector('#badge-list [data-badge="systems10"]').scrollIntoView({ block: "center" })); await wait(100);
  check(`${prefix}: the line about a badge stays in sight`, await page.evaluate(() => { const r = document.querySelector("#badge-say").getBoundingClientRect(), p = document.querySelector("#playpanel").getBoundingClientRect(); return r.top >= p.top - 1 && r.bottom < p.bottom; }));
  await page.screenshot({ path: `${out}/${prefix}-12d-badges.png` });
  check(`${prefix}: the badge shelf fits its panel`, await page.$eval("#playpanel", (e) => e.scrollWidth <= e.clientWidth + 1));
  await clickEl('[data-game="con"]');
  await wait(2500);
  const conQ = await page.$eval("#quiz-prompt", (e) => e.textContent);
  check(`${prefix}: constellation quiz flies to a figure and asks its name`, /constellation/i.test(conQ ?? ""), conQ);
  await page.screenshot({ path: `${out}/${prefix}-12c-con.png` });
  await clickEl("#quiz-exit");
  await wait(200);
  await clickEl("#hunt-btn");
  await wait(300);
  await clickEl('[data-lesson="lesson-brightness"]');
  await wait(800);
  check(`${prefix}: a sky school lesson starts`, !(await page.$eval("#tourcard", (e) => e.hidden)), await page.$eval("#tour-name", (e) => e.textContent).catch(() => ""));
  await clickEl("#tour-exit");
  await wait(200);

  // explore: birthday star, meteor showers, your own constellation (saved as a link)
  await clickEl("#hunt-btn");
  await wait(300);
  await clickEl('[data-game="birthday"]');
  await wait(300);
  await page.evaluate(() => { document.querySelector("#birth-date").value = "2001-12-01"; });
  await clickEl("#birth-go");
  await wait(400);
  const bstar = await page.$eval(".birth-hero b", (e) => e.textContent).catch(() => null);
  check(`${prefix}: birthday star found for a 25-year-old`, !!bstar, bstar);
  await clickEl("#hunt-btn"); await wait(200);
  await clickEl("#hunt-btn"); await wait(300);
  await clickEl('[data-game="meteors"]');
  await wait(300);
  await clickEl("[data-shower]");
  await wait(1500);
  check(`${prefix}: watching a meteor shower marks its radiant`, await page.evaluate(() => !document.querySelector("#meteorbar").hidden && /radiant/.test(document.querySelector("#meteorbar-text").textContent)));
  await page.screenshot({ path: `${out}/${prefix}-12f-meteors.png` });
  await clickEl("#meteorbar-stop");
  await clickEl("#hunt-btn"); await wait(300);
  await clickEl('[data-game="maker"]');
  await wait(800);
  await page.evaluate(() => { window.starmap.cam.setMode("planetarium"); window.starmap.cam.lookAtRaDec(84, 2); window.starmap.cam.fovDeg = 50; window.starmap.redraw(); });
  await wait(500);
  for (const n of ["Betelgeuse", "Bellatrix", "Rigel"]) {
    const at = await page.evaluate((n) => window.starmap.starScreen(n), n);
    if (at) { await page.mouse.click(at.x, at.y); await wait(200); }
  }
  const made = await page.$eval("#maker-count", (e) => e.textContent);
  await clickEl("#maker-save");
  await wait(500);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("starmap.mine") ?? "[]").length);
  check(`${prefix}: a home-made constellation joins stars and is saved`, made === "3 stars" && saved >= 1, `${made}, ${saved} saved`);
  await page.screenshot({ path: `${out}/${prefix}-12g-maker.png` });
  // share card: a picture of the constellation (downloaded here; a share sheet on phones)
  await page.evaluate(() => {
    window.__cards = [];
    const make = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (b) => { window.__cards.push(b); return make(b); };
    window.__anchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () { if (!this.download) window.__anchorClick.call(this); };
  });
  await clickEl("#hunt-btn"); await wait(300);
  await clickEl("[data-mine-share]");
  await page.waitForFunction(() => window.__cards.length > 0, { timeout: 8000 }).catch(() => {});
  const card = await page.evaluate(async () => {
    const b = window.__cards[0];
    if (!b) return null;
    const img = await createImageBitmap(b);
    return { type: b.type, size: b.size, w: img.width, h: img.height };
  });
  check(`${prefix}: a share card picture is made for the constellation`, !!card && card.type === "image/png" && card.w === 1080 && card.h === 1350 && card.size > 20000, JSON.stringify(card));
  await wait(4500); // let the badge notes clear

  // point your phone at the sky: the head tracker steers the map; what's in the middle is named
  await clickEl("#hunt-btn"); await wait(300);
  await clickEl('[data-game="point"]');
  await wait(300);
  await page.evaluate(() => window.starmap.vrAim(279.23, 38.78)); // Vega
  await wait(900);
  const pt = await page.evaluate(() => window.starmap.pointing);
  check(`${prefix}: pointing the phone at Vega names it`, !!pt && /Vega/.test(pt.label), JSON.stringify(pt));
  await page.screenshot({ path: `${out}/${prefix}-12h-point.png` });
  await clickEl("#pointbar-stop");
  await wait(300);
  check(`${prefix}: stopping pointing restores the map`, await page.evaluate(() => !window.starmap.pointing && !window.starmap.cam.perspective));

  // space calendar inside the map
  await clickEl("#hunt-btn"); await wait(300);
  await clickEl('[data-game="calendar"]');
  await wait(600);
  const calN = await page.$$eval("#cal-list .cal-item", (l) => l.length);
  check(`${prefix}: space calendar lists the coming events`, calN >= 10, `${calN} events`);
  await clickEl("#cal-list [data-cal-see]");
  await wait(1200);
  check(`${prefix}: "See it in the sky" moves the sky to the event`, await page.evaluate(() => document.querySelector("#calpanel").hidden && !/now/.test(document.querySelector("#place-text").textContent)));
  await page.evaluate(() => document.querySelector("#now").click());
  await wait(300);

  // constellations in depth: from Earth, then from the side
  await page.evaluate(() => window.starmap.openDepth("Ori")); await wait(900);
  const dp = await page.evaluate(() => { const d = window.starmap.depth, c = window.starmap.spaceCam; return { ...d, eye: Math.hypot(...c.eye()), space: document.body.classList.contains("mode-space") }; });
  check(`${prefix}: Orion in depth starts at the Sun`, dp.name === "Orion" && dp.stars > 12 && dp.eye < 1 && dp.space, JSON.stringify(dp));
  await page.screenshot({ path: `${out}/${prefix}-12l-depth-earth.png` });
  await clickEl("#depth-side"); await page.waitForFunction(() => window.starmap.depth.side === 1, { timeout: 15000 }).catch(() => {});
  const ds = await page.evaluate(() => ({ side: window.starmap.depth.side, eye: Math.hypot(...window.starmap.spaceCam.eye()), text: document.querySelector("#depth-text").textContent }));
  check(`${prefix}: from the side, the stars spread out in distance`, ds.side === 1 && ds.eye > 100 && /light-years away/.test(ds.text), JSON.stringify(ds));
  await page.screenshot({ path: `${out}/${prefix}-12m-depth-side.png` });
  await clickEl("#depth-exit"); await wait(300);
  check(`${prefix}: closing it brings the nearby stars back`, await page.evaluate(() => !window.starmap.depth && window.starmap.spaceCam.roll === 0 && window.starmap.spaceCam.dist === 70));
  await page.evaluate(() => document.querySelector('[data-view="planetarium"]').click()); await wait(400);

  await checkPages(page, { check, wait, out, prefix, url });
  await checkExtras(page, { check, wait, out, prefix });
  await checkTours(page, { check, wait, out, prefix });
  await checkNav(page, { check, wait, out, prefix });

  // The map must survive heavy use. Browsers allow only so many 3D canvases and take away the oldest one's context
  // (the map's) when a page forgets to give its own back.
  const starsLit = () => page.evaluate(() => {
    const t = document.createElement("canvas"); t.width = t.height = 200;
    const x = t.getContext("2d"); x.drawImage(document.querySelector("#gl"), 0, 0, 200, 200);
    const d = x.getImageData(0, 0, 200, 200).data; let lit = 0, white = 0;
    for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; if (v > 60 && d[i + 3] > 0) lit++; if (v > 740) white++; }
    return lit > 300 && white < 20000;
  });
  for (let i = 0; i < 20; i++) { await page.evaluate((n) => window.starmap.pages.open(n), i % 2 ? "satellites" : "planets"); await wait(350); await page.evaluate(() => window.starmap.pages.close()); await wait(60); }
  for (const v of ["map", "planetarium"]) {
    await page.evaluate((x) => document.querySelector(`[data-view="${x}"]`).click(), v); await wait(900);
    check(`${prefix}: ${v} still draws stars after 20 visits to the 3D pages`, await starsLit() && !(await page.evaluate(() => document.querySelector("#gl").getContext("webgl2").isContextLost())));
  }
  // and if the context is taken anyway, everything comes back
  await page.evaluate(() => { const e = document.querySelector("#gl").getContext("webgl2").getExtension("WEBGL_lose_context"); e.loseContext(); setTimeout(() => e.restoreContext(), 400); });
  await wait(1800);
  check(`${prefix}: the sky comes back after the browser drops its graphics`, await starsLit());
  await page.evaluate(() => document.querySelector('[data-view="space"]').click()); await wait(1200);
  check(`${prefix}: so do the nearby stars`, await starsLit());
  await page.evaluate(() => document.querySelector('[data-view="planetarium"]').click()); await wait(400);

  // scale of the universe: guided zoom from Earth outwards
  await clickEl("#hunt-btn"); await wait(300);
  await clickEl('[data-game="scale"]');
  await wait(800);
  await clickEl("#scale-play"); // pause the narration so the steps don't move on by themselves
  await clickEl("#scale-next"); await wait(200); await clickEl("#scale-next");
  await wait(4800);
  const sc = await page.evaluate(() => {
    const c = document.querySelector("#scale-canvas"), x = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let lit = 0; for (let i = 0; i < x.length; i += 4 * 97) if (x[i] + x[i + 1] + x[i + 2] > 120) lit++;
    return { ...window.starmap.scale, lit };
  });
  check(`${prefix}: scale of the universe steps out to the inner planets and draws them`, sc.stop === 2 && /inner planets/i.test(sc.title) && sc.lit > 5, JSON.stringify(sc));
  await page.screenshot({ path: `${out}/${prefix}-12j-scale.png` });
  const slid = await page.evaluate(() => { const s = document.querySelector("#scale-slider"); s.value = "1000"; s.dispatchEvent(new Event("input")); return window.starmap.scale; });
  check(`${prefix}: the scale slider reaches the observable universe`, /observable universe/i.test(slid.title) && slid.t === 1, JSON.stringify(slid));
  await clickEl("#scale-exit"); await wait(200);
  check(`${prefix}: closing the scale view returns to the map`, await page.evaluate(() => document.querySelector("#scaleview").hidden && !document.body.classList.contains("in-scale") && !window.starmap.scale));

  // teacher mode: plans, worksheet, projector mode
  await clickEl("#hunt-btn"); await wait(300);
  await clickEl('[data-game="teach"]');
  await wait(300);
  const plans = await page.$$eval("#teach-body [data-plan]", (l) => l.length);
  await clickEl('#teach-body [data-plan="distance"]');
  await wait(200);
  const steps = await page.$$eval("#teach-body .teach-steps li", (l) => l.length);
  check(`${prefix}: teacher mode lists lesson plans with timed steps`, plans >= 5 && steps >= 4, `${plans} plans, ${steps} steps`);
  const sheet = await page.evaluate(() => {
    let html = "";
    const real = window.open;
    window.open = () => ({ document: { open() {}, write(h) { html += h; }, close() {} } });
    document.querySelector("#teach-class").value = "Class 7B";
    document.querySelector("[data-teach-print]").click();
    window.open = real;
    return { ok: html.startsWith("<!DOCTYPE html>"), cls: html.includes("Class 7B"), key: html.includes("Answers (for the teacher)"), ticks: (html.match(/class="box"/g) ?? []).length };
  });
  check(`${prefix}: a worksheet with tick-box questions and an answer key prints`, sheet.ok && sheet.cls && sheet.key && sheet.ticks >= 4, JSON.stringify(sheet));
  await clickEl("[data-teach-proj]"); await wait(300);
  check(`${prefix}: projector mode makes everything bigger`, await page.evaluate(() => document.body.classList.contains("presenter") && !document.querySelector("#teachbar").hidden && parseFloat(getComputedStyle(document.body).fontSize) >= (innerWidth > 700 ? 18 : 16)));
  await page.screenshot({ path: `${out}/${prefix}-12k-teach.png` });
  await clickEl('#teach-body [data-teach-open="2"]'); await wait(800);
  check(`${prefix}: a lesson plan step opens the scale of the universe`, await page.evaluate(() => !document.querySelector("#scaleview").hidden));
  await clickEl("#scale-exit"); await wait(200);
  await clickEl("#teachbar-off"); await wait(200);
  check(`${prefix}: projector mode turns off`, await page.evaluate(() => !document.body.classList.contains("presenter") && document.querySelector("#teachbar").hidden));
  await page.evaluate(() => { HTMLAnchorElement.prototype.click = window.__anchorClick; });

  // star hunt
  await clickEl("#hunt-btn");
  await wait(300);
  await clickEl('[data-game="hunt"]');
  await wait(500);
  // a star can sit behind the side rail or a card, where no one could tap it: deal a new game until it's in the open
  const uncovered = (n) => page.evaluate((name) => {
    const p = window.starmap.starScreen(name);
    return p && document.elementFromPoint(p.x, p.y)?.tagName === "CANVAS" ? p : null;
  }, n);
  let target = await page.evaluate(() => window.starmap.huntTarget);
  for (let k = 0; k < 10 && target && !(await uncovered(target)); k++) {
    await clickEl("#hunt-exit");
    await clickEl("#hunt-btn");
    await wait(200);
    await clickEl('[data-game="hunt"]');
    await wait(400);
    target = await page.evaluate(() => window.starmap.huntTarget);
  }
  check(`${prefix}: star hunt asks for a star`, !!target, target);
  await page.screenshot({ path: `${out}/${prefix}-12d-hunt.png` });
  let at = await uncovered(target);
  for (let k = 0; k < 40 && !at; k++) { await wait(250); at = await uncovered(target); } // a badge or a label may be over it for a moment
  if (at) await page.mouse.click(at.x, at.y);
  await wait(300);
  const right = await page.$eval("#huntcard", (e) => e.classList.contains("right"));
  const msg = await page.$eval("#hunt-msg", (e) => e.textContent);
  check(`${prefix}: finding the star scores`, right && /^Yes!/.test(msg ?? ""), `${target} at ${JSON.stringify(at)}: ${msg}`);
  await page.screenshot({ path: `${out}/${prefix}-12e-hunt-right.png` });
  await page.click("#hunt-exit");
  // objects in 3D
  await page.click('[data-view="objects"]');
  await wait(500);
  const cards = await page.$$eval(".ov-card", (c) => c.length);
  check(`${prefix}: objects gallery lists famous objects`, cards >= 15, `${cards}`);
  await page.screenshot({ path: `${out}/${prefix}-13-objects.png` });
  await page.click('.ov-card[data-id="betelgeuse"]');
  await wait(1500);
  const ovTitle = await page.$eval(".ov-info h2", (e) => e.textContent);
  check(`${prefix}: Betelgeuse opens in 3D`, ovTitle === "Betelgeuse", ovTitle);
  await page.screenshot({ path: `${out}/${prefix}-13b-betelgeuse-3d.png` });
  for (const id of ["algol", "pleiades", "m42", "m31", "trappist1", "sgra", "gaiabh3", "mira", "hyades", "m16", "etacar", "m104"]) {
    await page.click(".ov-back");
    await wait(200);
    await page.click(`.ov-card[data-id="${id}"]`);
    await wait(1500);
    await page.screenshot({ path: `${out}/${prefix}-13c-${id}.png` });
  }
  // simulations
  await page.click(".ov-back"); await wait(200);
  await page.click('.ov-card[data-id="sim-collision"]'); await wait(1500);
  await page.click(".ov-play").catch(() => {}); // pause if it started on its own
  await page.$eval(".ov-scrub", (e) => { e.value = "420"; e.dispatchEvent(new Event("input")); });
  await wait(600);
  const simTime = await page.$eval(".ov-time", (e) => e.textContent);
  check(`${prefix}: collision simulation scrubs to the first pass`, simTime === "+4.2 billion years", simTime);
  await page.screenshot({ path: `${out}/${prefix}-13e-collision.png` });
  await page.click(".ov-back"); await wait(200);
  await page.click('.ov-card[data-id="sim-supernova"]'); await wait(1500);
  await page.$eval(".ov-scrub", (e) => { e.value = "980"; e.dispatchEvent(new Event("input")); });
  await wait(600);
  const snCap = await page.$eval(".ov-sim-cap", (e) => e.textContent);
  check(`${prefix}: supernova simulation ends with a neutron star`, /neutron star/.test(snCap ?? ""), snCap);
  await page.screenshot({ path: `${out}/${prefix}-13f-supernova.png` });
  await page.click(".ov-back"); await wait(200);
  await page.click('.ov-card[data-id="m104"]'); await wait(1200);
  const note = await page.$eval(".ov-info .note", (e) => e.textContent);
  await page.click(".ov-back"); await wait(200);
  await page.click('.ov-card[data-id="pleiades"]'); await wait(1200);
  const pnote = await page.$eval(".ov-info .note", (e) => e.textContent);
  check(`${prefix}: Pleiades built from Gaia members`, /member stars placed in 3D from Gaia/.test(pnote ?? ""), pnote);
  await page.click(".ov-sky");
  await page.waitForFunction(() => !window.starmap.slewing, { timeout: 5000 }).catch(() => {});
  await wait(400);
  const skyTitle = await page.$eval("#details h2", (h) => h.textContent).catch(() => null);
  check(`${prefix}: "Show it in the sky" goes to the Pleiades`, /Pleiades/.test(skyTitle ?? ""), `${skyTitle} (${note})`);
  check(`${prefix}: details show a 3D model`, !!(await page.$("#details-media.is3d")));
  await page.screenshot({ path: `${out}/${prefix}-13d-pleiades-sky.png` });
  check(`${prefix}: star names come back after the game`, await page.evaluate(() => JSON.parse(localStorage.getItem("starmap.settings") || "{}").showNames !== false));
}

await run(1280, 800, "desktop");

// links to views, help, and offline use (desktop size)
const errorsBefore = [...errors];
await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
await page.goto(`${url}#3d`, { waitUntil: "networkidle0" });
await wait(800);
check("link #3d opens the 3D view", await page.evaluate(() => document.body.classList.contains("mode-space")));
await page.keyboard.press("?");
await wait(200);
check("? opens help", (await page.$eval("#details h2", (h) => h.textContent).catch(() => null)) === "Using Starloom");
// other languages: the interface changes, dates too, and English comes back
await page.evaluate(() => localStorage.setItem("starmap.lang", "hi"));
await page.goto(url, { waitUntil: "load" });
await page.reload({ waitUntil: "load" });
await page.waitForFunction(() => document.querySelector('[data-view="map"] span')?.textContent === "आकाश नक्शा", { timeout: 15000 }).catch(() => {});
check("Hindi: the interface is translated", await page.evaluate(() => document.documentElement.lang === "hi" && document.querySelector('[data-view="map"] span').textContent === "आकाश नक्शा" && document.querySelector("#search").placeholder.includes("तारे")));
await page.waitForFunction(() => document.querySelectorAll("#lp-cal-list .cal-item").length > 0, { timeout: 15000 }).catch(() => {});
check("Hindi: text that appears later is translated too", await page.evaluate(() => /[\u0900-\u097f]/.test(document.querySelector("#lp-cal-list .cal-body > b")?.textContent ?? "")));
await page.screenshot({ path: `${out}/hindi.png` });
await page.evaluate(() => { const s = document.querySelector("select.lang-pick"); s.value = "en"; s.dispatchEvent(new Event("change")); });
await page.waitForFunction(() => document.documentElement.lang === "en" && document.querySelector('[data-view="map"] span')?.textContent === "Sky map", { timeout: 15000 }).catch(() => {});
check("the language picker brings English back", await page.evaluate(() => document.querySelector('[data-view="map"] span').textContent === "Sky map"));
await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 60000 }); // a change of language loads the page again
check("the Badges tab offers sign-in", await page.evaluate(async () => { document.querySelector('[data-hub="badges"]').click(); await new Promise((r) => setTimeout(r, 600)); const b = document.querySelector('#account [data-acc="in"]'), ok = !!b && b.getClientRects().length > 0; document.querySelector("#hub-close").click(); await new Promise((r) => setTimeout(r, 600)); return ok; }));

// a VR headset, played by Meta's emulator (iwer)
await page.goto(`${url}#planetarium`, { waitUntil: "load" });
await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 20000 });
check("no headset, no headset button", await page.evaluate(async () => { document.querySelector("#vr-open").click(); await new Promise((r) => setTimeout(r, 600)); return document.querySelector("#vr-headset").hidden; }));
await page.evaluate(readFileSync(new URL("../node_modules/iwer/build/iwer.min.js", import.meta.url), "utf8"));
await page.evaluate(() => { const d = new window.IWER.XRDevice(window.IWER.metaQuest3); d.installRuntime({ forceInstall: true }); window.__xr = d; document.querySelector("#vr-open").click(); });
await page.waitForFunction(() => !document.querySelector("#vr-headset").hidden, { timeout: 5000 }).catch(() => {});
await page.evaluate(() => document.querySelector("#vr-xr").click());
await page.waitForFunction(() => window.starmap.headset?.frames > 5, { timeout: 15000 }).catch(() => {});
check("the headset view draws the stars", await page.evaluate(() => (window.starmap.headset?.stars ?? 0) > 3000 && window.starmap.headset.frames > 5));
const seen = await page.evaluate(async () => {
  const names = new Set();
  for (let y = 0; y < 6.28 && names.size < 3; y += 0.25) for (const p of [0.5, 0.9]) {
    const [cy, sy, cp, sp] = [Math.cos(y / 2), Math.sin(y / 2), Math.cos(p / 2), Math.sin(p / 2)];
    for (const h of ["left", "right"]) window.__xr.controllers[h].quaternion.set(cy * sp, sy * cp, -sy * sp, cy * cp);
    await new Promise((r) => setTimeout(r, 150));
    if (window.starmap.headset?.shown) names.add(window.starmap.headset.shown);
  }
  return [...names];
});
check("pointing in the headset names stars", seen.length >= 3, seen.join(", "));
const inVr = (id) => page.evaluate((x) => { window.starmap.headsetDo(x); return window.starmap.headset; }, id);
check("the headset menu starts a tour", (await inVr("tour0")).guide?.phase === "find" && (await page.evaluate(() => window.starmap.headset.menu)).includes("stop"));
const lookAtStop = () => page.evaluate(() => { const [x, y, z] = window.starmap.headset.guide.to, yw = Math.atan2(-x, -z) / 2, pt = Math.asin(y) / 2; window.__xr.quaternion.set(Math.cos(yw) * Math.sin(pt), Math.sin(yw) * Math.cos(pt), -Math.sin(yw) * Math.sin(pt), Math.cos(yw) * Math.cos(pt)); });
await inVr("next"); await lookAtStop(); await page.waitForFunction(() => window.starmap.headset.guide?.phase === "talk" && window.starmap.headset.guide.picture, { timeout: 15000 }).catch(() => {});
const inTour = await page.evaluate(() => window.starmap.headset.guide); await wait(2500); await page.screenshot({ path: `${out}/headset-tour.png` });
check("looking at a tour stop in the headset brings up its picture and story", inTour?.phase === "talk" && inTour.picture, JSON.stringify(inTour));
await inVr("stop"); await inVr("room"); await page.waitForFunction(() => window.starmap.headset.room > 10, { timeout: 8000 }).catch(() => {});
check("the star room shows the nearest stars by name", await page.evaluate(() => window.starmap.headset.room > 10));
check("and leads back to the sky", (await inVr("sky")).room === -1 && (await page.evaluate(() => window.starmap.headset.menu)).includes("tour0"));
await page.evaluate(() => window.starmap.endHeadset());
await page.waitForFunction(() => window.starmap.headset === null, { timeout: 5000 }).catch(() => {});
check("leaving the headset returns to the map", await page.evaluate(() => window.starmap.headset === null));

await page.goto(`${url}#tonight`, { waitUntil: "networkidle0" });
await page.waitForFunction(() => navigator.serviceWorker?.controller, { timeout: 10000 }).catch(() => {});
await page.reload({ waitUntil: "networkidle0" });       // fills the cache through the worker
await wait(800);
// "Take it offline": download the smallest size, then use a page that was never opened, with no signal
await page.evaluate(async () => { document.querySelector("#offline-open").click(); });
await page.waitForSelector('#offline-body [value="0"]', { timeout: 8000 }).catch(() => {});
await page.evaluate(() => document.querySelector('#offline-body [value="0"]').click()); await wait(100);
await page.evaluate(() => document.querySelector('[data-off="go"]').click());
await page.waitForFunction(() => window.starmap.offline.pack?.done && !window.starmap.offline.busy, { timeout: 60000 }).catch(() => {});
check("the site can be downloaded for offline use", await page.evaluate(() => window.starmap.offline.pack?.done && /Ready to use offline/.test(document.querySelector("#offline-body").textContent)), JSON.stringify(await page.evaluate(() => window.starmap.offline)));
await page.screenshot({ path: `${out}/offline-panel.png` });
await page.evaluate(async () => { for (const k of await caches.keys()) if (k !== "starloom-pack") await caches.delete(k); });
await page.setOfflineMode(true);
await page.goto(`${url}#planets`, { waitUntil: "domcontentloaded" }).catch(() => {}); await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
await page.waitForFunction(() => window.starmap?.page?.ready, { timeout: 20000 }).catch(() => {});
check("offline, a page that was never opened before works from the download", await page.evaluate(() => window.starmap?.page?.name === "planets" && window.starmap.page.ready && window.starmap.gmax >= 6.5));
await page.goto(`${url}#tonight`, { waitUntil: "domcontentloaded" }).catch(() => {});
await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 15000 }).catch(() => {});
const offlineOk = await page.evaluate(() => document.querySelector("#status")?.textContent === "" && window.starmap?.gmax > 0).catch(() => false);
check("works offline after the first visit", offlineOk);
await page.screenshot({ path: `${out}/offline.png` });
await page.setOfflineMode(false);
errors.length = 0; // failed requests while offline are expected
errors.push(...errorsBefore);
await run(390, 844, "phone");
const leads = await page.evaluate(() => [...window.leads]);
await checkFirst(page, { check, wait, out, prefix: "phone", url }); // last: it empties the browser's memory of the site
check("nothing leads off the site", !leads.length && !tabs.length, [...leads, ...tabs].join(" | "));
check("no console errors", errors.length === 0, errors.join(" | "));
await browser.close();
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `  (${r.detail})` : ""}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
