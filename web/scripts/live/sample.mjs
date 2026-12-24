// Sample versions of the live files, for tests and for working offline:
//   npm run sample-data      writes them to public/data (git ignores them)
// Famous satellites and planets use typical real values; the crowd of other satellites is made up.
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { compactSatellites } from "./satellites.mjs";
import { compactLaunches, compactNews, compactPlanets } from "./extras.mjs";

export function sampleSatellites(now = new Date(), crowd = 9000) {
  let s = 11;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const EPOCH = new Date(now.getTime() - 6 * 3600e3).toISOString().slice(0, 23);
  const mk = (OBJECT_NAME, NORAD_CAT_ID, OBJECT_ID, MEAN_MOTION, INCLINATION, ECCENTRICITY = 0.0006, extra = {}) => ({ OBJECT_NAME, NORAD_CAT_ID, OBJECT_ID, EPOCH, MEAN_MOTION, INCLINATION, ECCENTRICITY,
    RA_OF_ASC_NODE: r() * 360, ARG_OF_PERICENTER: r() * 360, MEAN_ANOMALY: r() * 360, BSTAR: MEAN_MOTION > 11 ? 0.0002 : 0, MEAN_MOTION_DOT: 0, MEAN_MOTION_DDOT: 0, ...extra });
  const L = { stations: [mk("ISS (ZARYA)", 25544, "1998-067A", 15.5, 51.64), mk("CSS (TIANHE)", 48274, "2021-035A", 15.6, 41.47)],
    science: [mk("HST", 20580, "1990-037B", 15.25, 28.47)], starlink: [], oneweb: [], gnss: [], weather: [], geo: [], "iridium-NEXT": [], amateur: [], active: [] };
  for (let i = 0; i < crowd; i++) {
    const shell = [[53.05, 15.06], [53.2, 15.07], [43, 15.1], [70, 15.05], [97.6, 15.05]][Math.floor(r() * 5)];
    L.starlink.push(mk(`STARLINK-${1000 + i}`, 50000 + i, `20${19 + (i % 8)}-${String(1 + (i % 300)).padStart(3, "0")}A`, shell[1], shell[0]));
  }
  for (let i = 0; i < 650; i++) L.oneweb.push(mk(`ONEWEB-${i}`, 44000 + i, "2020-008A", 13.16, 87.9));
  for (let i = 0; i < 125; i++) L.gnss.push(mk(["GPS BIIF", "GALILEO", "COSMOS GLONASS", "BEIDOU-3 M"][i % 4] + `-${i}`, 37000 + i, "2011-036A", [2.0056, 1.7047, 2.131, 1.862][i % 4], [55, 56, 64.8, 55][i % 4], 0.002));
  for (let i = 0; i < 560; i++) L.geo.push(mk(i % 40 === 0 ? `GSAT-${7 + i / 40}` : `GEO COMSAT ${i}`, 30000 + i, "2013-044B", 1.00272, r() ** 3 * 9, 0.0003));
  for (let i = 0; i < 60; i++) L.weather.push(mk(`NOAA ${i}`, 33000 + i, "2009-005A", 14.13, 98.9));
  for (let i = 0; i < 1500; i++) L.active.push(mk(`EARTH IMAGER ${i}`, 60000 + i, "2022-010C", 14.9 + r() * 0.5, 97.4 + r()));
  for (let i = 0; i < 45; i++) L.active.push(mk(`MOLNIYA ${i}`, 28000 + i, "2004-005A", 2.0064, 63.4, 0.7, { ARG_OF_PERICENTER: 270 }));
  L.active.push(...Object.entries(L).filter(([k]) => k !== "active").flatMap(([, v]) => v));
  return compactSatellites(L, now);
}

export function samplePlanets(now = new Date()) {
  const P = (pl_name, hostname, ra, dec, sy_dist, sy_pnum, pl_rade, pl_bmasse, pl_orbper, pl_orbsmax, pl_eqt, pl_insol, disc_year, discoverymethod, st_teff, st_rad, st_mass, sy_vmag, pl_orbeccen = 0) =>
    ({ pl_name, hostname, ra, dec, sy_dist, sy_pnum, pl_rade, pl_bmasse, pl_orbper, pl_orbsmax, pl_orbeccen, pl_eqt, pl_insol, disc_year, discoverymethod, st_teff, st_rad, st_mass, sy_vmag });
  const T = (n, r, m, per, a, eqt, f, y) => P(`TRAPPIST-1 ${n}`, "TRAPPIST-1", 346.6224, -5.0414, 12.43, 7, r, m, per, a, eqt, f, y, "Transit", 2566, 0.119, 0.09, 17.02);
  const K = (n, r, per, a, eqt, y) => P(`KOI-351 ${n}`, "KOI-351", /* NASA's name for Kepler-90 */ 284.4334, 49.3052, 855.8, 8, r, null, per, a, eqt, null, y, "Transit", 6080, 1.2, 1.2, 14);
  return compactPlanets([
    T("b", 1.116, 1.374, 1.51, 0.01154, 398, 4.153, 2016), T("c", 1.097, 1.308, 2.4219, 0.0158, 340, 2.214, 2016), T("d", 0.788, 0.388, 4.0492, 0.02227, 286, 1.115, 2016),
    T("e", 0.92, 0.692, 6.101, 0.02925, 250, 0.646, 2017), T("f", 1.045, 1.039, 9.2065, 0.03849, 218, 0.373, 2017), T("g", 1.129, 1.321, 12.3529, 0.04683, 197, 0.252, 2017), T("h", 0.755, 0.326, 18.7672, 0.06189, 172, 0.144, 2017),
    P("Proxima Cen b", "Proxima Cen", 217.3935, -62.6762, 1.301, 2, 1.02, 1.055, 11.18465, 0.04848, 218, 0.641, 2016, "Radial Velocity", 2900, 0.141, 0.122, 11.01),
    P("Proxima Cen d", "Proxima Cen", 217.3935, -62.6762, 1.301, 2, 0.692, 0.26, 5.12338, 0.02881, 282, 1.814, 2025, "Radial Velocity", 2900, 0.141, 0.122, 11.01),
    P("51 Peg b", "51 Peg", 344.3675, 20.7689, 15.46, 1, 13.2, 146.2, 4.23, 0.0527, 1250, null, 1995, "Radial Velocity", 5758, 1.18, 1.03, 5.45),
    P("HD 209458 b", "HD 209458", 330.7951, 18.8843, 48.3, 1, 15.2, 232, 3.5247, 0.0475, 1477, null, 1999, "Radial Velocity", 6091, 1.19, 1.23, 7.63),
    P("Kepler-186 f", "Kepler-186", 298.6527, 43.955, 177.59, 5, 1.17, null, 129.9441, 0.432, 188, 0.29, 2014, "Transit", 3755, 0.52, 0.54, 15.29),
    P("Kepler-186 b", "Kepler-186", 298.6527, 43.955, 177.59, 5, 1.07, null, 3.8868, 0.0343, 593, null, 2014, "Transit", 3755, 0.52, 0.54, 15.29),
    P("Kepler-452 b", "Kepler-452", 296.0037, 44.2776, 551.7, 1, 1.63, 3.29, 384.843, 1.046, 265, 1.1, 2015, "Transit", 5757, 1.11, 1.04, 13.43),
    P("Kepler-22 b", "Kepler-22", 289.2175, 47.8845, 194.6, 1, 2.1, 9.1, 289.8639, 0.812, 279, 1.013, 2011, "Transit", 5596, 0.87, 0.86, 11.66),
    P("K2-18 b", "K2-18", 172.5602, 7.5884, 38.1, 2, 2.61, 8.63, 32.9396, 0.1429, 255, 1.005, 2015, "Transit", 3457, 0.41, 0.36, 13.48, 0.09),
    P("HR 8799 b", "HR 8799", 346.8696, 21.1343, 41.24, 4, 13.5, 1907, 170000, 68, 870, null, 2008, "Imaging", 7430, 1.34, 1.52, 5.95),
    P("HR 8799 e", "HR 8799", 346.8696, 21.1343, 41.24, 4, 13.1, 2543, 18000, 16.4, 1150, null, 2010, "Imaging", 7430, 1.34, 1.52, 5.95, 0.15),
    P("WASP-12 b", "WASP-12", 97.6367, 29.6723, 427, 1, 21.7, 467, 1.0914, 0.0234, 2593, null, 2008, "Transit", 6360, 1.66, 1.43, 11.57),
    P("55 Cnc e", "55 Cnc", 133.1492, 28.3308, 12.59, 5, 1.875, 7.99, 0.7365, 0.01544, 1958, null, 2004, "Radial Velocity", 5172, 0.94, 0.91, 5.95, 0.05),
    P("55 Cnc b", "55 Cnc", 133.1492, 28.3308, 12.59, 5, 13.9, 264, 14.6516, 0.1134, 700, null, 1996, "Radial Velocity", 5172, 0.94, 0.91, 5.95),
    P("55 Cnc d", "55 Cnc", 133.1492, 28.3308, 12.59, 5, 13, 1232, 5574, 5.957, null, null, 2002, "Radial Velocity", 5172, 0.94, 0.91, 5.95, 0.13),
    K("b", 1.31, 7.008, 0.074, 1056, 2013), K("c", 1.18, 8.7194, 0.089, 983, 2013), K("i", 1.32, 14.449, 0.107, 709, 2017), K("d", 2.88, 59.7367, 0.32, 514, 2013), K("e", 2.67, 91.9391, 0.42, 455, 2013), K("f", 2.89, 124.9144, 0.48, 418, 2013), K("g", 8.13, 210.6, 0.71, 342, 2013), K("h", 11.32, 331.6, 1.01, 292, 2013),
    P("PSR B1257+12 c", "PSR B1257+12", 195.0149, 12.6821, 600, 3, null, 4.3, 66.5419, 0.36, null, null, 1992, "Pulsar Timing", null, null, 1.4, null, 0.02),
  ], now);
}
export const sampleNews = (now = new Date()) => compactNews({ results: Array.from({ length: 12 }, (_, i) => ({ title: `Sample headline ${i + 1}: something happened in space`, news_site: ["Sample Times", "Example News"][i % 2], url: `https://example.org/story-${i + 1}`, published_at: new Date(now.getTime() - i * 5 * 3600e3).toISOString(), summary: i === 1 ? "" : `Sample summary ${i + 1}. This is what the story is about, in two or three sentences written by the site that published it.` })) }, now);
export const sampleLaunches = (now = new Date()) => compactLaunches({ results: Array.from({ length: 8 }, (_, i) => ({ name: ["Falcon 9 | Sample satellites", "PSLV | Sample payload", "Electron | Sample mission"][i % 3], net: new Date(now.getTime() + (i * 40 + 5) * 3600e3).toISOString(), status: { abbrev: i % 3 ? "TBC" : "Go" }, launch_service_provider: { name: ["SpaceX", "ISRO", "Rocket Lab"][i % 3] }, pad: { location: { name: ["Florida, USA", "Sriharikota, India", "Mahia, New Zealand"][i % 3] } } })) }, now);

export const samples = (now = new Date()) => ({ "satellites.json": sampleSatellites(now), "exoplanets.json": samplePlanets(now), "news.json": sampleNews(now), "launches.json": sampleLaunches(now) });

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const out = process.argv[2] ?? "public/data";
  mkdirSync(out, { recursive: true });
  for (const [f, d] of Object.entries(samples())) writeFileSync(`${out}/${f}`, JSON.stringify(d));
  console.log(`Sample live data written to ${out}`);
}
