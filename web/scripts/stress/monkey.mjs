// A monkey at the controls: random taps, drags, keys, typing, turning the phone and pressing Back.
// Every so often it must be able to get back to a working map. A failure prints the seed and the last steps, so it can be replayed:
//   node scripts/stress/monkey.mjs [steps] [seed] [phone|desktop]
import { DESKTOP, launch, open, OUT, PHONE, random, report, usable, wait } from "./lib.mjs";
const steps = Number(process.argv[2] ?? 400), only = process.argv[3] ? Number(process.argv[3]) : 0, which = process.argv[4];
const { check, end } = report("monkey"), browser = await launch();
const WORDS = ["sirius", "orion", "m31", "zzzz", "10°", "🌟", "ध्रुव", "<b>x</b>", "gaia dr4 5853498713190525696", " ", "ngc 7000", "a".repeat(300)];
const KEYS = ["Escape", "Tab", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "+", "-", "/", "c", "g", "r", "n", "?", "Home"];
for (const seed of only ? [only] : [1, 2, 3, 4]) for (const [kind, viewport] of [["phone", PHONE], ["desktop", DESKTOP]]) {
  if (which && which !== kind) continue;
  const rnd = random(seed * 7919 + (kind === "phone" ? 1 : 0)), pick = (l) => l[Math.floor(rnd() * l.length)], log = [];
  const page = await open(browser, { viewport, at: seed % 2 ? "/" : "/#map" });
  let stuck = "", done = 0;
  for (; done < steps && !page.errors.length && !stuck; done++) {
    const { width: w, height: h } = page.viewport(), dice = rnd();
    try {
      if (dice < 0.62) {
        // a control that a finger could really reach right now
        const t = await page.evaluate((r) => {
          const ok = [...document.querySelectorAll("button, select, input, summary, [role=tab], [data-idx]")].filter((e) => {
            if (e.disabled || e.closest("a[target], a[href^='http']") || /^(Download|Save a video|Save the pattern|Save picture|Install|Add to calendar|Save image)/i.test(e.textContent.trim())) return false;
            const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return false;
            const x = b.x + b.width / 2, y = b.y + b.height / 2; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false;
            const top = document.elementFromPoint(x, y); return top && (e.contains(top) || top.contains(e));
          });
          const e = ok[Math.floor(r * ok.length)]; if (!e) return null;
          const b = e.getBoundingClientRect(), name = (e.id ? `#${e.id} ` : "") + (e.getAttribute("aria-label") ?? e.textContent).trim().replace(/\s+/g, " ").slice(0, 40);
          if (e.tagName === "SELECT") { e.selectedIndex = Math.floor(r * 997) % e.options.length; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); return { name: `${name} = ${e.value}` }; }
          return { name, x: b.x + b.width / 2, y: b.y + b.height / 2 };
        }, rnd());
        log.push(t ? `tap ${t.name}` : "nothing to tap"); if (t?.x !== undefined) await page.mouse.click(t.x, t.y);
      } else if (dice < 0.74) { const a = [rnd() * w, rnd() * h, rnd() * w, rnd() * h]; log.push(`drag ${a.map(Math.round)}`); await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(a[2], a[3], { steps: 4 }); await page.mouse.up(); }
      else if (dice < 0.8) { const d = (rnd() - 0.5) * 2400; log.push(`wheel ${Math.round(d)}`); await page.mouse.move(rnd() * w, rnd() * h); await page.mouse.wheel({ deltaY: d }); }
      else if (dice < 0.88) { const k = pick(KEYS); log.push(`key ${k}`); await page.keyboard.press(k); }
      else if (dice < 0.92) { const q = pick(WORDS); log.push(`type ${q.slice(0, 20)}`); await page.keyboard.type(q.slice(0, 60)); if (rnd() < 0.5) await page.keyboard.press("Enter"); }
      else if (dice < 0.95) { const v = kind === "phone" && rnd() < 0.7 ? { ...viewport, width: h, height: w } : { ...viewport, width: 320 + Math.floor(rnd() * 1200), height: 360 + Math.floor(rnd() * 700) }; log.push(`size ${v.width}x${v.height}`); await page.setViewport(v); }
      else if (dice < 0.98) { log.push("back"); await page.evaluate(() => { if (history.length > 3) history.back(); }); }
      else { log.push("hide and show"); await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }); }
    } catch (e) { if (/detached|Session closed|Target closed|crashed/i.test(e.message)) { stuck = `page lost: ${e.message}`; break; } log.push(`(${e.message.slice(0, 60)})`); }
    await wait(rnd() < 0.7 ? 60 : 500);
    if (!page.url().startsWith("http://localhost")) { stuck = `left the site: ${page.url()}`; break; }
    if (done % 60 === 59) { await page.setViewport(viewport); await wait(250); stuck = await usable(page); if (stuck) await page.screenshot({ path: `${OUT}/monkey-${kind}-${seed}.png` }); log.push("— checked —"); }
  }
  const last = log.slice(-14).join(" | ");
  check(`${kind}, seed ${seed}: ${done} random steps without an error`, !page.errors.length, `${page.errors[0]}  after: ${last}`);
  check(`${kind}, seed ${seed}: always finds the way back to the map`, !stuck, `${stuck}  after: ${last}`);
  await page.done();
}
await browser.close(); end();
