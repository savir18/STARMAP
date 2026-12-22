// Turns CelesTrak's GP data (OMM JSON, one list per group) into the compact file the site loads.
// Used by fetch-live.mjs during the deploy; kept separate so it can be tested.

/** Groups we ask CelesTrak for, in the order that decides a satellite's category. */
export const SAT_GROUPS = [
  ["stations", "stations"],
  ["starlink", "starlink"],
  ["oneweb", "oneweb"],
  ["gnss", "gnss"],
  ["weather", "weather"],
  ["science", "science"],
  ["geo", "comms"],
  ["iridium-NEXT", "comms"],
  ["amateur", "amateur"],
];

const num = (v) => (typeof v === "number" ? v : Number(v));

/**
 * @param {Record<string, any[]>} lists  CelesTrak OMM lists keyed by group name; "active" holds every satellite
 * @param {Date} now
 */
export function compactSatellites(lists, now = new Date()) {
  const category = new Map();
  for (const [group, cat] of SAT_GROUPS) for (const o of lists[group] ?? []) if (!category.has(num(o.NORAD_CAT_ID))) category.set(num(o.NORAD_CAT_ID), cat);
  const seen = new Set();
  const rows = [];
  const all = [...(lists.active ?? []), ...SAT_GROUPS.flatMap(([g]) => lists[g] ?? [])];
  for (const o of all) {
    const id = num(o.NORAD_CAT_ID);
    if (!Number.isFinite(id) || seen.has(id)) continue;
    const f = [o.MEAN_MOTION, o.ECCENTRICITY, o.INCLINATION, o.RA_OF_ASC_NODE, o.ARG_OF_PERICENTER, o.MEAN_ANOMALY, o.BSTAR, o.MEAN_MOTION_DOT, o.MEAN_MOTION_DDOT].map(num);
    if (f.some((x) => !Number.isFinite(x)) || !(f[0] > 0) || typeof o.EPOCH !== "string") continue;
    seen.add(id);
    rows.push([String(o.OBJECT_NAME ?? "").trim(), id, String(o.OBJECT_ID ?? ""), o.EPOCH.slice(0, 23), ...f, category.get(id) ?? "other"]);
  }
  rows.sort((a, b) => a[1] - b[1]);
  return { updated: now.toISOString(), source: "CelesTrak (celestrak.org), GP data", fields: ["name", "norad", "intl", "epoch", "mm", "ecc", "inc", "raan", "argp", "ma", "bstar", "mmdot", "mmddot", "cat"], sats: rows };
}
