// Load test: long main-thread tasks and tile loading while panning and zooming.
// Usage: node scripts/bench.mjs http://localhost:4174
import puppeteer from "puppeteer-core";
const [url = "http://localhost:4174"] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.evaluateOnNewDocument(() => {
  window.__long = [];
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(e.duration); }).observe({ entryTypes: ["longtask"] });
});
const t0 = Date.now();
await page.goto(`${url}#planetarium`, { waitUntil: "networkidle0" });
await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 30000 });
console.log(`first stars after ${Date.now() - t0} ms`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// zoom into the Milky Way in Cygnus, then pan along it
await page.evaluate(() => { const s = window.starmap; s.cam.lookAtRaDec(305, 40); s.cam.fovDeg = 15; s.redraw(); });
const t1 = Date.now();
await page.waitForFunction(() => window.starmap.tilesLoaded > 0 && window.starmap.gmax >= 12, { timeout: 60000 }).catch(() => {});
await wait(1500);
console.log(`zoomed: ${await page.evaluate(() => window.starmap.tilesLoaded)} tiles, ${await page.evaluate(() => window.starmap.starsDrawn)} stars after ${Date.now() - t1} ms`);
for (let i = 0; i < 30; i++) {
  await page.evaluate(() => { window.starmap.cam.pan(-40, 0); window.starmap.redraw(); });
  await wait(100);
}
await wait(2000);
// JS cost of one redraw (overlay, labels, tile bookkeeping), without the GPU
const cost = await page.evaluate(async () => {
  const times = [];
  for (let i = 0; i < 20; i++) {
    const t = performance.now();
    window.starmap.cam.pan(-3, 0); window.starmap.redraw();
    await new Promise((r) => requestAnimationFrame(() => r()));
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  return times[10];
});
const long = await page.evaluate(() => window.__long);
const uploads = await page.evaluate(() => performance.getEntriesByName("starmap:tile-upload").map((e) => e.duration));
console.log(`tile uploads: ${uploads.length}, longest ${Math.round(Math.max(0, ...uploads))} ms, total ${Math.round(uploads.reduce((a, b) => a + b, 0))} ms`);
console.log(`after panning: ${await page.evaluate(() => window.starmap.tilesLoaded)} tiles, ${await page.evaluate(() => window.starmap.starsDrawn)} stars in memory`);
console.log(`long tasks (>50 ms): ${long.length}, longest ${Math.round(Math.max(0, ...long))} ms`);
console.log(`median frame (software GPU, so slower than a real one): ${cost.toFixed(1)} ms`);
// clicking a star with tiles loaded
const pickMs = await page.evaluate(() => { const t = performance.now(); document.querySelector("#gl").dispatchEvent(new PointerEvent("pointerdown", { clientX: 640, clientY: 400, pointerId: 1 })); document.querySelector("#gl").dispatchEvent(new PointerEvent("pointerup", { clientX: 640, clientY: 400, pointerId: 1 })); return performance.now() - t; });
console.log(`click-to-pick: ${pickMs.toFixed(1)} ms`);
await browser.close();
