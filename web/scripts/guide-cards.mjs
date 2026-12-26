// Draws the pictures shown when a guide page is shared (public/guide/cards, 1200 × 630). Run it after changing a chart, a title or a
// picture; the results are kept in the repo, so the build needs no browser:
//   npm run build && node scripts/guide-cards.mjs [only this card]
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import { runnerImport } from "vite";

const only = process.argv[2], { guide } = (await runnerImport("./scripts/guide/pages.ts")).module, out = "public/guide/cards";
mkdirSync(out, { recursive: true });
const assets = readdirSync("dist/assets"), data = (f, type) => `data:${type};base64,${readFileSync(f).toString("base64")}`;
const font = (start) => data(`dist/assets/${assets.find((x) => x.startsWith(start) && x.endsWith(".woff2"))}`, "font/woff2");
const css = `@font-face{font-family:Unbounded;font-weight:200 900;src:url(${font("unbounded-latin-wght-normal")})}@font-face{font-family:Geist;font-weight:100 900;src:url(${font("geist-latin-wght-normal")})}
${readFileSync("public/guide/guide.css", "utf8")}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#03070a}
.art{position:absolute;inset:0 0 0 auto;width:830px}.art>*{display:block;width:100%;height:100%;object-fit:cover}
.art.fit{width:740px}.art.fit>*{object-fit:contain}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#05090c 30%,rgba(5,9,12,.92) 38%,rgba(5,9,12,.66) 47%,rgba(5,9,12,.32) 56%,rgba(5,9,12,.1) 66%,rgba(5,9,12,0) 76%)}
.words{position:absolute;inset:0 auto 0 0;width:640px;padding:56px 0 56px 60px;display:flex;flex-direction:column}
.words .n{display:flex;align-items:center;gap:14px;font:600 27px Unbounded;color:#d8e3ea}.words .n svg{width:44px;height:44px}
.words h1{margin:auto 0 22px;font-size:var(--h);line-height:1.12;overflow-wrap:normal}.words p{margin:0 0 auto;font-size:27px;line-height:1.42;color:#b9c9d3}`;
const LOGO = `<svg viewBox="0 0 64 64" class="logo"><ellipse cx="32" cy="50" rx="21" ry="6" fill="none" class="lc" stroke-opacity=".55" stroke-width="2"/><path d="M11 50 32 16 53 50" fill="none" class="lc" stroke-width="2.4" stroke-linejoin="round"/><circle cx="11" cy="50" r="3.8" class="lf"/><circle cx="53" cy="50" r="3.8" class="lf"/><path d="M32 4 35.3 11.7 43 15 35.3 18.3 32 26 28.7 18.3 21 15 28.7 11.7Z" class="star"/></svg>`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const TITLE = { "meteor-showers": "Meteor showers", "moon-phases": "Moon phases", eclipses: "Every eclipse to come", tonight: "Tonight's sky" }; // these change with the date, the picture does not
const LEAD = { "meteor-showers": "Dates, where to look, and how dark the Moon will be", "moon-phases": "Every New Moon and Full Moon of the coming year", eclipses: "Five years of dates, and where in the world to see them", tonight: "Planets, Moon and constellations to see now" };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });
// the showers page draws the next shower, so its picture is always made for the Geminids
for (const p of guide(new Date(only === "now" ? Date.now() : Date.UTC(2027, 11, 1))).pages) {
  if (only && only !== "now" && p.card !== only) continue;
  const art = p.picture.replace(/src="\{(guide|root)\}([^"]+)"/, (_, w, f) => `src="${data(w === "guide" ? `public/guide/${f}` : `public/${f}`, "image/webp")}"`).replace("<svg ", `<svg preserveAspectRatio="xMidYMid ${p.card === "eclipses" ? "slice" : "meet"}" `);
  const con = p.up?.[0]?.[1] === "constellations", drawn = p.picture.startsWith("<svg") && p.card !== "eclipses";
  const h1 = TITLE[p.card] ?? p.h1, lead = LEAD[p.card] ?? p.lead.split(/(?<=\.) /).slice(0, con ? 2 : 1).join(" ").replace(/\.$/, "");
  const longest = Math.max(...h1.split(" ").map((w) => w.length));
  await page.setContent(`<style>${css}</style><body style="--h:${Math.min(66, Math.floor((con ? 560 : 620) / longest * 1.05), h1.length > 24 ? 54 : 66)}px"><div class="art${drawn ? " fit" : ""}">${art}</div><div class="fade"></div><div class="words"${con ? ' style="width:510px"' : ""}><div class="n">${LOGO}Starloom</div><h1>${esc(h1)}</h1><p>${esc(lead)}</p></div></body>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${out}/${p.card}.jpg`, type: "jpeg", quality: 82 });
}
await browser.close();
console.log(`${readdirSync(out).length} cards in ${pathToFileURL(out).pathname}`);
