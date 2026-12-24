import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", protocolTimeout: 0, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), W = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [n, vp] of [["d", { width: 1280, height: 800 }], ["m", { width: 390, height: 844, isMobile: true, hasTouch: true }]]) {
  const p = await b.newPage(); await p.setViewport(vp); p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => { if (m.type() === "error" && /shader|GL|THREE/.test(m.text())) console.log(m.text().slice(0, 300)); });
  await p.goto("http://localhost:4173/#planets"); await p.waitForFunction(() => document.querySelector(".page.ready, .ready .wo-cards"), { timeout: 60000 }); await W(1500);
  for (const s of ["sol", "tra"]) { if (s === "sol") await p.evaluate(() => document.querySelector("[data-home]").click()); else await p.evaluate(() => { const i = [...document.querySelectorAll("[data-sys]")].find((x) => /TRAPPIST/.test(x.textContent)); i.click(); });
    for (const m of ["orbits", "real", "sizes"]) { await p.evaluate((m) => document.querySelector(`[data-mode="${m}"]`).click(), m); await W(3800); await p.screenshot({ path: `/tmp/films/w-${n}-${s}-${m}.png` }); } }
}
await b.close();
