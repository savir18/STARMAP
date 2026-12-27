// Browser checks for getting around: Back, the address, what is on screen when places change, and the first visit.
export async function checkNav(page, { check, wait, out, prefix }) {
  const shot = (n) => page.screenshot({ path: `${out}/${prefix}-${n}.png` });
  const click = (s) => page.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error(`missing ${q}`); e.click(); }, s);
  const phone = prefix === "phone", steps = () => page.evaluate(() => (history.state?.trail ?? []).length), at = () => page.evaluate(() => location.hash);
  const until = async (f, ...a) => { for (const t = Date.now(); Date.now() - t < 8000;) { if (await page.evaluate(f, ...a)) return true; await wait(120); } return false; };
  const isAt = (h) => until((x) => location.hash === x, h), back = async (h) => { await page.evaluate(() => history.back()); return isAt(h); };
  const hidden = (s) => page.evaluate((q) => { const e = document.querySelector(q); return e.hidden || getComputedStyle(e).display === "none"; }, s);
  await page.evaluate(() => { window.starmap.pages.close(); window.starmap.setView("map"); if (!document.querySelector("#playpanel").hidden) document.querySelector("#hub-close").click(); document.querySelector("#close-details").click(); }); await wait(500);
  // a tab covers whatever was there before it: ask what is really on top, not only whether it opened
  const covered = () => page.evaluate(() => { const h = document.querySelector("#playpanel"), r = document.querySelector(".rail").getBoundingClientRect(), wide = innerWidth > 720, L = wide ? r.right + 10 : 6, T = wide ? 70 : 10, B = wide ? innerHeight - 6 : r.top - 6; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const e = document.elementFromPoint(L + (innerWidth - L - 6) * i / 10, T + (B - T) * j / 10); if (e && !h.contains(e) && !e.closest(".rail, .topbar, .toast")) return e.id || String(e.className) || e.tagName; } return h.hidden ? "the tab is closed" : ""; });
  for (const [from, tabs] of [["objects", ["discover", "learn", "games", "badges"]], ["an open object", ["discover"]], ["constellations in depth", ["learn"]], ["the constellation maker", ["games"]], ["tonight", ["discover"]], ["nearby stars", ["discover"]]]) for (const tab of tabs) {
    await page.evaluate((f) => { const S = window.starmap; if (f === "constellations in depth") S.start("depth"); else if (f === "the constellation maker") S.start("maker"); else S.setView(f === "tonight" ? "horizon" : f === "nearby stars" ? "space" : "objects"); }, from); await wait(400);
    if (from === "an open object") { await click('.ov-card[data-id="m16"]'); await wait(700); }
    await click(`.rail [data-hub="${tab}"]`); await wait(700); let over = await covered(); for (let k = 0; over && k < 12; k++) { await wait(250); over = await covered(); }
    check(`${prefix}: ${tab} opens on top when you come from ${from}`, !over, over); await click("#hub-close"); await wait(250);
  }
  for (const s of ["#depth-exit", "#maker-exit"]) await page.evaluate((q) => { const e = document.querySelector(q); if (e?.getClientRects().length) e.click(); }, s);
  await page.evaluate(() => { window.starmap.setView("objects"); document.querySelector("#objects-view [data-act=back]")?.click(); window.starmap.setView("map"); }); await wait(500);
  // a window on top of a tab, closed with a real tap: that once closed the tab as well, went back twice and left the site
  await click('.rail [data-hub="badges"]'); await isAt("#badges"); await wait(500);
  for (const how of ["cross", "tap beside it", "Escape", "back button"]) {
    await click('#account [data-acc="privacy"]'); await wait(400);
    if (how === "cross") await page.click("dialog.inside .pg-close"); else if (how === "tap beside it") await page.mouse.click(4, 4); else if (how === "Escape") await page.keyboard.press("Escape"); else await page.evaluate(() => history.back());
    await wait(1200);
    const left = await page.evaluate(() => ({ at: location.href.startsWith("http") ? location.hash : "off the site", open: !!document.querySelector("dialog.inside"), tab: document.querySelector("#playpanel")?.hidden === false })).catch((e) => ({ at: String(e) }));
    check(`${prefix}: closing a window over a tab leads back to the tab (${how})`, left.at === "#badges" && !left.open && left.tab, JSON.stringify(left));
    if (left.at === "off the site") return;
  }
  await click("#hub-close"); await isAt("#map"); await wait(300);
  const base = await steps();
  await page.evaluate(() => window.starmap.setView("planetarium")); await isAt("#planetarium"); await page.evaluate(() => window.starmap.setView("map")); await isAt("#map");
  check(`${prefix}: back: going between views of the sky does not pile up steps`, await steps() === base, `${base} → ${await steps()}`);
  await click('[data-hub="discover"]'); await isAt("#discover"); await wait(350);
  await page.evaluate(() => { document.querySelector("#playpanel").scrollTop = 160; }); await wait(150);
  const down = await page.evaluate(() => document.querySelector("#playpanel").scrollTop);
  await click('#playpanel [data-game="satellites"]'); await isAt("#satellites"); await until(() => !!document.querySelector("#page .pg-head"));
  check(`${prefix}: back: each level is a step, with its own name on the browser's tab`, await steps() === base + 2 && await page.evaluate(() => /^Satellites · /.test(document.title)), `${await steps() - base} steps, ${await page.title()}`);
  const one = await back("#discover"); await wait(350); await page.waitForFunction((d) => Math.abs(document.querySelector("#playpanel").scrollTop - d) < 3, { timeout: 5000 }, down).catch(() => {}); // a slow machine opens it a little later
  check(`${prefix}: back: from a page to the tab it was opened on, where you left it`, one && !(await hidden("#playpanel")) && await hidden("#page") && Math.abs(await page.evaluate(() => document.querySelector("#playpanel").scrollTop) - down) < 3, `${down} px down`);
  await click('#playpanel [data-game="calendar"]'); await until(() => !document.querySelector("#calpanel").hidden); await page.evaluate(() => history.back());
  check(`${prefix}: back: closes a panel and returns to its tab`, await until(() => document.querySelector("#calpanel").hidden && !document.querySelector("#playpanel").hidden) && await at() === "#discover");
  check(`${prefix}: back: from the tab to the sky`, await back("#map") && await hidden("#playpanel"));
  await wait(400); check(`${prefix}: back: closing things by hand leaves no steps behind`, await steps() === base, `${await steps()} against ${base}`);

  // an object, its place in the sky, and back again
  await page.evaluate(() => window.starmap.setView("objects")); await isAt("#objects"); await click('.ov-card[data-id="m31"]'); const deep = await isAt("#objects/m31"); await wait(900);
  await click('[data-act="sky"]'); await isAt("#planetarium"); await wait(1400);
  const look = () => page.evaluate(() => { const d = document.querySelector("#details"), r = d.getBoundingClientRect(), c = window.starmap.cam; return { open: !d.hidden, x: c.cx, y: c.cy, clear: c.cx < r.left || c.cy < r.top }; });
  let seen = await look(); for (let i = 0; i < 24 && !(seen.open && seen.clear); i++) { await wait(250); seen = await look(); } // a slow machine needs longer to glide there
  check(`${prefix}: sky: what you looked up is not behind its own card`, seen.open && seen.clear, JSON.stringify(seen)); await shot("60-in-the-sky");
  check(`${prefix}: back: from the sky to the object it was opened from`, deep && await back("#objects/m31") && await page.evaluate(() => !document.querySelector(".ov-viewer").hidden));
  check(`${prefix}: back: from the object to all of them`, await back("#objects") && await until(() => document.querySelector(".ov-viewer").hidden));

  // the planetarium opens where you were looking
  await page.evaluate(() => { window.starmap.setView("planetarium"); }); await wait(500); await page.evaluate(() => { window.starmap.cam.lookAtRaDec(201.3, -11.2); window.starmap.setView("map"); }); await wait(500); await page.evaluate(() => window.starmap.setView("planetarium")); await wait(400);
  const spica = await page.evaluate(() => { const p = window.starmap.starScreen("Spica"); return p && Math.hypot(p.x - window.starmap.cam.cx, p.y - window.starmap.cam.cy); });
  check(`${prefix}: sky: the planetarium opens where it was left`, spica !== null && spica < 30, `${spica?.toFixed(0)} px from the middle`);
  await page.evaluate(() => window.starmap.setView("map")); await wait(700);
  const map = await page.evaluate(() => { const c = window.starmap.cam, half = 2 * Math.SQRT2 * c.scale(), rail = document.querySelector(".rail").getBoundingClientRect(); return { left: c.cx - half, right: c.cx + half, tall: Math.SQRT2 * 2 * c.scale() / innerHeight, rail: rail.right, w: innerWidth }; });
  check(phone ? "phone: sky: the map opens big enough to read" : `${prefix}: sky: the map fits beside the menu`, phone ? map.tall > 0.38 : map.left >= map.rail && map.right <= map.w + 1, JSON.stringify(map));
  check(`${prefix}: nothing is left behind by the changes`, await page.waitForFunction(() => { const v = document.querySelector(".veil"); return !v || v.hidden; }, { timeout: 8000 }).then(() => true, () => false));

  // messages and the welcome card keep out of the way
  await page.evaluate(() => window.starmap.pages.open("news")); await until(() => !!document.querySelector("#page .pg-head")); await wait(500);
  const toast = await page.evaluate(() => { const t = document.querySelector("#toast"), was = t.hidden; t.hidden = false; const r = t.getBoundingClientRect(), h = document.querySelector("#page .pg-head").getBoundingClientRect(); t.hidden = was; return { top: r.top, bottom: r.bottom, head: h.bottom, h: innerHeight }; });
  check(`${prefix}: messages do not cover a page's title`, toast.top > toast.head && toast.bottom <= toast.h, JSON.stringify(toast));
  await click("#page .pg-close"); await wait(500);
  check(`${prefix}: a closed page is gone`, await hidden("#page") && await page.evaluate(() => document.querySelector("#page").innerHTML === "" && !document.body.classList.contains("in-page")));
}

/** The very first visit, in a window of its own. */
export async function checkFirst(page, { check, wait, out, prefix, url }) {
  await page.goto(url, { waitUntil: "load" }); await page.evaluate(() => localStorage.clear()); await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 60000 }); await wait(900);
  const card = await page.evaluate(() => { const e = document.querySelector("dialog.welcome"), r = e?.getBoundingClientRect(); return e && { fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && e.scrollHeight <= e.clientHeight + 1, says: e.textContent }; });
  check(`${prefix}: first visit: sign-in is the first thing to appear, with a way past it`, card?.fits && /Sign in with Google/.test(card.says) && /Continue without an account/.test(card.says), JSON.stringify(card)); await page.screenshot({ path: `${out}/${prefix}-60-welcome.png` });
  await page.click("dialog.welcome .acc-privacy"); await wait(400); const read = await page.$("dialog.inside"); await page.keyboard.press("Escape"); await wait(500);
  check(`${prefix}: first visit: the privacy page opens over the card and leads back to it`, read && !(await page.$("dialog.inside")) && await page.$("dialog.welcome"));
  await page.click("dialog.welcome .wl-skip"); await wait(300);
  check(`${prefix}: first visit: carrying on without an account leads to the title page`, await page.evaluate(() => !document.querySelector("dialog.welcome") && !document.querySelector("#intro").hidden && document.querySelector('#lp-signin [data-acc="in"]').getClientRects().length > 0));
  await page.reload({ waitUntil: "load" }); await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 60000 }); await wait(900);
  check(`${prefix}: first visit: the card is not shown again`, !(await page.$("dialog.welcome")));
  const title = await page.evaluate(() => { const r = document.querySelector(".intro-launch").getBoundingClientRect(); return { seen: r.bottom <= innerHeight, hash: location.hash, coach: document.querySelector("#coach").hidden }; });
  check(`${prefix}: first visit: the way in is on the first screen`, title.seen && title.hash === "" && title.coach, JSON.stringify(title));
  await page.evaluate(() => document.querySelector(".intro-launch").click()); await wait(1400);
  await page.waitForFunction(() => { const e = document.querySelector("#coach"), r = e.getBoundingClientRect(), rail = document.querySelector(".rail").getBoundingClientRect(); return !e.hidden && (r.bottom <= rail.top || r.left >= rail.right); }, { timeout: 5000 }).catch(() => {});
  const c = await page.evaluate(() => { const e = document.querySelector("#coach"), r = e.getBoundingClientRect(), rail = document.querySelector(".rail").getBoundingClientRect(); return { on: !e.hidden, in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, clear: r.bottom <= rail.top || r.left >= rail.right }; });
  check(`${prefix}: first visit: says how to look around`, c.on && c.in && c.clear, JSON.stringify(c)); await page.screenshot({ path: `${out}/${prefix}-61-first.png` });
  await page.evaluate(() => document.querySelector("#coach-ok").click()); await wait(300); await page.evaluate(() => { document.querySelector('[data-hub="learn"]').click(); document.querySelector("#hub-close").click(); }); await wait(400);
  check(`${prefix}: first visit: and says it once`, await page.evaluate(() => document.querySelector("#coach").hidden && localStorage.getItem("starmap.coached") === "1"));
  await page.evaluate(() => history.back()); await wait(900);
  check(`${prefix}: first visit: Back leads to the title page`, await page.evaluate(() => !document.querySelector("#intro").hidden && location.hash === ""));
}
