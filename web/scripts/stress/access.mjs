// Can everyone use it? The axe rules (WCAG 2.2 A and AA), a walk through by keyboard alone, big text, and less motion.
import { readFileSync } from "node:fs";
import { DESKTOP, launch, open, PHONE, PLACES, report, VIEWS, wait } from "./lib.mjs";
const only = process.argv[2]; // "keys" leaves out the rule scan
const { check, note, end } = report("access"), browser = await launch(), axe = readFileSync(new URL("../../node_modules/axe-core/axe.min.js", import.meta.url), "utf8");
if (only !== "keys") for (const [kind, viewport] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  const page = await open(browser, { viewport, at: "/" }); await page.evaluate(axe); await wait(2500);
  const scan = async (name) => {
    const l = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"], resultTypes: ["violations"] })).violations.map((v) => `${v.id} ×${v.nodes.length}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} ${(n.any[0]?.message ?? "").slice(0, 110)}`).join(" / ")}`));
    check(`${kind}, ${name}: no accessibility faults`, !l.length, l.join(" | "));
  };
  await scan("title page"); await page.keyboard.press("Escape"); await wait(700);
  for (const v of VIEWS) { await page.evaluate((v) => window.starmap.setView(v), v); await wait(900); await scan(v); }
  await page.evaluate(() => { window.starmap.setView("planetarium"); window.starmap.select(window.starmap.search("sirius")[0].index, true); }); await wait(1500); await scan("star card");
  for (const p of PLACES) { await page.evaluate((p) => window.starmap.start(p), p); await wait(/satellites|planets|hologram|scale/.test(p) ? 1800 : 500); await scan(p); for (let i = 0; i < 4; i++) { await page.keyboard.press("Escape"); await wait(60); } await page.evaluate(() => window.starmap.closeHologram()); }
  await page.done();
}
{ // by keyboard alone
  const page = await open(browser, { at: "/" }); await wait(1500);
  const where = () => page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { id: `${e.tagName.toLowerCase()}#${e.id}.${String(e.className).split(" ")[0]} "${(e.getAttribute("aria-label") ?? e.textContent).trim().slice(0, 24)}"`, seen: r.width > 0 && r.height > 0 && s.visibility !== "hidden" && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, ring: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== "none" }; });
  const walk = async (name, n) => { const hidden = new Set(), plain = new Set(), all = new Set(); await page.evaluate(() => document.activeElement?.blur()); for (let i = 0; i < n; i++) { await page.keyboard.press("Tab"); await wait(25); let w = await where(); if (w && !w.seen) { await wait(700); w = await where(); } if (!w) continue; all.add(w.id); if (!w.seen) hidden.add(w.id); else if (!w.ring) plain.add(w.id); } note(`${name}: ${all.size} stops`); check(`${name}: Tab never lands on something you can't see`, !hidden.size, [...hidden].slice(0, 6).join(", ")); check(`${name}: the focused control is always marked`, !plain.size, [...plain].slice(0, 6).join(", ")); };
  await walk("title page", 60); await page.keyboard.press("Escape"); await wait(600); await walk("map", 40);
  for (const p of ["discover", "moon", "calendar", "offline", "satellites", "planets", "hologram", "compare", "scale"]) { await page.evaluate((p) => window.starmap.start(p), p); await wait(1200); await walk(p, 30); for (let i = 0; i < 4; i++) { await page.keyboard.press("Escape"); await wait(60); } await page.evaluate(() => { window.starmap.closeHologram(); window.starmap.setView("map"); }); }
  // search, choose and read a star without the mouse
  await page.keyboard.press("/"); await page.keyboard.type("vega"); await wait(500); await page.keyboard.press("Enter"); await wait(900);
  check("a star can be found and opened by keyboard", await page.evaluate(() => /vega/i.test(document.querySelector("#details").innerText)));
  await page.keyboard.press("Escape"); await wait(200); check("Escape closes the star's card", await page.evaluate(() => document.querySelector("#details").hidden || !document.querySelector("#details").getClientRects().length));
  await page.done();
}
{ // text at double size, as some people set it
  const page = await open(browser, { viewport: DESKTOP, at: "/#map" }); await page.addStyleTag({ content: "html{font-size:200%!important}" }); await wait(400);
  for (const p of ["discover", "moon", "offline", "calendar"]) { await page.evaluate((p) => window.starmap.start(p), p); await wait(400); const w = await page.evaluate(() => { const l = [...document.querySelectorAll(".pop:not([hidden]), .hub:not([hidden])")].map((e) => e.getBoundingClientRect()); return l.every((r) => r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1); }); check(`double-size text, ${p}: stays on the screen`, w); }
  await page.done();
}
{ // "reduce motion" in the system settings
  const page = await open(browser, { ready: false, at: "/" }); await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); await page.reload(); await page.waitForFunction(() => window.starmap?.gmax > 0); await wait(2500);
  const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && (a.effect?.getComputedTiming().iterations === Infinity)).map((a) => `${a.animationName} on ${a.effect.target?.className || a.effect.target?.tagName}`));
  check("reduce motion: nothing moves for ever", !n.length, n.slice(0, 6).join(", ")); await page.done();
}
await browser.close(); end();
