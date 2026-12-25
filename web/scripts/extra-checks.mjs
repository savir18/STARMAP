// Browser checks for the hub tabs, the Moon, other worlds, listening, the hologram and the offline panel.
export async function checkExtras(page, { check, wait, out, prefix }) {
  const click = (s) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error(`missing ${q}`); e.click(); }, s);
  const shot = (n) => page.screenshot({ path: `${out}/${prefix}-${n}.png` });
  const text = (s) => page.$eval(s, (e) => e.innerText).catch(() => "");
  const has = (id) => page.evaluate((x) => JSON.parse(localStorage.getItem("starmap.badges") ?? "[]").includes(x), id);
  const fits = (sel) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; }, sel);
  const start = (g) => page.evaluate((x) => window.starmap.start(x), g);

  for (const t of ["discover", "learn", "games", "badges"]) {
    await start(t); await wait(250);
    const s = await page.evaluate((t) => ({ hash: location.hash, on: [...document.querySelectorAll("#playpanel [data-pane]")].filter((e) => !e.hidden).map((e) => e.dataset.pane).join() }), t);
    check(`${prefix}: the ${t} tab opens alone, with its own link`, s.on === t && s.hash === `#${t}`, JSON.stringify(s));
    const spill = await page.evaluate(() => { const p = document.querySelector("#playpanel"); for (const a of p.getAnimations({ subtree: true })) if (a.effect?.getTiming().iterations !== Infinity) a.finish(); return p.scrollWidth - p.clientWidth; });
    check(`${prefix}: the ${t} tab has nothing cut off at the side`, spill <= 1, `${spill}px`);
    await shot(`40-tab-${t}`);
  }

  await start("moon"); await wait(300);
  check(`${prefix}: Moon: panel fits and names a phase`, (await fits("#moonpanel")) && /moon|quarter|crescent|gibbous/i.test(await text(".moon-hero b")), await text(".moon-hero b"));
  const m0 = await text(".moon-nav b"), n0 = await page.$$eval("[data-moon-day]", (l) => l.length);
  check(`${prefix}: Moon: a picture for every day of the month`, n0 === await page.evaluate(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }), String(n0));
  await shot("41-moon");
  await click('[data-moon-step="1"]'); await click('[data-moon-day="12"]');
  check(`${prefix}: Moon: other months and days`, (await text(".moon-nav b")) !== m0 && await page.$eval('[data-moon-day="12"]', (e) => e.getAttribute("aria-pressed") === "true"));
  check(`${prefix}: Moon: badge`, await has("moon"));
  await click("[data-moon-show]"); await wait(1500);
  check(`${prefix}: Moon: shown in the sky on that day`, await page.evaluate(() => document.querySelector("#moonpanel").hidden && window.starmap.cam.observer.date.getDate() === 12 && /Moon/.test(document.querySelector("#details").innerText)));
  await shot("42-moon-sky");

  // a card of a tab, opened and closed again, leaves you where you were
  await start("discover"); await wait(150); await click('[data-game="moon"]'); await wait(250);
  check(`${prefix}: a panel has a cross and takes the keyboard's place`, await page.evaluate(() => !!document.querySelector("#moonpanel .pop-x") && document.activeElement?.id === "moonpanel"));
  await click("#moonpanel .pop-x"); await wait(200);
  check(`${prefix}: its cross goes back to the tab it came from`, await page.evaluate(() => document.querySelector("#moonpanel").hidden && !document.querySelector("#playpanel").hidden && location.hash === "#discover"));
  await click('[data-game="calendar"]'); await wait(250); await page.keyboard.press("Escape"); await wait(200);
  check(`${prefix}: and so does Escape`, await page.evaluate(() => document.querySelector("#calpanel").hidden && !document.querySelector("#playpanel").hidden && document.activeElement?.dataset.game === "calendar"));
  await page.keyboard.press("Escape"); await wait(200);
  check(`${prefix}: Escape again goes back to the sky`, await page.evaluate(() => document.querySelector("#playpanel").hidden));
  // Escape leaves a tour, a game or a round, and Ctrl+C is not a shortcut of ours
  for (const g of ["con", "hunt", "listen", "meteors"]) { await start(g); await wait(350); if (g === "meteors") { await click("[data-shower]"); await wait(300); } await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Escape"); await wait(200); }
  check(`${prefix}: Escape leaves games and rounds`, await page.evaluate(() => ["#quizcard", "#huntcard", "#listenbar", "#meteorbar"].every((q) => document.querySelector(q)?.hidden !== false)));
  const lines0 = await page.evaluate(() => JSON.parse(localStorage.getItem("starmap.settings") ?? "{}").showLines);
  await page.keyboard.down("Control"); await page.keyboard.press("c"); await page.keyboard.up("Control");
  check(`${prefix}: Ctrl+C leaves the sky alone`, (await page.evaluate(() => JSON.parse(localStorage.getItem("starmap.settings") ?? "{}").showLines)) === lines0);
  // a kinder search
  for (const [q, want] of [["betelguese", /betelgeuse/i], ["north star", /polaris/i], ["evening star", /venus/i]]) {
    await page.evaluate((q) => { const i = document.querySelector("#search"); i.focus(); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); }, q); await wait(350);
    const t = await text("#results"); check(`${prefix}: search "${q}"`, want.test(t.split("\n")[0]), t.slice(0, 60));
  }
  await page.evaluate(() => { const i = document.querySelector("#search"); i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); i.blur(); });

  await start("worlds"); await wait(200);
  await page.evaluate(() => { const d = document.querySelector("#worlds-date"); d.value = "2005-06-15"; d.dispatchEvent(new Event("change")); });
  const w = await text("#worlds-body");
  check(`${prefix}: other worlds: age, weight and jump on all eight`, (await page.$$eval(".worlds li", (l) => l.length)) === 8 && /years old here/.test(w) && /1\.7 kg/.test(w), w.slice(0, 80));
  check(`${prefix}: other worlds: panel fits, badge earned`, (await fits("#worldspanel")) && await has("worlds"));
  await shot("43-worlds");
  await page.keyboard.press("Escape");

  await page.evaluate(() => { window.starmap.setView("planetarium"); window.starmap.cam.fovDeg = 90; });
  await start("listen"); await wait(3500);
  check(`${prefix}: listening: a line sweeps over the stars`, /Playing \d+ stars/.test(await text("#listenbar-text")) && await page.$eval("#listen", (e) => !e.hidden && e.width > 0), await text("#listenbar-text"));
  await shot("44-listen");
  await wait(13500);
  check(`${prefix}: listening: ends by itself and earns its badge`, (await page.$eval("#listen", (e) => e.hidden)) && await has("listen"));
  await click("#listenbar-again"); await wait(300); await click("#listenbar-stop");
  check(`${prefix}: listening: stops at once`, await page.evaluate(() => document.querySelector("#listen").hidden && document.querySelector("#listenbar").hidden));

  await start("listen"); await wait(300); await page.evaluate(() => window.starmap.setView("map"));
  check(`${prefix}: listening: stops when you go to another view`, await page.evaluate(() => document.querySelector("#listen").hidden && document.querySelector("#listenbar").hidden));
  await page.evaluate(() => window.starmap.setView("planetarium"));

  await start("hologram");
  const holo = await page.waitForFunction(() => document.querySelector("#hologram canvas"), { timeout: 20000 }).then(() => true).catch(() => false);
  check(`${prefix}: hologram opens with its settings`, holo && /Pyramid/.test(await text("#hologram")));
  await click('#hologram [data-h="start"]'); await wait(2500);
  check(`${prefix}: hologram: badge once it starts`, await has("hologram")); await shot("45-hologram");
  const lit = await page.evaluate(() => { const c = document.querySelector("#hologram canvas"), t = document.createElement("canvas"); t.width = t.height = 60; const x = t.getContext("2d"); x.drawImage(c, 0, 0, 60, 60); const d = x.getImageData(0, 0, 60, 60).data, q = [0, 0, 0, 0]; for (let j = 0; j < 60; j++) for (let i = 0; i < 60; i++) { const k = 4 * (j * 60 + i), l = d[k] + d[k + 1] + d[k + 2]; const u = i - 30, v = j - 30; q[Math.abs(u) > Math.abs(v) ? (u > 0 ? 0 : 1) : (v > 0 ? 2 : 3)] += l; } return q; });
  check(`${prefix}: hologram: all four sides are lit`, lit.every((v) => v > 300), lit.join(" "));
  await page.evaluate(() => window.starmap.closeHologram()); await wait(300);
  check(`${prefix}: hologram closes and the map draws again`, await page.evaluate(() => !document.body.classList.contains("in-holo")));

  // opened a second time, one tap must still count once
  await start("hologram"); await page.waitForFunction(() => document.querySelector('#hologram [data-h="guide"]'), { timeout: 20000 });
  await click('#hologram [data-h="guide"]');
  check(`${prefix}: hologram opened again: a tap counts once`, await page.$eval("#hologram [data-guide]", (e) => !e.hidden));
  await page.evaluate(() => window.starmap.closeHologram()); await wait(200);

  await start("offline"); await wait(1200);
  check(`${prefix}: offline: shows sizes to choose from`, (await fits("#offlinepanel")) && /MB/.test(await text("#offline-body")), (await text("#offline-body")).slice(0, 80));
  await shot("46-offline");
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.starmap.setView("objects")); await wait(1200);
  const t = await page.evaluate(async () => { const l = [...document.querySelectorAll("img[src*='thumbs/']")]; await Promise.all(l.map((i) => { i.loading = "eager"; return i.decode().catch(() => {}); })); return [l.length, l.filter((i) => i.naturalWidth > 0).length]; });
  check(`${prefix}: every famous object has its picture`, t[0] >= 30 && t[0] === t[1], t.join(" of "));

  // ---------------------------------------------------------------- 4K
  // saved pictures are caught here instead of being downloaded
  await page.evaluate(() => { window.saved = []; const was = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download && this.href.startsWith("blob:")) { const i = new Image(); i.src = this.href; window.saved.push(i.decode().then(() => [this.download, i.naturalWidth, i.naturalHeight])); } else was.call(this); }; });
  const last = () => page.evaluate(async () => (await window.saved.at(-1)) ?? null), until = async (f) => { for (let i = 0; i < 240; i++) { const r = await f(); if (r) return r; await wait(250); } return null; };
  await page.evaluate(() => [...document.querySelectorAll('[data-id="vega"]')].at(-1).click()); await wait(1500);
  check(`${prefix}: 4K: an object offers its picture and video`, (await page.$$(".ov-uhd button")).length === 4);
  await page.click('.ov-uhd [data-act="video"]'); await wait(400);
  check(`${prefix}: 4K: they open here`, await page.$eval("dialog.inside video", (v) => /films\/starloom-vega-1080p\.mp4$/.test(v.src) || v.src.startsWith("blob:")));
  await page.keyboard.press("Escape"); await wait(300);
  check(`${prefix}: 4K: and closing it leaves the object open`, await page.evaluate(() => !document.querySelector("dialog.inside") && !document.querySelector(".ov-viewer").hidden));
  await page.click('.ov-uhd [data-act="shot"]');
  let got = await until(last); check(`${prefix}: 4K: this view of an object is saved at 3840 × 2160`, got?.[1] === 3840 && got[2] === 2160, JSON.stringify(got));
  await until(async () => /Saved/.test(await text(".ov-uhd p")));
  await page.evaluate(() => { window.saved = []; document.querySelector('[data-act="back"]').click(); window.starmap.setView("planetarium"); }); await wait(500);
  const before = await page.evaluate(() => document.querySelector("#gl").width);
  await page.evaluate(() => document.querySelector('#layers [data-toggle="uhd"]').click()); await wait(300);
  const big = await page.evaluate(() => { const c = document.querySelector("#gl"); return Math.max(c.width, c.height); });
  check(`${prefix}: 4K: quality draws at 3840 pixels`, big >= Math.min(3840, 4 * page.viewport().height), String(big));
  await page.evaluate(() => document.querySelector("#sky-shot").click());
  got = await until(last); check(`${prefix}: 4K: the sky is saved`, got && Math.max(got[1], got[2]) === 3840 && Math.min(got[1], got[2]) === 2160, JSON.stringify(got));
  await page.evaluate(() => document.querySelector('#layers [data-toggle="uhd"]').click()); await wait(300);
  check(`${prefix}: 4K: and back to automatic`, (await page.evaluate(() => document.querySelector("#gl").width)) === before);

  // ---------------------------------------------------------------- articles
  await page.evaluate(() => {
    window.realFetch = window.fetch; const say = (o) => Promise.resolve(new Response(JSON.stringify(o)));
    window.fetch = (u, o) => { u = String(u); if (!/wikipedia\.org/.test(u)) return window.realFetch(u, o); if (/imageinfo/.test(u)) return say({});
      if (/page\/summary/.test(u)) return say({ title: "Vega", description: "star", extract: "Vega is a bright star.", content_urls: {} });
      return say({ query: { pages: [{ title: "Vega", extract: "Vega is a bright star.\n\n== Name ==\nIt is Arabic.\n\n== References ==\nx" }] } }); };
  });
  await page.evaluate(() => { window.starmap.setView("map"); const i = document.querySelector("#search"); i.focus(); i.value = "Altair"; i.dispatchEvent(new Event("input", { bubbles: true })); }); await wait(500);
  await page.keyboard.press("Enter"); await until(() => page.evaluate(() => !document.querySelector("#wiki").hidden)); 
  const read = await page.evaluate(() => { const b = document.querySelector("#wiki button"); if (!b || document.querySelector("#wiki").hidden) return "no summary"; b.click(); return ""; }); await wait(400);
  const got2 = read || await page.$eval("dialog.inside", (e) => [...e.querySelectorAll(".in-text > *")].map((x) => x.textContent).join("|") + "|" + e.querySelectorAll("a").length);
  check(`${prefix}: articles: the whole Wikipedia article opens here`, got2 === "Vega is a bright star.|Name|It is Arabic.|0", got2);
  await shot("48-article"); await page.keyboard.press("Escape"); await wait(250);
  await page.evaluate(() => { window.fetch = window.realFetch; });
  await page.evaluate(() => { const i = document.querySelector("#search"); i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); i.blur(); window.starmap.setView("planetarium"); });
}
