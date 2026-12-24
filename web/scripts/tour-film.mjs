// Films a guided tour at 4K, sky only: node scripts/tour-film.mjs OUT_FOLDER [highlights neighbours lifecycle]
// The clock is stepped by hand, so every frame is drawn however slow the machine is. pipeline/films/tours.py then adds
// the words and cuts to the 3D models. Serve a build that holds the full Gaia data, and give its address as STARLOOM_URL.
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { once } from "node:events";
const [out, ...only] = process.argv.slice(2), url = process.env.STARLOOM_URL ?? "http://localhost:4173", FPS = 30, SKY = Number(process.env.SECONDS ?? 8.5), wait = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(out, { recursive: true });
for (const tour of only.length ? only : ["highlights", "neighbours", "lifecycle"]) {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", protocolTimeout: 0, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage(); page.setDefaultTimeout(0);
  let busy = 0; page.on("request", (r) => { if (/\/data\//.test(r.url())) busy++; }); const done = (r) => { if (/\/data\//.test(r.url())) busy--; }; page.on("requestfinished", done); page.on("requestfailed", done);
  const settle = async () => { for (let i = 0; i < 200 && busy > 0; i++) await wait(50); };
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument(() => localStorage.setItem("starmap.settings", JSON.stringify({ showGaia: false, view: "planetarium" })));
  await page.goto(`${url}/#planetarium`); await page.waitForFunction(() => window.starmap?.gmax > 0); await wait(4000); await settle();
  await page.evaluate(() => {
    const w = window; let id = 1; const timers = new Map(); let raf = []; w.vt = performance.now(); const real = w.setTimeout.bind(w), t0 = w.vt, d0 = Date.now();
    performance.now = () => w.vt; Date.now = () => d0 + (w.vt - t0);
    w.requestAnimationFrame = (f) => { raf.push(f); return id++; };
    w.setTimeout = (f, ms = 0, ...a) => { timers.set(++id, { f, a, at: w.vt + ms }); return id; }; w.clearTimeout = (i) => timers.delete(i);
    w.tick = async (ms) => { w.vt += ms; for (const [i, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= w.vt) { timers.delete(i); t.f(...t.a); } const q = raf; raf = []; for (const f of q) f(w.vt); await new Promise((r) => real(r)); };
  });
  await wait(300);
  // nothing over the sky: no panels to keep names away from
  await page.addStyleTag({ content: "body > *:not(#gl):not(#overlay) { visibility: hidden !important }" });
  await page.evaluate(() => { window.out = Object.assign(document.createElement("canvas"), { width: 3840, height: 2160 }); });
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(FPS), "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv444p", "-preset", "veryfast", "-crf", "10", "-x264-params", "rc-lookahead=10", `${out}/${tour}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
  const grab = async () => { const f = Buffer.from((await page.evaluate(() => { const x = window.out.getContext("2d"); x.drawImage(document.querySelector("#gl"), 0, 0, 3840, 2160); x.drawImage(document.querySelector("#overlay"), 0, 0, 3840, 2160); return window.out.toDataURL("image/jpeg", 0.97); })).split(",")[1], "base64"); if (!ff.stdin.write(f)) await once(ff.stdin, "drain"); };
  // the spoken guide would set the pace, and here it has no voice
  await page.evaluate(() => { const v = document.querySelector("#tour-voice"); if (v.getAttribute("aria-pressed") !== "false" && !v.hidden) v.click(); });
  await page.evaluate((t) => { const b = Object.assign(document.createElement("button"), {}); b.dataset.tour = t; document.querySelector("#tour-list").append(b); b.click(); }, tour);
  const stops = [], t0 = Date.now();
  for (;;) {
    await page.evaluate(() => window.tick(1)); await wait(50);
    const s = await page.evaluate(() => ({ title: document.querySelector("#tour-title").textContent, text: document.querySelector("#tour-text").textContent, name: document.querySelector("#tour-name").textContent, count: document.querySelector("#tour-count").textContent }));
    stops.push(s);
    for (let i = 0; i < SKY * FPS; i++) {
      await page.evaluate((ms) => window.tick(ms), 1000 / FPS);
      if (i % 6 === 5 && busy > 0) { await settle(); await page.evaluate(() => window.starmap.redraw()); }
      await page.evaluate(() => window.tick(0)); await grab();
    }
    const [k, n] = s.count.match(/\d+/g).map(Number); if (k !== stops.length) throw new Error(`${tour}: filmed stop ${k} as number ${stops.length}`); // a stop lasts 9 seconds on the site: film less, or it moves on by itself
    if (k >= n) break;
    await page.evaluate(() => document.querySelector("#tour-next").click());
  }
  ff.stdin.end(); await once(ff, "close"); writeFileSync(`${out}/${tour}.json`, JSON.stringify({ fps: FPS, sky: SKY, stops }, null, 1));
  console.log(tour, stops.length, "stops", Math.round((Date.now() - t0) / 1000), "s"); await browser.close();
}
