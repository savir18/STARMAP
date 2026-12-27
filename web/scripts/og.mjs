// Makes public/og.png, the picture that shows when someone shares the link: the real sky with the name over it.
// node scripts/og.mjs [address of a running preview]
import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });
await page.evaluateOnNewDocument(() => { try { localStorage.setItem("starmap.welcomed", "1"); } catch { /* none */ } });
await page.goto(process.argv[2] ?? "http://localhost:4173", { waitUntil: "load" });
await page.waitForFunction(() => window.starmap?.gmax > 0, { timeout: 60000 });
await page.evaluate(() => { document.querySelector(".intro-launch").click(); const S = window.starmap; S.setView("planetarium"); });
await new Promise((r) => setTimeout(r, 1500));
await page.evaluate(() => {
  const S = window.starmap; if (S.cam) { S.cam.centre = { lon: 292, lat: -10 }; S.cam.fovDeg = 74; dispatchEvent(new Event("resize")); }
  const el = document.createElement("div");
  el.innerHTML = `<style>body > :not(#gl):not(#og):not(script):not(style) { display: none !important; }
    #og { position: fixed; inset: 0; z-index: 99; display: flex; flex-direction: column; justify-content: center; padding: 0 72px; color: #ecf3f7; background: linear-gradient(90deg, rgba(5,9,12,.93) 0%, rgba(5,9,12,.86) 22%, rgba(5,9,12,.62) 42%, rgba(5,9,12,.3) 60%, rgba(5,9,12,.08) 78%, rgba(5,9,12,0) 92%); }
    #og p { margin: 0; font: 400 26px var(--font); color: #b9c9d3; } #og .n { display: flex; align-items: center; gap: 18px; font: 400 30px var(--display); letter-spacing: .02em; color: #ecf3f7; } #og .n svg { width: 54px; height: 54px; }
    #og h1 { margin: 34px 0 30px; font: 300 74px/1.06 var(--display); letter-spacing: -.01em; }</style>
    <p class="n">${document.querySelector(".brand svg")?.outerHTML ?? ""}STARLOOM</p><h1>The whole sky,<br>star by star.</h1><p>A 3D map of 7 million real stars, measured by ESA's Gaia</p>`;
  el.id = "og"; document.body.append(el);
});
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: new URL("../public/og.png", import.meta.url).pathname });
await browser.close();
