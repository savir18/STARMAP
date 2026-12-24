// Films the 3D models at 4K ahead of time: a picture and a video of each, for the Films page.
//   npm run build && npx vite preview --port 4173 &   then   node scripts/uhd.mjs OUT_FOLDER [sun vega …] [--stills]
// The galaxies, nebulae and globular clusters come from pipeline/films/galaxies.py and nebulae.py instead: a graphics card draws those in
// the browser, but without one a single frame takes a minute.
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { once } from "node:events";
const args = process.argv.slice(2), stills = args.includes("--stills"), [out, ...only] = args.filter((a) => !a.startsWith("--")), url = process.env.STARLOOM_URL ?? "http://localhost:4173";
const ALL = ["sun", "betelgeuse", "antares", "rigel", "vega", "polaris", "arcturus", "aldebaran", "proxima", "mira", "alphacen", "sirius", "algol", "albireo", "trappist1", "pleiades", "hyades", "gaiabh3", "sgra", "m87star", "sim-supernova"];
mkdirSync(out, { recursive: true });
const start = () => puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", protocolTimeout: 0, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const id of only.length ? only : ALL) {
  const browser = await start(), page = await browser.newPage(); // a fresh browser each time: 4K canvases add up
  page.setDefaultTimeout(0);
  await page.setViewport({ width: 900, height: 700 }); await page.goto(`${url}/#map`); await page.waitForFunction(() => window.starmap?.gmax > 0);
  const seconds = await page.evaluate(async ([id, detail]) => { window.s = await window.starmap.studio(id, true, detail); return window.s.seconds; }, [id, Number(process.env.DETAIL ?? 1)]);
  const frame = async (t, q = 0.96) => Buffer.from((await page.evaluate((t, q) => window.s.frame(t).toDataURL("image/jpeg", q), t, q)).split(",")[1], "base64");
  if (stills) { writeFileSync(`${out}/${id}.jpg`, await frame(id.startsWith("sim") ? seconds * 0.7 : 0, 0.98)); console.log(id, "picture"); await browser.close(); continue; }
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", "30", "-i", "-", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-x264-params", "rc-lookahead=20", "-preset", "medium", "-crf", "20", "-maxrate", "16M", "-bufsize", "32M", `${out}/${id}-4k.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
  const n = Math.round(seconds * 30), t0 = Date.now();
  for (let i = 0; i < n; i++) if (!ff.stdin.write(await frame(i / 30))) await once(ff.stdin, "drain");
  ff.stdin.end(); await once(ff, "close"); console.log(id, n, "frames", Math.round((Date.now() - t0) / 1000), "s"); await browser.close();
}
