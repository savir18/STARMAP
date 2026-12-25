import { FLAG_COLOUR_OK, FLAG_PHOT_HIP, isPreview, type Catalog } from "../data/catalog";
import { dlHtml, hrHtml, lightTravel } from "./learn";
import { evolLabel, variLabel, type BlackHole, type Planet, type StarProps } from "../data/gaia-extras";
import { releaseName, starLabel, type NameEntry } from "../data/search";
import { formatDec, formatDistance, formatRa, temperatureFromBpRp } from "./format";
import type { SolarBody } from "../astro/planets";
import type { NearStars } from "../render/space";
import type { Tonight } from "../astro/tonight";
import type { DeepSky } from "../data/dso";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export interface PanelExtras { altAz?: { alt: number; az: number } | null; ra: number; dec: number; epochLabel: string; nowYear?: number; gaia?: StarProps | null }

const fmtSun = (x: number, unit: string) => `${x >= 100 ? Math.round(x).toLocaleString("en") : x >= 10 ? x.toFixed(0) : x.toFixed(x < 1 ? 2 : 1)} ${unit}`;
/** Gaia's own measurements of a star, as fact rows. */
export function gaiaRows(g: StarProps): [string, string][] {
  const rows: [string, string][] = [];
  if (g.teff) rows.push(["Temperature (Gaia)", `${(Math.round(g.teff / 10) * 10).toLocaleString("en")} K`]);
  if (g.r) rows.push(["Size (Gaia)", `${fmtSun(g.r, "times the Sun's radius")}`]);
  if (g.lum) rows.push(["Luminosity (Gaia)", `${fmtSun(g.lum, "times the Sun")}`]);
  if (g.mass) rows.push(["Mass", `${fmtSun(g.mass, "Suns")}`]);
  if (g.age) rows.push(["Age", `about ${g.age < 1 ? `${Math.round(g.age * 1000)} million` : `${g.age.toFixed(1)} billion`} years`]);
  const stage = evolLabel(g.evol, g.r);
  if (stage) rows.push(["Life stage", stage]);
  if (g.vari) rows.push(["Variable", esc(variLabel(g.vari))]);
  return rows;
}

export function detailsHtml(i: number, cat: Catalog, names: NameEntry[], extra: PanelExtras): string {
  const name = starLabel(i, cat, names);
  const entry = names.find((n) => n.index === i);
  const preview = isPreview(cat.release);
  const fromHip = (cat.flags[i] & FLAG_PHOT_HIP) !== 0;
  const colourOk = (cat.flags[i] & FLAG_COLOUR_OK) !== 0;
  const rgb = `#${cat.rgb[i].toString(16).padStart(6, "0")}`;
  const teff = colourOk ? temperatureFromBpRp(cat.bpRp[i]) : null;
  const pm = Math.hypot(cat.pmra[i], cat.pmdec[i]);
  const rows: [string, string][] = [], more: [string, string][] = []; // what anyone would ask first; the measurements behind it below
  rows.push(["Distance", formatDistance(cat.plx[i], cat.plxOverErr[i], fromHip || preview)]);
  const magLabel = preview ? "Magnitude (V)" : fromHip ? "Magnitude (G, from Hipparcos)" : "Magnitude (G)";
  rows.push([magLabel, cat.g[i].toFixed(2)]);
  rows.push(["Colour", colourOk
    ? `<span class="swatch" style="background:${rgb}"></span>${teff ? `about ${(Math.round(teff / 50) * 50).toLocaleString("en")} K · ` : ""}BP−RP ${cat.bpRp[i].toFixed(2)}`
    : "unreliable"]);
  if (extra.altAz) {
    rows.push(["Altitude", `${extra.altAz.alt.toFixed(1)}°${extra.altAz.alt < 0 ? " (below the horizon)" : ""}`]);
    rows.push(["Azimuth", `${extra.altAz.az.toFixed(1)}° (${compass(extra.altAz.az)})`]);
  }
  if (extra.gaia) rows.push(...gaiaRows(extra.gaia));
  more.push([`RA (${extra.epochLabel})`, formatRa(extra.ra)]);
  more.push([`Dec (${extra.epochLabel})`, formatDec(extra.dec)]);
  more.push(["Proper motion", Number.isFinite(pm) ? `${pm.toFixed(1)} mas/yr` : "unknown"]);
  more.push(["Radial velocity", Number.isFinite(cat.rv[i]) ? `${cat.rv[i].toFixed(1)} km/s ${cat.rv[i] < 0 ? "(approaching)" : "(receding)"}` : "unknown"]);
  if (cat.hip[i] > 0) more.push(["Hipparcos", `HIP ${cat.hip[i]}`]);
  if (cat.ids[i] > 0n) more.push([releaseName(cat.release), cat.ids[i].toString()]);

  const trusted = cat.plx[i] > 0 && (fromHip || preview || cat.plxOverErr[i] > 10);
  const light = trusted ? lightTravel((1000 / cat.plx[i]) * 3.26156, extra.nowYear ?? new Date().getFullYear()) : null;
  const link = `${light ? `<p class="light">✦ ${esc(light.text)}</p>` : ""}${trusted && colourOk ? hrHtml() : ""}`;
  const sub = [entry?.bayer, entry?.name && name !== entry.name ? entry.name : ""].filter(Boolean).join(" · ");
  return `<h2>${esc(name)}</h2><div class="sub">${esc(sub || (preview ? "Preview data" : releaseName(cat.release)))}</div>
<p class="eye">${seenWith(cat.g[i])}</p>
${dlHtml(rows)}<details class="more"><summary>All measurements</summary>${dlHtml(more)}</details>${link}`;
}
/** What it takes to see something this bright, in plain words. */
export function seenWith(mag: number): string {
  return mag < 1.6 ? "One of the brightest stars in the sky" : mag < 3.6 ? "Bright enough to see from a town" : mag < 6.1 ? "Visible to the eye from a dark place" : mag < 9.6 ? "Too faint for the eye: try binoculars" : "Too faint for the eye: it takes a telescope";
}

function compass(az: number): string {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8];
}

export function bodyHtml(b: SolarBody, aa: { alt: number; az: number } | null): string {
  const rows: [string, string][] = [["Magnitude", b.mag.toFixed(1)]];
  if (b.name === "Moon") {
    rows.push(["Phase", `${Math.round(b.phase * 100)}% lit`]);
    rows.push(["Distance", `${(Math.round((b.distAu * 149597870.7) / 1000) * 1000).toLocaleString("en")} km`]);
  } else {
    const minutes = (b.distAu * 149597870.7) / 299792.458 / 60;
    rows.push(["Distance", `${b.distAu.toFixed(2)} AU (${Math.round(minutes)} light-minutes)`]);
    if (b.name !== "Sun") rows.push(["Phase", `${Math.round(b.phase * 100)}% lit`]);
  }
  if (aa) {
    rows.push(["Altitude", `${aa.alt.toFixed(1)}°${aa.alt < 0 ? " (below the horizon)" : ""}`]);
    rows.push(["Azimuth", `${aa.az.toFixed(1)}° (${compass(aa.az)})`]);
  }
  rows.push(["RA (J2000)", formatRa(b.ra)]);
  rows.push(["Dec (J2000)", formatDec(b.dec)]);
  const note = b.name === "Sun" ? `<div class="links">Never look at the Sun through binoculars or a telescope.</div>` : "";
  return `<h2>${esc(b.name)}</h2><div class="sub">${b.name === "Sun" ? "Our star" : b.name === "Moon" ? "Earth's moon" : "Planet"} · position from astronomy-engine</div>
${dlHtml(rows)}${note}`;
}

export function nearHtml(i: number, n: NearStars, name: string, here = false): string {
  const x = n.xyz[3 * i], y = n.xyz[3 * i + 1], z = n.xyz[3 * i + 2];
  const pc = Math.hypot(x, y, z), ly = pc * 3.26156;
  const lum = Math.pow(10, (4.83 - n.absmag[i]) / 2.5);
  const lumText = lum >= 10 ? `about ${Math.round(lum)} times the Sun` : lum >= 1 ? `about ${lum.toFixed(1)} times the Sun` : `about ${(lum * 100).toPrecision(2)}% of the Sun`;
  const rgb = `#${n.rgb[i].toString(16).padStart(6, "0")}`;
  const rows: [string, string][] = [
    ["Distance", `${ly < 100 ? ly.toFixed(1) : Math.round(ly)} light-years (${pc.toFixed(2)} pc)`],
    ["Brightness from Earth", `magnitude ${n.g[i].toFixed(2)}`],
    ["Absolute magnitude", n.absmag[i].toFixed(2)],
    ["Luminosity", `${lumText} (visible light, rough)`],
    ["Colour", `<span class="swatch" style="background:${rgb}"></span>`],
    ["Position (galactic)", `x ${x.toFixed(1)}, y ${y.toFixed(1)}, z ${z.toFixed(1)} pc`],
  ];
  if (n.hip[i] > 0) rows.push(["Hipparcos", `HIP ${n.hip[i]}`]);
  const light = lightTravel(ly, new Date().getFullYear());
  return `<h2>${esc(name)}</h2><div class="sub">Within 50 parsecs of the Sun</div>
${here ? "" : `<button class="fly" data-action="fly">Fly here ✦</button>`}
${dlHtml(rows)}${light ? `<p class="light">✦ ${esc(light.text)}</p>` : ""}${Number.isFinite(n.bpRp[i]) ? hrHtml() : ""}`;
}

export function blackHoleHtml(b: BlackHole): string {
  const rows: [string, string][] = [];
  if (b.m_bh) rows.push(["Black hole mass", `about ${b.m_bh.toFixed(b.m_bh < 20 ? 1 : 0)} Suns`]);
  if (b.m_star) rows.push(["Companion star", `${b.m_star.toFixed(2)} Suns${b.g ? `, magnitude ${b.g.toFixed(1)}` : ""}`]);
  if (b.period_yr) rows.push(["Orbit", `${b.period_yr < 2 ? `${Math.round(b.period_yr * 365)} days` : `${b.period_yr.toFixed(1)} years`}${b.ecc !== null ? `, ${b.ecc > 0.5 ? "very stretched" : b.ecc > 0.2 ? "oval" : "nearly round"}` : ""}`]);
  if (b.ly) rows.push(["Distance", `about ${b.ly.toLocaleString("en")} light-years`]);
  rows.push(["Gaia DR4", b.id]);
  return `<h2>${esc(b.name)}</h2><div class="sub">A dormant black hole found by Gaia</div>
${dlHtml(rows)}<p class="light">✦ It gives off no light. Gaia found it by the wobble it gives the star it orbits with. <button class="term" data-term="bh" aria-expanded="false">What is a black hole?</button></p>`;
}

export function planetHtml(p: Planet): string {
  const rows: [string, string][] = [
    ["Found by", p.transit ? "transit: the star dims as the planet crosses it" : "astrometry: the star wobbles as the planet pulls on it"],
    ["Status", p.confirmed ? "confirmed planet" : "candidate (not yet confirmed)"],
  ];
  if (p.known) rows.push(["Known as", esc(p.known)]);
  if (p.g !== null) rows.push(["Host star", `magnitude ${p.g.toFixed(1)}`]);
  if (p.ly) rows.push(["Distance", `about ${p.ly.toLocaleString("en")} light-years`]);
  return `<h2>${esc(p.name)}</h2><div class="sub">${p.confirmed ? "A planet" : "A possible planet"} found by Gaia</div>
${dlHtml(rows)}`;
}

export function tonightHtml(t: Tonight, place: string, fmt: (d: Date) => string): string {
  const f = (d: Date | null) => (d ? fmt(d) : "—");
  const rows: [string, string][] = [];
  if (t.sunset) rows.push(["Sunset", f(t.sunset)]);
  if (t.darkStart && t.darkEnd) rows.push(["Dark sky", `${f(t.darkStart)} to ${f(t.darkEnd)}`]);
  if (t.sunrise) rows.push(["Sunrise", f(t.sunrise)]);
  rows.push(["Moon", `${t.moon.phaseName}, ${Math.round(t.moon.illumination * 100)}% lit`]);
  rows.push(["Moonrise / set", `${f(t.moon.rise)} / ${f(t.moon.set)}`]);
  const visible = t.planets.filter((p) => p.visible);
  const planets = visible.length
    ? `<ul class="tonight">${visible.map((p) => `<li><b>${esc(p.name)}</b> highest around ${p.bestTime ? fmt(p.bestTime) : "—"}, ${Math.round(p.bestAlt)}° up in the ${p.dir} (mag ${p.mag.toFixed(1)})</li>`).join("")}</ul>`
    : `<p class="sub">No bright planets well placed tonight.</p>`;
  return `<h2>Tonight from ${esc(place)}</h2><div class="sub">${esc(t.note || "Times in your device's time zone")}</div>
${dlHtml(rows)}
<h3 class="tonight-h">Planets</h3>${planets}`;
}

export function dsoHtml(d: DeepSky, aa: { alt: number; az: number } | null): string {
  const rows: [string, string][] = [["Type", esc(d.kind)]];
  if (d.mag !== null) rows.push(["Magnitude", d.mag.toFixed(1)]);
  if (d.size) rows.push(["Size", `${esc(d.size)}′`]);
  if (aa) {
    rows.push(["Altitude", `${aa.alt.toFixed(1)}°${aa.alt < 0 ? " (below the horizon)" : ""}`]);
    rows.push(["Azimuth", `${aa.az.toFixed(1)}° (${compass(aa.az)})`]);
  }
  rows.push(["RA (J2000)", formatRa(d.ra)]);
  rows.push(["Dec (J2000)", formatDec(d.dec)]);
  const sub = [d.id !== d.name ? d.id : "", d.ngc].filter(Boolean).join(" · ");
  return `<h2>${esc(d.name)}</h2><div class="sub">${esc(sub || "Messier catalogue")}</div>
${dlHtml(rows)}`;
}

export function helpHtml(): string {
  const keys: [string, string][] = [
    ["/", "Search"], ["f", "Find stars by their properties"], ["1 2 3 4 5", "Sky map, planetarium, tonight's sky, 3D nearby, objects in 3D"], ["c n m g", "Constellations, names, deep sky, grid"],
    ["r", "Red light"], ["l", "Layers"], ["t", "Time travel"], ["Space", "Play or pause time travel"], ["+ −", "Zoom"],
    ["Arrow keys", "Move around"], ["w s", "3D: travel forwards or back"], ["Double-click", "3D: fly to a star"], ["Esc", "Close details"], ["?", "This help"],
  ];
  const touch: [string, string][] = [
    ["Drag", "Look around"], ["Pinch", "Zoom in and out"], ["Tap", "Meet a star, a planet or a nebula"], ["Search", "Find anything by name, on the sky or on the site"],
    ["Sky", "The map, the planetarium, tonight's sky and 3D"], ["Discover", "Satellites, planets, films, the calendar and more"], ["Learn", "Guided tours and short lessons"], ["Back", "Goes up one step"],
  ];
  return `<h2>Using Starloom</h2><div class="sub">Drag to move, scroll or pinch to zoom, tap a star for details.</div>
<dl class="for-touch">${touch.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
<dl class="for-keys">${keys.map(([k, v]) => `<dt><kbd>${esc(k)}</kbd></dt><dd>${esc(v)}</dd>`).join("")}</dl>
<div class="links">Lost? The box in the bottom corner shows where you are looking on the whole sky (or, in 3D, where you are around the Sun). Click it to go somewhere; ⌂ resets the view.</div>
<div class="links">Share a view by adding <code>#map</code>, <code>#planetarium</code>, <code>#tonight</code>, <code>#3d</code> or <code>#objects</code> to the address.
Once loaded, Starloom also works offline, for dark sites with no signal.</div>
<h3 class="tonight-h">Credits</h3>
<div class="links credits">Star data: ESA/Gaia/DPAC (Gaia DR4), with the brightest stars from ESA's Hipparcos mission. Constellation lines and Messier objects: d3-celestial by Olaf Frohn (BSD 3-Clause). Planet positions: astronomy-engine (MIT). Star summaries and photos: Wikipedia (CC BY-SA). 3D models of nebulae, galaxies and the Milky Way are illustrations.</div>`;
}
