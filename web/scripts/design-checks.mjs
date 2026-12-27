// Walks every screen, on a phone and on a computer, and measures it against the design rules in docs/design.md.
// npm run design [address]
import puppeteer from "puppeteer-core";
import { readdirSync, readFileSync } from "node:fs";

const url = process.argv[2] ?? "http://localhost:4173", only = process.argv[3];
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const faults = new Map(); // rule → fault → where it was seen
const fault = (rule, what, where) => { const r = faults.get(rule) ?? faults.set(rule, new Map()).get(rule); (r.get(what) ?? r.set(what, new Set()).get(what)).add(where); };

/** Everything measured on one screen, in the page. */
const measure = () => {
  const out = [], seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && Number(s.opacity) > 0.05 && !e.closest("[hidden], [aria-hidden=true]") && r.bottom > 0 && r.right > 0 && r.left < innerWidth; };
  const name = (e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}${[...e.classList].slice(0, 2).map((c) => `.${c}`).join("")} “${(e.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 34)}”`;
  const words = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  const back = document.querySelector("#intro:not([hidden])") ?? document.querySelector("dialog[open]") ?? document.querySelector("#page:not([hidden])") ?? document.querySelector("#scaleview:not([hidden])") ?? document.querySelector("#playpanel:not([hidden])") ?? document.body;
  for (const e of back.querySelectorAll("*")) {
    if (e.closest("svg, canvas, noscript, .locator") || !seen(e)) continue;
    const s = getComputedStyle(e), r = e.getBoundingClientRect(), px = parseFloat(s.fontSize);
    if (words(e)) {
      if (Number(s.fontWeight) < 400 && px < 24) out.push(["13 no thin small text", `${name(e)} is ${px.toFixed(0)}px at weight ${s.fontWeight}`]);
      if (px < 10.9) out.push(["13 no thin small text", `${name(e)} is only ${px.toFixed(1)}px`]);
    }
    if (e.matches("button, .pg-btn, summary, a.by-star") && !e.querySelector("b, small, p, div, img") && (e.textContent ?? "").trim().length < 44 && !e.closest(".quiz-choices, .results, .rail, .details .links, .credits, .moon-grid, dt")) {
      const g = document.createRange(); g.selectNodeContents(e);
      const lines = new Set([...g.getClientRects()].filter((x) => x.width > 2).map((x) => Math.round(x.top / 7)));
      if (r.height > px * 2.6 && [...g.getClientRects()].filter((x) => x.width > 2).some((x, _, l) => x.top - l[0].top > px * 0.9) && lines.size > 1) out.push(["5 buttons on one line", name(e)]);
    }
    if (/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) out.push(["12 nothing scrolls sideways", `${name(e)} is ${e.scrollWidth - e.clientWidth}px too wide`]);
    if (words(e) && /^[“"„«]/.test(e.textContent.trim()) && /auto|start|left/.test(s.textAlign) && s.display !== "inline" && !(parseFloat(s.textIndent) < 0)) out.push(["17 hang the quote marks", name(e)]);
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(["12 nothing scrolls sideways", "the page itself"]);
  return out;
};
/** Tab through what is on screen: whatever has the keyboard must show it. */
const focusRing = async (page, where) => {
  const marked = await page.evaluate(() => {
    const top = document.querySelector("#intro:not([hidden])") ?? document.querySelector("dialog[open]") ?? document.querySelector("#page:not([hidden])") ?? document.querySelector("#scaleview:not([hidden])") ?? document.body, bad = [];
    const look = (e) => { const s = getComputedStyle(e); return `${s.outlineStyle === "none" ? "" : s.outlineWidth + s.outlineColor}|${s.boxShadow}|${s.borderColor}`; };
    const list = [...top.querySelectorAll("button, input, select, summary, a[href], [tabindex='0']")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== "hidden" && !e.disabled && !e.closest("[hidden]"); });
    const kinds = new Set();
    for (const e of list) {
      const kind = `${e.tagName}.${[...e.classList].join(".")}|${e.parentElement?.className}`; if (kinds.has(kind)) continue; kinds.add(kind);
      const was = document.activeElement; was?.blur?.(); const before = look(e); e.focus({ preventScroll: true, focusVisible: true }); if (document.activeElement !== e) continue;
      const s = getComputedStyle(e); if (s.outlineStyle === "none" || parseFloat(s.outlineWidth) < 1.5) bad.push(`${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : `.${[...e.classList][0] ?? ""}`}${look(e) === before ? " shows nothing" : " has no ring"}`);
      e.blur();
    }
    return bad;
  });
  for (const m of marked) fault("11 keep the focus ring", m, where);
};

const click = (p, s) => p.evaluate((q) => { const e = document.querySelector(q); e?.click(); return !!e; }, s);
const tidy = async (p) => { await p.evaluate(() => { const S = window.starmap; S.pages.close(); for (const d of document.querySelectorAll("dialog[open]")) d.close(); }); for (let i = 0; i < 4; i++) await p.keyboard.press("Escape"); await p.evaluate(() => { if (!document.querySelector("#playpanel").hidden) document.querySelector("#hub-close").click(); document.querySelector("#close-details").click(); window.starmap.setView("map"); }); await wait(350); };
const game = (g) => async (p) => { await p.evaluate((x) => window.starmap.start(x), g); };
const SCREENS = {
  star: async (p) => { await p.evaluate(() => window.starmap.setView("planetarium")); await p.focus("#search"); await p.keyboard.type("sirius"); await wait(350); await p.keyboard.press("Enter"); await wait(900); await click(p, ".details .more summary"); },
  figure: async (p) => { await p.focus("#search"); await p.evaluate(() => { document.querySelector("#search").value = ""; }); await p.keyboard.type("orion"); await wait(350); await p.keyboard.press("Enter"); await wait(900); },
  search: async (p) => { await p.click("#search"); }, layers: (p) => click(p, "#layers-btn"), time: (p) => click(p, "#time-btn"), find: (p) => click(p, "#find"),
  tonight: (p) => p.evaluate(() => window.starmap.setView("horizon")), place: async (p) => { await p.evaluate(() => window.starmap.setView("horizon")); await click(p, "#place-btn"); }, whatsup: async (p) => { await p.evaluate(() => window.starmap.setView("horizon")); await click(p, "#whatsup"); },
  help: (p) => click(p, "#help-2"), "3d": (p) => p.evaluate(() => window.starmap.setView("space")), depth: game("depth"), objects: (p) => p.evaluate(() => window.starmap.setView("objects")),
  object: async (p) => { await p.evaluate(() => window.starmap.setView("objects")); await click(p, '.ov-card[data-id="m16"]'); }, simulation: async (p) => { await p.evaluate(() => window.starmap.setView("objects")); await click(p, '.ov-card[data-id="sim-collision"]'); },
  discover: game("discover"), learn: game("learn"), games: game("games"), badges: game("badges"),
  satellites: game("satellites"), satellite: async (p) => { await game("satellites")(p); await wait(2500); await p.evaluate(() => [...document.querySelectorAll("#page button")].find((b) => b.textContent.trim() === "ISS")?.click()); },
  planets: game("planets"), planet: async (p) => { await game("planets")(p); await wait(2500); await click(p, "#page [data-planet]"); }, news: game("news"), films: game("films"),
  calendar: game("calendar"), moon: game("moon"), birthday: async (p) => { await game("birthday")(p); await p.evaluate(() => { const i = document.querySelector("#birth-date"); i.value = "2004-05-06"; i.dispatchEvent(new Event("change", { bubbles: true })); i.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#birthpanel .intro-launch")?.click(); }); },
  worlds: game("worlds"), meteors: game("meteors"), offline: game("offline"), teach: game("teach"), vr: (p) => click(p, "#playpanel [data-game=vr], #vr-open"), scale: game("scale"),
  quiz: game("daily"), answered: async (p) => { await game("daily")(p); await wait(500); await click(p, "#quiz-choices button"); }, hunt: game("hunt"), maker: game("maker"), listen: game("listen"),
  tour: async (p) => { await game("learn")(p); await click(p, '[data-tour="highlights"]'); await wait(1500); await click(p, "#tour-play"); },
};
for (const [size, w, h] of [["phone", 390, 844], ["small phone", 360, 640], ["desktop", 1280, 800]]) {
  const page = await browser.newPage(), touch = size !== "desktop";
  page.on("pageerror", (e) => fault("0 errors", String(e), size));
  await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem("starmap.coached", "1"); localStorage.setItem("starmap.welcomed", "1"); } catch { /* none */ } });
  await page.goto(url, { waitUntil: "load" }); await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 60000 }); await wait(1800);
  const note = async (where) => { for (const [r, x] of await page.evaluate(measure)) fault(r, x, `${size}: ${where}`); await focusRing(page, `${size}: ${where}`); };
  if (!only) { await page.evaluate(() => { for (const e of document.querySelectorAll(".rv")) e.classList.add("in"); }); await wait(600); await note("title"); }
  await page.evaluate(() => document.querySelector(".intro-launch").click()); await wait(900);
  if (!only) await note("map");
  for (const [k, go] of Object.entries(SCREENS)) {
    if (only && !only.split(",").includes(k)) continue;
    try { await tidy(page); await go(page); await wait(["satellites", "planets", "object", "simulation", "satellite", "planet"].includes(k) ? 1800 : 650); await note(k); } catch (e) { fault("0 errors", `${k}: ${e.message}`, size); }
  }
  await page.close();
}
await browser.close();

// what can be read straight from the stylesheets
const css = (dir) => readdirSync(new URL(dir, import.meta.url), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? css(`${dir}${f.name}/`) : f.name.endsWith(".css") ? [[`${dir}${f.name}`.replace(/^(\.\.\/)+/, ""), readFileSync(new URL(dir + f.name, import.meta.url), "utf8")]] : []));
const hue = (r, g, b) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; return d === 0 ? null : (60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4)); };
for (const [file, text] of css("../src/")) text.split("\n").forEach((line, i) => {
  const at = `${file}:${i + 1}`;
  if (/body\.red|vr-|\.holo/.test(line)) return;
  if (/\b100(d|l)?vh\b/.test(line)) fault("15 full screens in svh", line.match(/[\w-]+:[^;]*100d?vh[^;]*/)?.[0] ?? line.slice(0, 80), at);
  for (const m of line.matchAll(/(linear|radial)-gradient\([^;]*?(transparent|, 0\))[^;]*/g)) if ((m[0].match(/%/g) ?? []).length < 5) fault("6 eased gradients", m[0].slice(0, 90), at);
  for (const m of line.matchAll(/(box|text)-shadow:[^;]*(rgba\(0, 0, 0|#000\b)[^;]*/g)) fault("16 tint shadows", m[0].slice(0, 80), at);
  for (const m of line.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    const h6 = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1], [r, g, b] = [0, 2, 4].map((k) => parseInt(h6.slice(k, k + 2), 16)), H = hue(r, g, b), sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (H > 20 && H < 60) continue; // the ink on gold buttons is gold's own dark
    if (Math.max(r, g, b) < 60 ? sat > 2 && (H < 192 || H > 216) : sat > 4 && sat < 60 && (H < 190 || H > 216)) fault("4 all shades the same hue", `#${h6} has hue ${H.toFixed(0)}`, at);
  }
});
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8"), og = readFileSync(new URL("../public/og.png", import.meta.url));
for (const m of ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'property="og:image:alt"', 'name="twitter:card"', 'name="twitter:image"', 'rel="canonical"', 'name="theme-color"']) if (!html.includes(m)) fault("2 meta tags and a preview picture", `no ${m}`, "index.html");
if (og.readUInt32BE(16) !== 1200 || og.readUInt32BE(20) !== 630) fault("2 meta tags and a preview picture", "og.png is not 1200 by 630", "public");
const rules = [...faults.keys()].sort((a, b) => parseInt(a) - parseInt(b));
for (const r of rules) { console.log(`\n${r}`); for (const [x, where] of faults.get(r)) console.log(`  FAIL ${x}  (${[...where].slice(0, 3).join("; ")}${where.size > 3 ? ` and ${where.size - 3} more` : ""})`); }
const n = [...faults.values()].reduce((a, m) => a + m.size, 0);
console.log(n ? `\n${n} faults` : "PASS every screen keeps the design rules");
process.exit(n ? 1 : 0);
