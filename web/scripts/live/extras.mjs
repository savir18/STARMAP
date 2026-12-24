// Compact versions of the other live sources: NASA's exoplanet table, space news headlines, upcoming launches.

const num = (v) => { const n = typeof v === "number" ? v : v === null || v === undefined || v === "" ? NaN : Number(v); return Number.isFinite(n) ? n : null; };
const round = (v, d) => (v === null ? null : Number(v.toFixed(d)));

/** Columns asked of the NASA Exoplanet Archive (table pscomppars), with the digits worth keeping. */
export const PLANET_COLUMNS = [
  ["pl_name", "name"], ["hostname", "host"], ["ra", "ra", 4], ["dec", "dec", 4], ["sy_dist", "pc", 3], ["sy_pnum", "count", 0],
  ["pl_rade", "radius", 3], ["pl_bmasse", "mass", 3], ["pl_orbper", "period", 5], ["pl_orbsmax", "au", 5], ["pl_orbeccen", "ecc", 3],
  ["pl_eqt", "temp", 0], ["pl_insol", "flux", 3], ["disc_year", "year", 0], ["discoverymethod", "method"],
  ["st_teff", "teff", 0], ["st_rad", "srad", 3], ["st_mass", "smass", 3], ["sy_vmag", "vmag", 2],
];
export const PLANET_URL = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=json&query=" +
  encodeURIComponent(`select ${PLANET_COLUMNS.map((c) => c[0]).join(",")} from pscomppars`);

export function compactPlanets(rows, now = new Date()) {
  const out = [];
  for (const r of rows ?? []) {
    if (!r?.pl_name || !r.hostname) continue;
    out.push(PLANET_COLUMNS.map(([k, , d]) => (d === undefined ? String(r[k] ?? "") : round(num(r[k]), d))));
  }
  out.sort((a, b) => (a[4] ?? 1e9) - (b[4] ?? 1e9) || a[0].localeCompare(b[0]));
  return { updated: now.toISOString(), source: "NASA Exoplanet Archive, Planetary Systems Composite Data", fields: PLANET_COLUMNS.map((c) => c[1]), planets: out };
}

const web = (u) => (typeof u === "string" && /^https:\/\//.test(u) ? u : null);

/** Headlines only (title, who wrote it, when, link): the articles stay on their own sites. */
export function compactNews(j, now = new Date()) {
  const items = (j?.results ?? []).map((a) => ({ title: String(a.title ?? "").trim(), site: String(a.news_site ?? "").trim(), url: web(a.url), at: a.published_at, summary: String(a.summary ?? "").replace(/\s+/g, " ").trim().slice(0, 700) }))
    .filter((a) => a.title && a.url && !Number.isNaN(Date.parse(a.at)));
  return { updated: now.toISOString(), source: "Spaceflight News API", items: items.slice(0, 40) };
}

export function compactLaunches(j, now = new Date()) {
  const items = (j?.results ?? []).map((l) => ({
    name: String(l.name ?? "").trim(), at: l.net, status: String(l.status?.abbrev ?? l.status?.name ?? ""),
    who: String(l.launch_service_provider?.name ?? l.lsp_name ?? ""), where: String(l.pad?.location?.name ?? l.location ?? l.pad ?? ""),
    precise: !l.net_precision || /^(second|minute|hour)$/i.test(l.net_precision.name ?? ""),
  })).filter((l) => l.name && !Number.isNaN(Date.parse(l.at)) && Date.parse(l.at) > now.getTime() - 3600e3);
  items.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return { updated: now.toISOString(), source: "Launch Library 2 (The Space Devs)", items: items.slice(0, 20) };
}
