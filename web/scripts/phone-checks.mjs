// The site as a phone shows it, with touch: one row at each end, cards that open as a few lines and unfold, chapters on the title page.
//   node scripts/phone-checks.mjs http://localhost:4173 [folder for screenshots]
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const [url = "http://localhost:4173", out = "shots"] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), results = [], check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
for (const [w, h] of [[390, 844], [320, 568]]) {
  const page = await browser.newPage(), at = `${w}px`, bad = []; page.on("pageerror", (e) => bad.push(String(e)));
  await page.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => { try { for (const k of ["coached", "welcomed", "asked"]) localStorage.setItem(`starmap.${k}`, "1"); } catch { /* none */ } });
  const go = async (to) => { await page.goto("about:blank"); await page.goto(`${url}/${to}`); await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 60000 }); };
  const until = (f, ...a) => page.waitForFunction(f, { timeout: 15000 }, ...a).then(() => true, () => false), box = (s) => page.$eval(s, (e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, w: r.width }; });
  const tap = async (s) => { for (let k = 0; ; k++) try { return await page.tap(s); } catch (e) { if (k > 11) throw new Error(`${s}: ${e.message}`); await wait(250); } };
  const shot = (n) => page.screenshot({ path: `${out}/phone-${w}-${n}.png` });

  // the title page: short, and each chapter opens where it stands
  await go(""); await until(() => document.querySelector("#intro").classList.contains("booted"));
  const long = await page.$eval("#intro", (e) => e.scrollHeight / innerHeight); check(`${at}: the title page is a few screens long, not a dozen`, long < (w > 350 ? 4 : 6), `${long.toFixed(1)} screens`);
  check(`${at}: the button that starts the map is on the first screen`, (await box("#intro [data-intro=launch]")).bottom <= h); await shot("title");
  await page.$eval("#lp-idea .sec-fold", (e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await tap("#lp-idea .sec-fold");
  check(`${at}: a chapter opens`, await until(() => document.querySelector("#lp-idea .lp-cols").getClientRects().length > 0 && document.querySelector("#lp-idea .sec-fold").getAttribute("aria-expanded") === "true")); await wait(600); await shot("chapter");
  await tap("#lp-idea .sec-fold"); check(`${at}: and folds again`, await until(() => !document.querySelector("#lp-idea .lp-cols").getClientRects().length));

  // the sky: how much of it there is
  await go("#planetarium"); await wait(700);
  const free = async () => { const t = await box(".topbar"), b = await box(".rail .sections"); return (b.top - t.bottom) / h; }, sky = await free();
  check(`${at}: at least ${w > 350 ? 80 : 70}% of the screen is sky`, sky > (w > 350 ? 0.8 : 0.7), `${Math.round(sky * 100)}%`);
  const small = await page.evaluate(() => [...document.querySelectorAll(".topbar button, .topbar input, .rail button, .loc-fold")].filter((e) => e.getClientRects().length).map((e) => [e.id || e.textContent.trim() || e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width < 36 || r.height < 36 || r.left < 0 || r.right > innerWidth).map(([n, r]) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`));
  check(`${at}: every button is big enough for a finger`, !small.length, small.join(", ")); await shot("sky");
  await tap("#view-btn"); check(`${at}: the views open in a list`, await until(() => [...document.querySelectorAll("#views button")].filter((b) => b.getBoundingClientRect().height >= 44).length === 5)); await wait(250); await shot("views");
  await tap('[data-view="map"]'); check(`${at}: choosing one goes there, names it and closes the list`, await until(() => location.hash === "#map" && document.querySelector("#view-btn").textContent.trim() === "Sky map" && !document.querySelector("#views").getClientRects().length));
  await tap("#search"); await page.keyboard.type("betelgeuse"); check(`${at}: search opens across the screen`, await until(() => document.querySelector(".topbar .search").getBoundingClientRect().width > innerWidth - 40 && document.querySelectorAll("#results li").length > 0)); await shot("search"); await page.keyboard.press("Enter");

  // a star: a few lines, then everything
  await until(() => /Betelgeuse/.test(document.querySelector("#details h2")?.textContent ?? "")); await wait(900);
  const fold = await box("#details"); check(`${at}: a star's card opens as a few lines`, fold.h < 215 && fold.bottom <= h, `${Math.round(fold.h)}px`);
  const star = await page.evaluate(() => { const p = window.starmap.starScreen("Betelgeuse"); return p && { x: p.x, y: p.y }; }); check(`${at}: and the star is in the open above it`, !!star && star.y > 50 && star.y < fold.top, JSON.stringify(star)); await shot("star");
  await tap("#details .fold-more"); check(`${at}: Show more unfolds it`, await until((x) => document.querySelector("#details").getBoundingClientRect().height > x + 40 && document.querySelector(".fold-more").getAttribute("aria-expanded") === "true", fold.h)); await wait(400); await shot("star-open");
  const pull = async (dy) => { const g = await box("#details .fold-grip"), x = g.left + 60, y = g.top + 12, c = await page.createCDPSession(); await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); for (let i = 1; i <= 6; i++) { await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * i) / 6 }] }); await wait(16); } await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await c.detach(); };
  await pull(140); check(`${at}: pulling it down folds it`, await until(() => !document.querySelector("#details").classList.contains("open"))); await wait(450);
  await pull(-140); check(`${at}: pulling it up opens it`, await until(() => document.querySelector("#details").classList.contains("open"))); await wait(450);
  await pull(140); await wait(450); await pull(90); check(`${at}: pulling a folded card down puts it away`, await until(() => document.querySelector("#details").hidden));

  // objects, satellites, planets, tours
  await go("#objects/m31"); await until(() => !!document.querySelector(".ov-info .fold-more")); await wait(900);
  const stage = await box(".ov-stage"), info = await box(".ov-info"); check(`${at}: an object gets more room than its words`, stage.h > info.h && info.bottom <= h, `${Math.round(stage.h)} over ${Math.round(info.h)}px`); await shot("object");
  await tap(".ov-info .fold-more"); check(`${at}: its words unfold`, await until((x) => document.querySelector(".ov-info").getBoundingClientRect().height > x + 20, info.h));
  await go("#planets"); await until(() => document.querySelectorAll("#page [data-planet]").length > 0); await wait(600);
  check(`${at}: a planetary system's name stands clear of its picture`, await page.evaluate(() => getComputedStyle(document.querySelector(".wo-title")).backgroundColor !== "rgba(0, 0, 0, 0)" && !document.querySelector(".wo-acts").getClientRects().length)); await shot("planets");
  await go("#satellites"); await until(() => !!document.querySelector(".sat-more")); check(`${at}: satellites start with the search and four ways in`, await page.evaluate(() => !document.querySelector(".sat-orbits").getClientRects().length && document.querySelectorAll(".sat-quick button").length === 4));
  await tap(".sat-more"); check(`${at}: the kinds of orbit are one tap away`, await until(() => document.querySelector(".sat-orbits").getClientRects().length > 0));
  await go("#planetarium"); await page.evaluate(() => { document.querySelector('[data-hub="learn"]').click(); document.querySelector('[data-tour="deep"]').click(); }); await until(() => !document.querySelector("#tourcard").hidden && document.querySelector("#tour-text").textContent.length > 20); await wait(900);
  await tap("#tourcard .fold-more"); check(`${at}: a tour's words fold away, its buttons stay`, await until(() => !document.querySelector("#tour-text").getClientRects().length && document.querySelector("#tour-next").getClientRects().length > 0)); await shot("tour");

  // a page of the guide
  await page.goto(`${url}/guide/constellations/orion/`); const parts = await page.$$eval(".body details", (l) => l.map((d) => d.open));
  check(`${at}: a guide page opens with its first part open and the rest folded`, parts.length > 4 && parts[0] && !parts.slice(1).some(Boolean), JSON.stringify(parts)); await shot("guide");
  await page.evaluate(() => document.querySelectorAll(".body summary")[1].scrollIntoView({ block: "center", behavior: "instant" })); await wait(200); const s = await box(".body section:nth-of-type(2) summary"); await page.touchscreen.tap(s.left + 40, s.top + 30); check(`${at}: a tap on a heading opens it`, await until(() => document.querySelectorAll(".body details")[1].open));
  check(`${at}: no errors`, !bad.length, bad.join(" | ")); await page.close();
}
{ // on a computer nothing is folded
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 800 }); await page.evaluateOnNewDocument(() => { try { localStorage.setItem("starmap.welcomed", "1"); } catch { /* none */ } }); await page.goto(url); await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 60000 }); await wait(500);
  check("a computer: every chapter is open, with no buttons to fold it", await page.evaluate(() => document.querySelector("#lp-idea .lp-cols").getClientRects().length > 0 && [...document.querySelectorAll(".sec-fold, .start-more, .fold-more, .fold-grip, .loc-fold, #view-btn")].every((e) => !e.getClientRects().length)));
  await page.goto(`${url}/guide/constellations/orion/`); check("a computer: a guide page is open from top to bottom", await page.$$eval(".body details", (l) => l.length > 4 && l.every((d) => d.open) && !l[0].querySelector("summary").getClientRects().length));
}
await browser.close(); process.exit(results.every(Boolean) ? 0 : 1);
