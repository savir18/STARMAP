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
  const made = await page.evaluate(() => { const sc = window.starmap.pages.handle.scene, r = (n) => sc.worlds.find((w) => w.planet.name === n).r; return [sc.star.geometry.parameters.radius / r("Jupiter"), r("Jupiter") / r("Earth")]; });
  check(`${prefix}: planets: true sizes: the Sun is 9.7 Jupiters wide, Jupiter 11 Earths`, Math.abs(made[0] - 9.73) < 0.1 && Math.abs(made[1] - 11.21) < 0.1, JSON.stringify(made));
  await click('[data-mode="real"]'); await wait(1900);
  const far = await page.evaluate(() => { const sc = window.starmap.pages.handle.scene, w = (n) => sc.worlds.find((x) => x.planet.name === n), d = (n) => w(n).mesh.position.length(); return [d("Neptune") / d("Earth"), sc.worlds.length, w("Neptune").r / d("Neptune")]; });
  check(`${prefix}: planets: true distances: Neptune is 30 times as far as Earth`, far[0] > 29 && far[0] < 31.2 && far[1] === 8 && far[2] < 1e-4, JSON.stringify(far));
  check(`${prefix}: planets: true distances: names do not cover each other`, await page.evaluate(() => { const r = [...document.querySelectorAll(".wo-tag.planet")].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && +getComputedStyle(e).opacity > 0.1).map((e) => e.getBoundingClientRect()); return r.length > 2 && !r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 4 && b.left < a.right - 4 && a.top < b.bottom - 4 && b.top < a.bottom - 4)); }));
  await shot("25-true-distances");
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
await page.click('.nw-list [data-story="0"]'); await wait(150);
  check(`${prefix}: news: a headline opens its summary here, with the address of the story as text`, await page.$eval("dialog.inside", (e) => [...e.querySelectorAll(".in-text p")].every((p) => p.textContent.length > 5) && /^[a-z0-9.-]+\.[a-z]+\/./i.test(e.querySelector(".in-url").textContent) && !e.querySelector("a")));
  await page.keyboard.press("Escape"); await wait(200);
  check(`${prefix}: news: Escape closes the summary, not the page`, await page.evaluate(() => !document.querySelector("dialog.inside") && window.starmap.page?.name === "news"));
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
    return l.length === 8 && seen.every(Boolean) && l.every((a) => { const small = a.querySelector(".fm-get a"); return a.querySelector("[data-watch]") && a.querySelector("[data-get]") && /-1080p\.mp4$/.test(small.href) && small.hasAttribute("download"); });
  }));
  check(`${prefix}: films: every object in 4K`, await page.$$eval(".fm-things li", async (l) => (await Promise.all(l.map((e) => { const i = new Image(); i.src = e.querySelector("img").src; return i.decode().then(() => i.naturalWidth >= 640 && e.querySelectorAll("span [data-show]").length === 2, () => false); }))).filter(Boolean).length) === 34);
  check(`${prefix}: films: nothing wider than the screen`, await page.$eval(".fm", (e) => e.scrollWidth <= e.clientWidth + 1));
  // the films themselves are only there on the live site, or when copied into dist/films
  const film = await page.evaluate(async () => { const v = document.querySelector('[data-film="orbits"] video'); v.muted = true; v.parentElement.querySelector(".fm-play").click(); for (let i = 0; i < 40 && v.currentTime < 0.2 && !v.error; i++) await new Promise((r) => setTimeout(r, 250)); const bad = v.closest("article").querySelector(".fm-bad"); for (let i = 0; i < 20 && v.error && bad.hidden; i++) await new Promise((r) => setTimeout(r, 100)); return { t: v.currentTime, wide: v.videoWidth, said: !bad.hidden }; });
  check(`${prefix}: films: one plays, or says why not`, (film.t > 0.1 && film.wide === 1920) || film.said, JSON.stringify(film));
  await shot("27-films");
  // the viewer: the 4K files come from another server; a film in the build stands in for them when there is one
  await page.evaluate(async () => {
    const real = window.fetch; window.realFetch = real;
    const here = /video/.test((await real("./films/collision-1080p.mp4", { method: "HEAD" })).headers.get("content-type") ?? ""); // without films in the build, the real file is fetched
    window.fetch = (u, o) => (here && /-4k\.mp4$/.test(String(u)) ? real("./films/collision-1080p.mp4", o) : real(u, o));
    window.saves = []; const was = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.saves.push(this.download); else was.call(this); };
  });
  const until = async (f, ms = 60000) => { for (const t = Date.now(); Date.now() - t < ms;) { const r = await page.evaluate(f); if (r) return r; await wait(200); } return null; };
  const say = () => page.$eval("dialog.inside .in-say", (e) => e.textContent), tabs = page.browser(), before = (await tabs.pages()).length;
  await page.evaluate(() => document.querySelector('[data-object="vega"] [data-show="video"]').click());
  const vid = await until(() => { const v = document.querySelector("dialog.inside video"); return v?.src.startsWith("blob:") && v.currentTime > 0 && !v.paused ? { t: v.currentTime, w: v.videoWidth } : null; });
  const seen = await page.evaluate(() => { const v = document.querySelector('dialog.inside video'), r = v.getBoundingClientRect(); return r.height > innerHeight * 0.4 && getComputedStyle(v).visibility === 'visible' && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === v; });
  check(`${prefix}: films: a 4K video plays inside the site, in full view`, seen && vid?.w >= 1920, JSON.stringify(vid) + (await say()));
  await page.evaluate(() => [...document.querySelectorAll("dialog.inside footer button")].find((b) => /Download/.test(b.textContent)).click());
  check(`${prefix}: films: and downloads without leaving it`, (await until(() => window.saves[0])) === "starloom-vega-4k.mp4", JSON.stringify(await page.evaluate(() => window.saves)));
  await page.evaluate(() => document.querySelector("dialog.inside footer button").click()); await wait(200);
  check(`${prefix}: films: its picture is one tap away`, await page.$eval("dialog.inside .in-pic .big", (i) => /starloom-vega-4k\.jpg$/.test(i.src)));
  check(`${prefix}: films: the viewer fits the screen`, await page.$eval("dialog.inside", (e) => { const r = e.getBoundingClientRect(); return r.width <= innerWidth + 1 && r.height <= innerHeight + 1 && e.scrollWidth <= e.clientWidth + 1 && [...e.querySelectorAll("button:not([hidden])")].filter((b) => b.getClientRects().length).every((b) => { const q = b.getBoundingClientRect(); return q.left >= 0 && q.right <= innerWidth + 1 && q.bottom <= innerHeight + 1; }); }));
  await page.goBack(); await wait(300);
  check(`${prefix}: films: the back button closes the viewer and stays on the page`, await page.evaluate(() => !document.querySelector("dialog.inside") && window.starmap.page?.name === "films"));
  await page.evaluate(() => document.querySelector('[data-object="m31"] [data-show="picture"]').click()); await wait(1500); await shot("27-viewer"); await page.keyboard.press("Escape"); await wait(250);
  check(`${prefix}: films: Escape closes the viewer, not the page`, await page.evaluate(() => !document.querySelector("dialog.inside") && window.starmap.page?.name === "films"));
  check(`${prefix}: films: no new tab was opened`, (await tabs.pages()).length === before);
  await page.evaluate(() => { window.fetch = window.realFetch; });
  await page.keyboard.press("Escape"); await wait(150);
  check(`${prefix}: films closes with Escape`, await page.evaluate(() => !window.starmap.page));
  void url;
}
