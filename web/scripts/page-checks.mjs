// Browser checks for the full-screen pages (Satellites, Planetary systems, Space news). Used with the sample data
// by shots.mjs, and with the real data by live-check.mjs.
export async function checkPages(page, { check, wait, out, prefix, url }) {
  const click = (s) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error(`missing ${q}`); e.click(); }, s);
  const state = () => page.evaluate(() => window.starmap.page);
  const ready = () => page.waitForFunction(() => document.querySelector("#page.ready"), { timeout: 45000 }).then(() => true).catch(() => false);
  const text = (s) => page.$eval(s, (e) => e.innerText).catch(() => "");
  const has = (...ids) => page.evaluate((l) => { const got = JSON.parse(localStorage.getItem("starmap.badges") ?? "[]"); return l.every((x) => got.includes(x)); }, ids);
  const shot = (n) => page.screenshot({ path: `${out}/${prefix}-${n}.png` });
  /** Nothing important may stick out of the window or sit on top of something else. */
  const fits = (sels) => page.evaluate((list) => list.flatMap((s) => [...document.querySelectorAll(s)]).filter((e) => e.offsetParent !== null || getComputedStyle(e).position === "fixed").map((e) => e.getBoundingClientRect()).every((r) => r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1), sels);

  // ---------------------------------------------------------------- satellites
  await page.evaluate(() => window.starmap.pages.open("satellites"));
  check(`${prefix}: satellites page loads its data`, await ready());
  await wait(1500);
  let s = await state();
  check(`${prefix}: satellites: all of them show at first`, s.total > 5000 && s.visible === s.total, `${s.visible} of ${s.total}`);
  check(`${prefix}: satellites has its own link`, await page.evaluate(() => location.hash === "#satellites"));
  check(`${prefix}: satellites: panels fit the screen`, await fits([".sat-side", ".sat-time", ".pg-head"]));
  await shot("20-satellites");
  // each kind of orbit: only satellites at the right height are left
  for (const [id, lo, hi] of [["LEO", 100, 2300], ["MEO", 1500, 37000], ["GEO", 34000, 38000]]) {
    await click(`[data-orbit="${id}"]`); await wait(250);
    const r = await page.evaluate((id) => { const sc = window.starmap.pages.handle.scene; const g = sc.sats.map((x, i) => [x, i]).filter(([x]) => x.orbit === id).slice(0, 60).map(([, i]) => sc.state(i)?.altitude).filter((a) => a !== undefined); return { n: window.starmap.page.visible, want: sc.sats.filter((x) => x.orbit === id).length, min: Math.min(...g), max: Math.max(...g) }; }, id);
    check(`${prefix}: satellites: ${id} shows that orbit only, at the right height`, r.n === r.want && r.n > 0 && r.min > lo && r.max < hi, JSON.stringify(r));
  }
  await wait(1800); await shot("21-geo");
  await click('[data-orbit="ALL"]');
  await click("[data-above]"); await wait(300);
  s = await state();
  check(`${prefix}: satellites: "Above me now" keeps a small part`, s.above && s.visible > 0 && s.visible < s.total / 3, `${s.visible}`);
  await click("[data-above]");
  // search and the card
  await page.type(".sat-search input", "iss"); await wait(200);
  await page.keyboard.press("Enter"); await wait(2600);
  s = await state();
  const card = await text(".sat-card");
  check(`${prefix}: satellites: searching "iss" opens the space station`, /ISS|ZARYA/.test(s.selected ?? "") && /km\/h/.test(card), s.selected);
  const h = Number((/([\d,]+) km\n/.exec(card)?.[1] ?? "0").replace(/,/g, ""));
  check(`${prefix}: satellites: the ISS is about 400 km up`, h > 350 && h < 480, `${h} km`);
  check(`${prefix}: satellites: visible passes are worked out`, /See it from/.test(card) && !/Working it out/.test(card) && (/high/.test(card) || /No visible passes/.test(card)));
  await shot("22-iss");
  // the marker on screen is where the satellite is drawn
  const off = await page.evaluate(() => { const sc = window.starmap.pages.handle.scene, p = sc.stage.project(sc.at(sc.selected)); return p ? { x: p.x, y: p.y, w: innerWidth, h: innerHeight } : null; });
  check(`${prefix}: satellites: the chosen one is in view`, !!off && off.x > 0 && off.x < off.w && off.y > 0 && off.y < off.h, JSON.stringify(off));
  await click("[data-follow]"); await wait(2500);
  check(`${prefix}: satellites: riding along`, (await state()).following); await shot("23-ride");
  await click("[data-follow]");
  await click('[data-speed="600"]'); const t0 = (await state()).time; await wait(1500); const t1 = (await state()).time;
  check(`${prefix}: satellites: time runs faster`, t1 - t0 > 60e3, `${Math.round((t1 - t0) / 1000)} s`);
  await click("[data-pause]"); const p0 = (await state()).time; await wait(500);
  check(`${prefix}: satellites: time can be paused`, (await state()).time === p0);
  await click('[data-speed="1"]'); await wait(200);
  check(`${prefix}: satellites: Live returns to now`, await page.evaluate(() => Math.abs(window.starmap.page.time - Date.now()) < 5000));
  check(`${prefix}: satellites: finding the station, riding along and seeing each orbit earn badges`, await has("satellites", "station", "ride"));
  await click('[data-orbit="HEO"]'); await wait(100);
  check(`${prefix}: satellites: the fourth orbit completes "All the way up"`, await has("orbits"));
  await page.evaluate(() => window.starmap.pages.handle.pick(25544)); await wait(200);
  await page.keyboard.press("Escape"); await wait(150);
  check(`${prefix}: satellites: Escape closes the card first`, (await state())?.selected === null);
  await page.keyboard.press("Escape"); await wait(200);
  check(`${prefix}: satellites: then the page`, await page.evaluate(() => !window.starmap.page && document.querySelector("#page").hidden && !document.body.classList.contains("in-page") && location.hash !== "#satellites"));

  // ---------------------------------------------------------------- planetary systems
  await page.evaluate(() => window.starmap.pages.open("planets"));
  check(`${prefix}: planets page loads its data`, await ready());
  await wait(2200);
  s = await state();
  check(`${prefix}: planets: opens on TRAPPIST-1 with seven worlds`, s.system === "TRAPPIST-1" && s.planets === 7, JSON.stringify(s));
  await shot("24-planets");
  check(`${prefix}: planets: the famous systems are all there by name`, s.missing.length === 0, s.missing.join(", "));
  const d0 = s.days; await wait(500);
  check(`${prefix}: planets: they move`, (await state()).days > d0);
  await click("[data-planet]:nth-child(4)"); await wait(2300);
  s = await state();
  check(`${prefix}: planets: tapping e shows its card`, s.selected === "TRAPPIST-1 e" && /liquid water/.test(await text(".wo-card")), s.selected);
  await shot("25-planet");
  await click("[data-card-close]");
  check(`${prefix}: planets: the letters are explained`, /starting at b/.test(await text("[data-letters]")) && /Planet b/.test(await text("[data-chips]")));
  // side by side: every planet, and Earth, on screen and clear of the list
  await click('[data-mode="sizes"]'); await wait(1900);
  const outside = () => page.evaluate(() => { const sc = window.starmap.pages.handle.scene, side = document.querySelector(".wo-side"), w = innerWidth, left = w < 700 ? 0 : side.getBoundingClientRect().right; return sc.worlds.map((x) => sc.stage.project(x.mesh.position)).map((p) => (p ? [Math.round(p.x), Math.round(p.y)] : null)).filter((p) => !p || p[0] < left || p[0] > w || p[1] < 60 || p[1] > innerHeight); });
  let row = await outside();
  for (let k = 0; k < 30 && row.length; k++) { await wait(500); row = await outside(); } // the camera may still be on its way on a slow machine

  check(`${prefix}: planets: side by side, all of them in view`, (await state()).mode === "sizes" && row.length === 0, JSON.stringify(row));
  await shot("25-side-by-side");
  if (await page.evaluate(() => getComputedStyle(document.querySelector("[data-toggle-list]")).display !== "none" && !document.querySelector(".wo-side").classList.contains("open"))) await click("[data-toggle-list]");
  await click("[data-home]"); await wait(1900);
  s = await state();
  check(`${prefix}: planets: our own Solar System to compare with`, s.system === "Solar System" && s.planets === 8 && await page.$eval("[data-sky]", (e) => e.offsetParent === null) && /Saturn/.test(await text("[data-chips]")));
  await shot("25-solar-system");
  await click('[data-mode="orbits"]');
  check(`${prefix}: planets: a mild planet and the line-up earn badges`, await has("planets", "goldilocks", "sizes"));
  if (await page.evaluate(() => getComputedStyle(document.querySelector("[data-toggle-list]")).display !== "none" && !document.querySelector(".wo-side").classList.contains("open"))) await click("[data-toggle-list]");
  for (const id of await page.$$eval("[data-preset]", (l) => l.map((b) => b.dataset.preset))) { await click(`[data-preset="${id}"]`); if (!((await state()).listed > 0)) check(`${prefix}: planets: list "${id}" has stars`, false); }
  await page.evaluate(() => { const i = document.querySelector(".wo-search"); i.value = "kepler-90"; i.dispatchEvent(new Event("input")); });
  await click("[data-sys]"); await wait(1800);
  s = await state();
  check(`${prefix}: planets: search finds Kepler-90 and its eight planets`, s.system === "Kepler-90" && s.planets === 8, JSON.stringify(s));
  await click("[data-sky]"); await wait(900);
  check(`${prefix}: planets: "Show it in our sky" goes to the sky map`, await page.evaluate(() => !window.starmap.page && !document.body.classList.contains("in-page")));

  // ---------------------------------------------------------------- news
  await page.evaluate(() => window.starmap.pages.open("news"));
  check(`${prefix}: news page loads`, await ready());
  s = await state();
  check(`${prefix}: news: headlines and launches`, s.news > 5 && s.launches > 0, JSON.stringify(s));
  check(`${prefix}: news: every headline links out safely`, await page.$$eval(".nw-list a", (l) => l.length > 5 && l.every((a) => a.href.startsWith("https://") && a.rel.includes("noopener"))));
  check(`${prefix}: news: nothing wider than the screen`, await page.$eval(".nw", (e) => e.scrollWidth <= e.clientWidth + 1));
  await shot("26-news");
  await click("[data-close]"); await wait(150);
  check(`${prefix}: news closes`, await page.evaluate(() => !window.starmap.page));

  // ---------------------------------------------------------------- films
  await page.evaluate(() => window.starmap.pages.open("films"));
  check(`${prefix}: films page loads`, await ready());
  await wait(600);
  check(`${prefix}: films: every one has its picture and two downloads`, await page.$$eval(".fm article", async (l) => {
    const seen = await Promise.all(l.map((a) => { const i = new Image(); i.src = a.querySelector("video").poster; return i.decode().then(() => i.naturalWidth > 900, () => false); }));
    return l.length === 8 && seen.every(Boolean) && l.every((a) => { const [big, small] = a.querySelectorAll(".fm-get a"); return /^https:.*-4k\.mp4$/.test(big.href) && /-1080p\.mp4$/.test(small.href) && small.hasAttribute("download"); });
  }));
  check(`${prefix}: films: every object in 4K`, await page.$$eval(".fm-things li", async (l) => (await Promise.all(l.map((e) => { const i = new Image(); i.src = e.querySelector("img").src; return i.decode().then(() => i.naturalWidth >= 640 && /-4k\.jpg$/.test(e.querySelector("a").href), () => false); }))).filter(Boolean).length) === 34);
  check(`${prefix}: films: nothing wider than the screen`, await page.$eval(".fm", (e) => e.scrollWidth <= e.clientWidth + 1));
  // the films themselves are only there on the live site, or when copied into dist/films
  const film = await page.evaluate(async () => { const v = document.querySelector('[data-film="orbits"] video'); v.muted = true; v.parentElement.querySelector(".fm-play").click(); for (let i = 0; i < 40 && v.currentTime < 0.2 && !v.error; i++) await new Promise((r) => setTimeout(r, 250)); return { t: v.currentTime, wide: v.videoWidth, said: !v.closest("article").querySelector(".fm-bad").hidden }; });
  check(`${prefix}: films: one plays, or says why not`, (film.t > 0.1 && film.wide === 1920) || film.said, JSON.stringify(film));
  await shot("27-films");
  await page.keyboard.press("Escape"); await wait(150);
  check(`${prefix}: films closes with Escape`, await page.evaluate(() => !window.starmap.page));
  void url;
}
