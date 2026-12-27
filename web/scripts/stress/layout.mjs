// Every screen, on every size of screen, in every language: nothing cut off, covered up or too small to tap.
//   node scripts/stress/layout.mjs [langs] [WxH,...]
import { launch, open, OUT, report, wait } from "./lib.mjs";
const { check, end } = report("layout"), browser = await launch();
const SIZES = (process.argv[3] ?? "320x568,360x740,412x915,844x390,768x1024,1024x700,1366x768,2560x1440").split(",").map((s) => s.split("x").map(Number));
const LANGS = (process.argv[2] ?? "en,hi,bn,ta,te,es,fr,de,pt").split(",");
const SCREENS = [["map", (p) => p.evaluate(() => window.starmap.setView("map"))], ["horizon", (p) => p.evaluate(() => window.starmap.setView("horizon"))], ["3d", (p) => p.evaluate(() => window.starmap.setView("space"))], ["objects", (p) => p.evaluate(() => window.starmap.setView("objects"))],
  ["star card", (p) => p.evaluate(() => { window.starmap.setView("planetarium"); window.starmap.select(window.starmap.search("sirius")[0].index, true); })],
  ...["discover", "learn", "games", "badges", "moon", "worlds", "listen", "offline", "calendar", "meteors", "birthday", "scale", "satellites", "planets", "news", "films", "hologram", "compare", "con", "light", "maker"].map((g) => [g, (p) => p.evaluate((g) => window.starmap.start(g), g)]),
  ...[["layers", "#layers-btn"], ["time", "#time-btn"], ["help", "#help-btn"], ["find", "#find"], ["vr", "#vr-open"]].map(([n, q]) => [n, (p) => p.evaluate((q) => document.querySelector(q)?.click(), q)])];
/** What is wrong with the screen as it stands. */
const inspect = (page) => page.evaluate((touch) => {
  const out = [], W = innerWidth, H = innerHeight, name = (e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : e.className && typeof e.className === "string" ? `.${e.className.split(" ")[0]}` : ""} "${(e.getAttribute("aria-label") ?? e.textContent).trim().replace(/\s+/g, " ").slice(0, 26)}"`;
  if (document.documentElement.scrollWidth > W + 1) out.push(`the page scrolls sideways (${document.documentElement.scrollWidth})`);
  const clips = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") { const b = p.getBoundingClientRect(), r = e.getBoundingClientRect(); if (r.left < b.left - 1 || r.right > b.right + 1) return true; } return false; };
  // (a folded card hides its end on purpose)
  const scrolls = (e, ax) => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(ax === "x" ? s.overflowX : s.overflowY) || (ax === "y" && innerWidth <= 720 && p.matches(".foldable:not(.open)"))) return p; } return null; };
  for (const e of document.querySelectorAll("button, input, select, a, h1, h2, h3, h4, p, b, span, dt, dd, li, label")) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (r.width < 2 || r.height < 2 || s.visibility === "hidden" || Number(s.opacity) === 0 || e.closest("[hidden], .sr, .visually-hidden")) continue;
    const x = r.x + r.width / 2, y = r.y + r.height / 2, inSide = r.right > 0 && r.left < W && r.bottom > 0 && r.top < H; if (!inSide) continue;
    const top = document.elementFromPoint(Math.min(W - 1, Math.max(0, x)), Math.min(H - 1, Math.max(0, y)));
    // behind a panel that is open on top, or scrolled under a bar that stays put: both are how it should be
    if (top && !e.contains(top)) { const over = top.closest(".pop, .finder, #results, .toast, #hologram, .page"); if (over && !over.contains(e)) continue; const bar = top.closest(".rail, .lp-nav, .topbar"); if (bar && !bar.contains(e) && scrolls(e, "y")) continue; }
    const mine = top && (e.contains(top) || top.contains(e));
    if (!mine && !e.matches("button, input, select")) continue; // text under something else is only a fault for controls
    if ((r.left < -1 || r.right > W + 1) && !scrolls(e, "x") && !e.closest(".lp-ticker")) out.push(`off the side: ${name(e)}`);
    if (e.matches("button, input, select, a[href]")) {
      const sc = scrolls(e, "y"), box = sc?.getBoundingClientRect(), clipped = box && (y < box.top + 2 || y > box.bottom - 2 || x < box.left || x > box.right);
      const sx = scrolls(e, "x"), bx = sx?.getBoundingClientRect(), off = bx && (x < bx.left || x > bx.right);
      const label = e.id && document.querySelector(`label[for="${e.id}"]`) || e.closest("label");
      if (!mine && !clipped && !off && !clips(e) && x > 0 && y > 0 && x < W && y < H && !(label && label.contains(top)) && !e.closest(".rail, .topbar, .locator, .details") ) out.push(`covered: ${name(e)} by ${top ? name(top) : "nothing"}`);
      if (!sc && (r.top < -1 || r.bottom > H + 1)) out.push(`off the end: ${name(e)}`);
      if (touch && mine && !label && !e.matches(".term") && (r.height < 24 || r.width < 24) && !e.matches("a, input[type=range], input[type=checkbox], input[type=radio]")) out.push(`too small to tap: ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    if (mine && e.matches("button, h1, h2, h3, b, span, dt, dd, label") && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0 && s.display !== "inline" && s.overflowX !== "visible" && s.textOverflow !== "ellipsis" && !/auto|scroll/.test(s.overflowX)) out.push(`cut off: ${name(e)}`);
    if (mine && e.matches("button:not(.term)") && e.scrollWidth > e.clientWidth + 3 && s.overflowX === "visible") out.push(`text wider than its button: ${name(e)}`);
  }
  for (const p of document.querySelectorAll(".pop, .details, .hub, .quizcard, .meteorbar, .toast, .finder")) {
    const r = p.getBoundingClientRect(); if (r.width < 2 || getComputedStyle(p).visibility === "hidden") continue;
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`panel off the screen: ${name(p)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
  }
  return [...new Set(out)];
}, page.viewport().hasTouch);
for (const lang of LANGS) for (const [w, h] of lang === "en" ? SIZES : SIZES.filter(([w]) => w === 360 || w === 1024)) {
  const phone = Math.min(w, h) < 500, page = await open(browser, { viewport: { width: w, height: h, isMobile: phone, hasTouch: phone }, at: "/", storage: { "starmap.lang": lang } });
  await wait(1200); let bad = 0;
  const look = async (n) => { const l = await inspect(page); if (l.length) { bad++; await page.screenshot({ path: `${OUT}/layout-${lang}-${w}x${h}-${n.replace(/\W/g, "_")}.png` }); check(`${lang} ${w}x${h} ${n}`, false, l.slice(0, 6).join("; ")); } };
  const H = await page.evaluate(() => document.querySelector("#intro").scrollHeight);
  for (let y = 0; y < H; y += h * 0.9) { await page.evaluate((y) => { const i = document.querySelector("#intro"); i.style.scrollBehavior = "auto"; i.scrollTop = y; }, y); await wait(260); await look(`title at ${Math.round(y / h * 10) / 10}`); }
  await page.keyboard.press("Escape"); await wait(500);
  // the end of every scrolling tab must clear the bar at the bottom
  if (phone) for (const g of ["discover", "learn", "games", "badges"]) {
    await page.evaluate((g) => window.starmap.start(g), g); await wait(200);
    const under = await page.evaluate(() => { const h = document.querySelector("#playpanel"); h.scrollTop = 1e6; const last = [...h.querySelectorAll("button, summary, select")].filter((e) => e.getClientRects().length && !e.closest("[hidden]")).at(-1).getBoundingClientRect(), bar = document.querySelector(".rail").getBoundingClientRect(); return last.bottom - (bar.width > bar.height ? bar.top : innerHeight); });
    if (under > 0) { bad++; check(`${lang} ${w}x${h} ${g}: the last button clears the bar`, false, `${Math.round(under)}px under it`); }
  }
  for (const [n, go] of SCREENS) { await go(page); await wait(/satellites|planets|hologram|scale|objects|star card/.test(n) ? 1500 : 450); await look(n); for (let i = 0; i < 3; i++) { await page.keyboard.press("Escape"); await wait(50); } await page.evaluate(() => { window.starmap.closeHologram(); window.starmap.setView("planetarium"); }); await wait(150); }
  check(`${lang} ${w}x${h}: ${SCREENS.length} screens and the title page fit`, !bad && !page.errors.length, page.errors[0] ?? `${bad} with faults`);
  await page.done();
}
await browser.close(); end();
