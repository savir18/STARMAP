// An evening of use in a few minutes: opens and closes every page again and again and watches for things left behind.
import { DESKTOP, launch, open, PLACES, report, VIEWS, wait } from "./lib.mjs";
const rounds = Number(process.argv[2] ?? 6), { check, note, end } = report("soak"), browser = await launch();
const page = await open(browser, { viewport: DESKTOP, before: () => {
  // count live graphics contexts, and frames asked for
  const real = HTMLCanvasElement.prototype.getContext; window.__gl = []; window.__frames = 0;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = real.call(this, t, ...a); if (c && /webgl/.test(t) && !window.__gl.some((r) => r.deref() === c)) window.__gl.push(new WeakRef(c)); return c; };
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { window.__frames++; return raf(f); };
} });
const cdp = await page.createCDPSession(); await cdp.send("Performance.enable");
const measure = async () => {
  await page.evaluate(() => window.gc?.()); await wait(300); await page.evaluate(() => window.gc?.());
  const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  return { heap: m.JSHeapUsedSize / 1e6, nodes: m.Nodes, listeners: m.JSEventListeners, gl: await page.evaluate(() => window.__gl.filter((r) => { const c = r.deref(); return c && !c.isContextLost(); }).length) };
};
const home = async () => { for (let i = 0; i < 4; i++) { await page.keyboard.press("Escape"); await wait(60); } await page.evaluate(() => { window.starmap.closeHologram?.(); window.starmap.setView("map"); }); await wait(400); };
const seen = [];
for (let r = 0; r <= rounds; r++) {
  for (const v of VIEWS) { await page.evaluate((v) => window.starmap.setView(v), v); await wait(350); }
  for (const p of PLACES) { await page.evaluate((p) => window.starmap.start(p), p); await wait(["satellites", "planets", "hologram", "scale", "depth"].includes(p) ? 1300 : 250); await home(); }
  const m = await measure(); seen.push(m); note(`round ${r}: ${m.heap.toFixed(1)} MB, ${m.nodes} nodes, ${m.listeners} listeners, ${m.gl} graphics contexts`);
}
// the first round loads things for good, so compare from the second
const a = seen[1], b = seen.at(-1), n = seen.length - 2;
check("memory stays level", (b.heap - a.heap) / n < 1.5, `${((b.heap - a.heap) / n).toFixed(2)} MB more each round`);
check("page elements stay level", (b.nodes - a.nodes) / n < 60, `${Math.round((b.nodes - a.nodes) / n)} more each round`);
check("event listeners stay level", (b.listeners - a.listeners) / n < 6, `${((b.listeners - a.listeners) / n).toFixed(1)} more each round`);
check("graphics contexts stay under the phone limit", b.gl <= 5, `${b.gl} open`);
check("no errors", !page.errors.length, page.errors[0]);
// left alone, the map must not keep the processor busy
await home(); await wait(6000);
const f0 = await page.evaluate(() => window.__frames); await wait(3000);
const idle = (await page.evaluate(() => window.__frames) - f0) / 3; note(`left alone: ${idle.toFixed(0)} frame requests a second`);
const t0 = (await cdp.send("Performance.getMetrics")).metrics.find((x) => x.name === "ScriptDuration").value; await wait(3000);
const busy = ((await cdp.send("Performance.getMetrics")).metrics.find((x) => x.name === "ScriptDuration").value - t0) / 3 * 100;
check("left alone, the map rests", busy < 6, `${busy.toFixed(1)}% of a processor on scripts`);
await browser.close(); end();
