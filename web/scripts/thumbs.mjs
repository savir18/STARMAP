// Makes the pictures on the Objects cards from the 3D models themselves. Run it after changing a model or adding one:
//   npm run build && npx vite preview --port 4173 &   then   node scripts/thumbs.mjs http://localhost:4173
import puppeteer from "puppeteer-core";
import { mkdirSync, writeFileSync } from "node:fs";
const [url = "http://localhost:4173", ...only] = process.argv.slice(2);
mkdirSync("public/thumbs", { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.setViewport({ width: 900, height: 700 });
await page.goto(`${url}/?play=hologram#map`);
await page.waitForFunction(() => window.starmap?.hologram?.drawn > 3, { timeout: 40000 });
const ids = only.length ? only : await page.$$eval('[data-h="subject"] option', (o) => o.map((x) => x.value).filter((v) => v !== "globe" && v !== "nearby"));
await page.evaluate(() => { document.querySelector('[data-layout="flat"]').click(); document.querySelector('[data-h="spin"]').value = "0"; document.querySelector('[data-h="spin"]').dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#hologram").classList.add("on"); });
for (const id of ids) {
  await page.evaluate((v) => { const s = document.querySelector('[data-h="subject"]'); s.value = v; s.dispatchEvent(new Event("input", { bubbles: true })); }, id);
  await page.waitForFunction((v) => window.starmap.hologram.subject === v && window.starmap.hologram.ready, { timeout: 20000 }, id);
  if (/^sim/.test(id)) await page.waitForFunction((t) => window.starmap.hologram.sim > t, { timeout: 90000 }, id === "sim-collision" ? 0.4 : 0.62); else await wait(1800);
  const data = await page.evaluate(() => { const c = document.querySelector(".holo-out"), o = document.createElement("canvas"); o.width = 320; o.height = 200; const s = c.height * 0.82, x = o.getContext("2d"); x.fillStyle = "#03050b"; x.fillRect(0, 0, 320, 200); x.globalCompositeOperation = "lighter"; x.drawImage(c, c.width / 2 - s * 0.8, c.height / 2 - s / 2, s * 1.6, s, 0, 0, 320, 200); return o.toDataURL("image/webp", 0.82); });
  writeFileSync(`public/thumbs/${id}.webp`, Buffer.from(data.split(",")[1], "base64"));
  console.log(id);
}
await browser.close();
