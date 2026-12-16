import { FLAG_COLOUR_OK, FLAG_PHOT_HIP, isPreview, type Catalog } from "../data/catalog";
import { releaseName, starLabel, type NameEntry } from "../data/search";
import { formatDec, formatDistance, formatRa, temperatureFromBpRp } from "./format";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export interface PanelExtras { altAz?: { alt: number; az: number } | null; ra: number; dec: number; epochLabel: string }

export function detailsHtml(i: number, cat: Catalog, names: NameEntry[], extra: PanelExtras): string {
  const name = starLabel(i, cat, names);
  const entry = names.find((n) => n.index === i);
  const preview = isPreview(cat.release);
  const fromHip = (cat.flags[i] & FLAG_PHOT_HIP) !== 0;
  const colourOk = (cat.flags[i] & FLAG_COLOUR_OK) !== 0;
  const rgb = `#${cat.rgb[i].toString(16).padStart(6, "0")}`;
  const teff = colourOk ? temperatureFromBpRp(cat.bpRp[i]) : null;
  const pm = Math.hypot(cat.pmra[i], cat.pmdec[i]);
  const rows: [string, string][] = [];
  const magLabel = preview ? "Magnitude (V)" : fromHip ? "Magnitude (G, from Hipparcos)" : "Magnitude (G)";
  rows.push([magLabel, cat.g[i].toFixed(2)]);
  rows.push(["Colour", colourOk
    ? `<span class="swatch" style="background:${rgb}"></span>BP−RP ${cat.bpRp[i].toFixed(2)}${teff ? ` · about ${Math.round(teff / 50) * 50} K` : ""}`
    : "unreliable"]);
  rows.push(["Distance", formatDistance(cat.plx[i], cat.plxOverErr[i], fromHip || preview)]);
  if (extra.altAz) {
    rows.push(["Altitude", `${extra.altAz.alt.toFixed(1)}°${extra.altAz.alt < 0 ? " (below the horizon)" : ""}`]);
    rows.push(["Azimuth", `${extra.altAz.az.toFixed(1)}° (${compass(extra.altAz.az)})`]);
  }
  rows.push([`RA (${extra.epochLabel})`, formatRa(extra.ra)]);
  rows.push([`Dec (${extra.epochLabel})`, formatDec(extra.dec)]);
  rows.push(["Proper motion", Number.isFinite(pm) ? `${pm.toFixed(1)} mas/yr` : "unknown"]);
  rows.push(["Radial velocity", Number.isFinite(cat.rv[i]) ? `${cat.rv[i].toFixed(1)} km/s ${cat.rv[i] < 0 ? "(approaching)" : "(receding)"}` : "unknown"]);
  if (cat.hip[i] > 0) rows.push(["Hipparcos", `HIP ${cat.hip[i]}`]);
  if (cat.ids[i] > 0n) rows.push([releaseName(cat.release), cat.ids[i].toString()]);

  const simbadId = cat.hip[i] > 0 ? `HIP ${cat.hip[i]}` : cat.ids[i] > 0n && !preview ? `${releaseName(cat.release)} ${cat.ids[i]}` : null;
  const link = simbadId
    ? `<div class="links"><a href="https://simbad.cds.unistra.fr/simbad/sim-id?Ident=${encodeURIComponent(simbadId)}" target="_blank" rel="noopener">Look up in SIMBAD ↗</a></div>`
    : "";
  const sub = [entry?.bayer, entry?.name && name !== entry.name ? entry.name : ""].filter(Boolean).join(" · ");
  return `<h2>${esc(name)}</h2><div class="sub">${esc(sub || (preview ? "Preview data" : releaseName(cat.release)))}</div>
<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>${link}`;
}

function compass(az: number): string {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8];
}
