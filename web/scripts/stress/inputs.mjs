// Things people (and pranksters) type and link to: odd searches, impossible dates, the poles, broken and hostile links.
import { DESKTOP, launch, open, PHONE, PLACES, report, usable, wait } from "./lib.mjs";
const { check, note, end } = report("inputs"), browser = await launch();
const evil = '"><img src=x onerror=window.__owned=1><script>window.__owned=1</script>';
for (const at of [...["#map", "#planetarium", "#tonight", "#3d", "#objects", "#discover", "#learn", "#games", "#badges", "#nonsense", "#%E0%A4%A", `#${encodeURIComponent(evil)}`].map((h) => `/${h}`), ...PLACES.map((p) => `/?play=${p}`), "/?play=", "/?play=constructor", "/?play=__proto__", `/?play=${encodeURIComponent(evil)}`, "/?mine=", "/?mine=%%%", `/?mine=${encodeURIComponent(evil)}`, `/?mine=${"A".repeat(6000)}`, "/?utm_source=x&fbclid=1#objects"]) {
  const page = await open(browser, { viewport: PHONE, at, ready: false }); await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 30000 }).catch(() => {}); await wait(900);
  const bad = page.errors[0] ?? ((await page.evaluate(() => window.__owned)) ? "it ran a script from the link" : "") ; await page.evaluate(() => window.starmap.closeHologram?.());
  const back = bad || await usable(page); check(`link ${at.slice(0, 50)}`, !back, back); await page.done();
}
{
  const page = await open(browser, { viewport: DESKTOP }); let worst = 0, q2 = "";
  const list = ["", " ", "a", "z", "sirius", "SIRIUS", "síríus", "alpha", "alf cma", "α CMa", "hip 32349", "HIP32349", "gaia dr4 1", "gaia dr4 99999999999999999999999", "m 31", "M31", "ngc7000", "NGC 7000", "saptarishi", "सप्तर्षि", "ध्रुव", "北斗", "🌟🌟", evil, "a".repeat(5000), "\\", ".*", "[", "(", "%", "null", "undefined", "NaN", "0", "-1", "1e999", "sirius ".repeat(40), "\u202Eabc", "moon", "sun", "mars", "iss", "big dipper", "trappist", "black hole", "O'Brien", "--", "or 1=1"];
  for (const q of list) {
    const ms = await page.evaluate(async (q) => { const i = document.querySelector("#search"); i.focus(); i.value = q; const t = performance.now(); i.dispatchEvent(new Event("input", { bubbles: true })); const d = performance.now() - t; await new Promise((r) => setTimeout(r, 60)); return d; }, q);
    if (ms > worst) { worst = ms; q2 = q.slice(0, 20); }
    if (page.errors.length) { check(`search "${q.slice(0, 30)}"`, false, page.errors[0]); page.errors.length = 0; }
    await page.keyboard.press("Enter"); await wait(40);
  }
  check(`${list.length} odd searches do no harm`, !page.errors.length && !(await page.evaluate(() => window.__owned)), page.errors[0]);
  note(`slowest search ${worst.toFixed(0)} ms (${q2})`); check("every search answers within 100 ms", worst < 100, `${worst.toFixed(0)} ms for "${q2}"`);
  await page.evaluate(() => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); window.starmap.pages.close(); window.starmap.setView("map"); }); await wait(400); // some of those open an article or a page
  const must = { sirius: /sirius/i, vega: /vega/i, orion: /orion/i, "big dipper": /dipper|ursa/i, m31: /31|andromeda/i, "ngc 7000": /7000|north america/i, saptarishi: /saptarishi|dipper|plough/i, mars: /mars/i, moon: /moon/i, "alpha centauri": /cen/i, betelguese: /betelgeuse/i, "north star": /polaris/i, pleiades: /pleiades/i };
  for (const [q, re] of Object.entries(must)) { const t = await page.evaluate(async (q) => { const i = document.querySelector("#search"); i.focus(); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return document.querySelector("#results").innerText.split("\n").slice(0, 3).join(" "); }, q); check(`search "${q}" finds it first`, re.test(t), t.slice(0, 80)); }
  await page.done();
}
{
  const page = await open(browser, { viewport: DESKTOP });
  for (const [lat, lon] of [[90, 0], [-90, 0], [0, 180], [0, -180], [66.6, 25], [-77.8, 166.7]]) for (const date of ["2026-06-21T12:00", "1900-01-01T00:00", "2100-12-31T23:59", "1601-01-01T00:00", "3000-02-29T00:00"]) {
    await page.evaluate(({ lat, lon, date }) => { const o = window.starmap.cam.observer; o.latDeg = lat; o.lonDeg = lon; o.date = new Date(date); window.starmap.setView("horizon"); window.starmap.redraw(); }, { lat, lon, date }); await wait(70);
    for (const p of ["moon", "calendar", "meteors"]) { await page.evaluate((p) => window.starmap.start(p), p); await wait(50); }
    if (page.errors.length) { check(`latitude ${lat}, ${date}`, false, page.errors[0]); page.errors.length = 0; }
  }
  const nan = await page.evaluate(() => /NaN|Invalid Date|undefined|Infinity|\[object/.exec(document.body.innerText)?.[0]); check("30 odd places and dates: no errors and no nonsense on the screen", !page.errors.length && !nan, page.errors[0] ?? nan);
  for (const sel of ["#when", "#birth-date", "#worlds-date", "#worlds-kg", "#travel"]) for (const v of ["", "0001-01-01", "9999-12-31", "1899-01-01T00:00", "2026-12-25T10:00", "-5", "1e30", "abc"]) await page.evaluate(({ sel, v }) => { const e = document.querySelector(sel); try { e.value = v; } catch { /* the field refuses it */ } for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); }, { sel, v });
  await page.evaluate(() => window.starmap.start("worlds")); await wait(200);
  const nan2 = await page.evaluate(() => /NaN|Invalid Date|undefined|Infinity/.exec(document.body.innerText)?.[0]); check("odd dates and weights in the forms", !page.errors.length && !nan2, page.errors[0] ?? nan2); page.errors.length = 0;
  for (const v of ["map", "planetarium", "horizon", "space"]) { await page.evaluate((v) => window.starmap.setView(v), v); for (const k of ["+", "-", "ArrowUp", "ArrowDown", "ArrowLeft"]) for (let i = 0; i < 40; i++) await page.keyboard.press(k); }
  const cam = await page.evaluate(() => { const c = window.starmap.cam; return [c.fovDeg, c.centre.lon, c.centre.lat].every(Number.isFinite); }); check("zoomed and turned as far as it goes: the camera stays sane", cam && !page.errors.length, page.errors[0]);
  const back = await usable(page); check("and the map still works", !back, back); await page.done();
}
// a picture of exactly 300 pixels, the width of a new canvas, was once drawn at twice its height
for (const size of [300, 301]) {
  const page = await open(browser, { viewport: { width: size, height: size } });
  await page.evaluate(() => { window.starmap.start("hologram"); });
  await page.waitForFunction(() => window.starmap.hologram, { timeout: 30000 });
  await page.evaluate(() => {
    document.querySelector('#hologram [data-layout="flat"]').click();
    for (const [k, v] of [["scale", 1], ["subject", "sun"]]) { const e = document.querySelector(`#hologram [data-h="${k}"]`); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }
    document.querySelector('#hologram [data-h="start"]').click();
  });
  await page.waitForFunction(() => window.starmap.hologram.ready && window.starmap.hologram.subject === "sun", { timeout: 30000 }).catch(() => {}); await wait(1200);
  const [wide, high] = await page.evaluate(() => {
    const c = document.querySelector(".holo-out"), { width: w, height: h } = c, d = c.getContext("2d").getImageData(0, 0, w, h).data, lit = (x, y) => d[(y * w + x) * 4] > 150;
    return [Array.from({ length: w }, (_, x) => lit(x, h >> 1)).filter(Boolean).length, Array.from({ length: h }, (_, y) => lit(w >> 1, y)).filter(Boolean).length];
  });
  check(`the Sun is round in a ${size}-pixel hologram`, wide > 50 && Math.abs(wide - high) < wide * 0.1, `${wide} × ${high}`); await page.done();
}
await browser.close(); end();
