// Fetches the data that changes from day to day (satellites, exoplanets, news, launches) while the site is deployed.
//   node scripts/live/fetch-live.mjs [--out public/data] [--only satellites,news] [--strict]
// Each source is independent. If one fails, the copy on the live site is kept; if there is none, the file is
// skipped and the page that uses it says so. --strict fails the run when any source fails (used by the checks).
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compactSatellites, SAT_GROUPS } from "./satellites.mjs";
import { compactLaunches, compactNews, compactPlanets, PLANET_URL } from "./extras.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = resolve(arg("--out", "public/data")), strict = process.argv.includes("--strict");
const only = arg("--only", "")?.split(",").filter(Boolean) ?? [];
const LIVE = process.env.LIVE_SITE ?? "https://savir18.github.io/STARMAP";
const UA = "Starloom star map (https://github.com/savir18/STARMAP)";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 3) {
  for (let k = 1; ; k++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(90000) });
      const text = await r.text();
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} ${text.slice(0, 120).replace(/\s+/g, " ")}`), { final: r.status === 403 || r.status === 404 });
      return JSON.parse(text);
    } catch (e) {
      if (k >= tries || e.final) throw new Error(`${url.slice(0, 90)}: ${e.message}`);
      await pause(4000 * k);
    }
  }
}

const SOURCES = {
  async satellites() {
    const gp = (g) => getJson(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=json`);
    const lists = { active: await gp("active") };
    for (const [g] of SAT_GROUPS) {
      await pause(700); // be kind to a free service
      lists[g] = await gp(g).catch((e) => { console.warn(`  group ${g}: ${e.message}`); return []; });
    }
    const d = compactSatellites(lists);
    if (d.sats.length < 1000) throw new Error(`only ${d.sats.length} satellites`);
    return [d, `${d.sats.length} satellites`];
  },
  async exoplanets() {
    const d = compactPlanets(await getJson(PLANET_URL));
    if (d.planets.length < 1000) throw new Error(`only ${d.planets.length} planets`);
    return [d, `${d.planets.length} planets`];
  },
  async news() {
    const d = compactNews(await getJson("https://api.spaceflightnewsapi.net/v4/articles/?limit=40"));
    if (!d.items.length) throw new Error("no articles");
    return [d, `${d.items.length} headlines`];
  },
  async launches() {
    const d = compactLaunches(await getJson("https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=30&mode=normal"));
    if (!d.items.length) throw new Error("no launches");
    return [d, `${d.items.length} launches`];
  },
};

mkdirSync(out, { recursive: true });
let failed = 0;
for (const [name, get] of Object.entries(SOURCES)) {
  if (only.length && !only.includes(name)) continue;
  const file = resolve(out, `${name}.json`);
  try {
    const [data, note] = await get();
    writeFileSync(file, JSON.stringify(data));
    console.log(`${name}: ${note}`);
  } catch (e) {
    failed++;
    console.warn(`::warning::${name}: ${e.message}`);
    try {
      writeFileSync(file, JSON.stringify(await getJson(`${LIVE}/data/${name}.json`, 1)));
      console.log(`${name}: kept the copy from the live site`);
    } catch { console.warn(`${name}: no earlier copy either, skipped`); }
  }
}
if (strict && failed) process.exit(1);
