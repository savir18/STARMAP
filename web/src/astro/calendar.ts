// The space calendar: what happens in the sky over the coming months, worked out with
// astronomy-engine (MIT): eclipses, Moon phases, seasons, oppositions, the best evenings for
// Mercury and Venus, close meetings of planets and the Moon, and meteor-shower peaks.
import { dateLocale } from "../i18n/i18n";
import {
  AngleFromSun, Body, Equator, Horizon, Illumination, NextGlobalSolarEclipse, NextLocalSolarEclipse, NextLunarEclipse,
  NextMoonQuarter, Observer as AeObserver, SearchGlobalSolarEclipse, SearchLocalSolarEclipse, SearchLunarEclipse,
  SearchAltitude, SearchMaxElongation, SearchMoonQuarter, SearchRelativeLongitude, Seasons,
} from "astronomy-engine";
import { SHOWERS } from "../ui/fun";

export type EventKind = "eclipse" | "moon" | "planet" | "meeting" | "meteor" | "season";
export interface SkyEvent {
  id: string;
  date: Date;
  kind: EventKind;
  title: string;
  detail: string;
  /** Where to look: a body's name, or a sky position. */
  look?: { body?: string; ra?: number; dec?: number };
  /** Can the person see it from where they are (when it matters, e.g. eclipses)? */
  visible?: boolean;
}

const DAY = 86400e3;
const PLANETS: [string, Body][] = [["Mercury", Body.Mercury], ["Venus", Body.Venus], ["Mars", Body.Mars], ["Jupiter", Body.Jupiter], ["Saturn", Body.Saturn]];
const OUTER: [string, Body][] = [["Mars", Body.Mars], ["Jupiter", Body.Jupiter], ["Saturn", Body.Saturn], ["Uranus", Body.Uranus], ["Neptune", Body.Neptune]];
const ECLIPSE: Record<string, string> = { penumbral: "Penumbral", partial: "Partial", total: "Total", annular: "Annular" };

function sep(ra1: number, dec1: number, ra2: number, dec2: number): number {
  const r = Math.PI / 180;
  const c = Math.sin(dec1 * r) * Math.sin(dec2 * r) + Math.cos(dec1 * r) * Math.cos(dec2 * r) * Math.cos((ra1 - ra2) * r);
  return Math.acos(Math.min(1, Math.max(-1, c))) / r;
}
const fmtTime = (d: Date) => d.toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit" });

/**
 * "Planet parades": stretches of days when four or five of the bright planets are up together in a dark sky.
 * Checked at the end of evening twilight and before dawn (Sun 8 degrees down), every third day.
 */
export function lineUps(from: Date, days: number, latDeg: number, lonDeg: number): SkyEvent[] {
  const obs = new AeObserver(latDeg, lonDeg, 0), out: SkyEvent[] = [];
  for (const when of ["evening", "morning"] as const) {
    let run: { d: Date; up: { name: string; az: number; alt: number }[] }[] = [];
    const flush = () => {
      if (run.length >= 2) {
        const best = run.reduce((a, b) => (b.up.length > a.up.length || (b.up.length === a.up.length && Math.min(...b.up.map((p) => p.alt)) > Math.min(...a.up.map((p) => p.alt))) ? b : a));
        const names = [...best.up].sort((a, b) => a.az - b.az).map((p) => p.name), lo = Math.min(...best.up.map((p) => p.az)), hi = Math.max(...best.up.map((p) => p.az));
        const day = (d: Date) => d.toLocaleDateString(dateLocale(), { day: "numeric", month: "long" });
        out.push({ id: `lineup-${when}-${best.d.toISOString().slice(0, 10)}`, date: best.d, kind: "meeting", title: `${names.length === 5 ? "Five" : "Four"} planets line up in the ${when} sky`,
          detail: `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} are all up together, spread along a line across ${hi - lo > 100 ? "much of" : "part of"} the sky. Look about 40 minutes ${when === "evening" ? "after sunset" : "before sunrise"}, from about ${day(run[0].d)} to ${day(run[run.length - 1].d)}.`,
          look: { body: best.up.reduce((a, b) => (b.alt > a.alt ? b : a)).name } });
      }
      run = [];
    };
    for (let k = 0; k < days; k += 3) {
      const start = new Date(from.getTime() + k * DAY);
      const t = SearchAltitude(Body.Sun, obs, when === "evening" ? -1 : 1, start, 1.2, -8);
      if (!t) { flush(); continue; }
      const up = PLANETS.map(([name, b]) => { const e = Equator(b, t, obs, true, true), h = Horizon(t, obs, e.ra, e.dec, "normal"); return { name, az: h.azimuth, alt: h.altitude }; }).filter((p) => p.alt > 5);
      if (up.length >= 4) run.push({ d: t.date, up }); else flush();
    }
    flush();
  }
  return out;
}

/** Everything worth knowing about in the sky from `from` for `days` days, seen from lat/lon, in date order. */
export function skyEvents(from: Date, days: number, latDeg: number, lonDeg: number): SkyEvent[] {
  const end = new Date(from.getTime() + days * DAY);
  const obs = new AeObserver(latDeg, lonDeg, 0);
  const out: SkyEvent[] = [];
  const inRange = (d: Date) => d >= from && d < end;
  const altOf = (body: Body, d: Date) => {
    const eq = Equator(body, d, obs, true, true);
    return Horizon(d, obs, eq.ra, eq.dec, "normal").altitude;
  };

  // Moon phases: full and new
  for (let q = SearchMoonQuarter(from); q.time.date < end; q = NextMoonQuarter(q)) {
    if (q.quarter !== 0 && q.quarter !== 2) continue;
    const d = q.time.date;
    out.push(q.quarter === 2
      ? { id: `full-${d.toISOString().slice(0, 10)}`, date: d, kind: "moon", title: "Full Moon", detail: "The Moon is opposite the Sun and lit all over; it rises at sunset. Faint stars and meteors are hard to see.", look: { body: "Moon" } }
      : { id: `new-${d.toISOString().slice(0, 10)}`, date: d, kind: "moon", title: "New Moon", detail: "No Moon in the night sky: the darkest nights of the month for faint galaxies and the Milky Way." });
  }

  // Equinoxes and solstices
  for (let y = from.getFullYear(); y <= end.getFullYear(); y++) {
    const s = Seasons(y);
    const four: [Date, string, string][] = [
      [s.mar_equinox.date, "March equinox", "Day and night are about equal everywhere; spring begins in the north."],
      [s.jun_solstice.date, "June solstice", "The longest day in the north and the shortest in the south."],
      [s.sep_equinox.date, "September equinox", "Day and night are about equal again; autumn begins in the north."],
      [s.dec_solstice.date, "December solstice", "The shortest day in the north and the longest in the south."],
    ];
    for (const [d, t, x] of four) if (inRange(d)) out.push({ id: `season-${d.toISOString().slice(0, 10)}`, date: d, kind: "season", title: t, detail: x, look: { body: "Sun" } });
  }

  // Lunar eclipses: seen by everyone who has the Moon up at the time
  for (let e = SearchLunarEclipse(from); e.peak.date < end; e = NextLunarEclipse(e.peak)) {
    const d = e.peak.date;
    const up = altOf(Body.Moon, d) > 0;
    const mins = Math.round(e.kind === "total" ? e.sd_total * 2 : e.kind === "partial" ? e.sd_partial * 2 : e.sd_penum * 2);
    out.push({ id: `lunar-${d.toISOString().slice(0, 10)}`, date: d, kind: "eclipse", title: `${ECLIPSE[e.kind] ?? ""} lunar eclipse`,
      detail: `${e.kind === "total" ? "The Moon turns coppery red in Earth's shadow" : e.kind === "partial" ? "Earth's shadow takes a bite out of the Moon" : "The Moon dims slightly in Earth's outer shadow"} for about ${mins} minutes. ${up ? `Visible from your place: middle at ${fmtTime(d)}.` : "The Moon is below your horizon then."}`,
      look: { body: "Moon" }, visible: up });
  }

  // Solar eclipses: the ones you can see from here, plus big ones elsewhere
  const seen = new Set<string>();
  for (let e = SearchLocalSolarEclipse(from, obs); e.peak.time.date < end; e = NextLocalSolarEclipse(e.peak.time, obs)) {
    if (e.peak.altitude < 0) continue;
    const d = e.peak.time.date;
    seen.add(d.toISOString().slice(0, 10));
    out.push({ id: `solar-${d.toISOString().slice(0, 10)}`, date: d, kind: "eclipse", title: `${ECLIPSE[e.kind] ?? ""} solar eclipse, seen from here`,
      detail: `The Moon covers ${Math.round(e.obscuration * 100)}% of the Sun from your place, deepest at ${fmtTime(d)}. Never look at the Sun without eclipse glasses.`,
      look: { body: "Sun" }, visible: true });
  }
  for (let e = SearchGlobalSolarEclipse(from); e.peak.date < end; e = NextGlobalSolarEclipse(e.peak)) {
    const d = e.peak.date;
    if (e.kind !== "total" && e.kind !== "annular") continue;
    const local = seen.has(d.toISOString().slice(0, 10));
    const where = e.latitude !== undefined && e.longitude !== undefined ? ` Best seen near ${Math.abs(e.latitude).toFixed(0)}°${e.latitude >= 0 ? "N" : "S"}, ${Math.abs(e.longitude).toFixed(0)}°${e.longitude >= 0 ? "E" : "W"}.` : "";
    out.push({ id: `solar-global-${d.toISOString().slice(0, 10)}`, date: d, kind: "eclipse", title: `${ECLIPSE[e.kind]} solar eclipse`,
      detail: `${e.kind === "total" ? "Day turns to night along a narrow path." : "A ring of fire: the Moon is too far to cover the whole Sun."}${local ? " From your place it's partial (see the entry for that day)." : " Not visible from your place."}${where}`, look: { body: "Sun" }, visible: local });
  }

  // Oppositions: an outer planet opposite the Sun, closest and brightest, up all night
  for (const [name, body] of OUTER) {
    let t = SearchRelativeLongitude(body, 0, from);
    for (let k = 0; k < 3 && t.date < end; k++) {
      const d = t.date;
      if (inRange(d)) {
        const mag = Illumination(body, d).mag;
        out.push({ id: `opp-${name}-${d.toISOString().slice(0, 10)}`, date: d, kind: "planet", title: `${name} at opposition`,
          detail: `${name} is opposite the Sun: at its closest and brightest (magnitude ${mag.toFixed(1)}), rising at sunset and up all night.${name === "Uranus" || name === "Neptune" ? " You'll need binoculars or a telescope." : ""}`, look: { body: name } });
      }
      t = SearchRelativeLongitude(body, 0, new Date(d.getTime() + 30 * DAY));
    }
  }

  // Mercury and Venus at their greatest distance from the Sun: the best time to catch them
  for (const [name, body] of [["Mercury", Body.Mercury], ["Venus", Body.Venus]] as const) {
    let t = new Date(from);
    for (let k = 0; k < 8; k++) {
      const e = SearchMaxElongation(body, t);
      const d = e.time.date;
      if (d >= end) break;
      if (inRange(d)) out.push({ id: `elong-${name}-${d.toISOString().slice(0, 10)}`, date: d, kind: "planet",
        title: `${name} at its best in the ${e.visibility === "morning" ? "morning" : "evening"} sky`,
        detail: `${name} is ${e.elongation.toFixed(0)}° from the Sun, as far as it gets. Look ${e.visibility === "morning" ? "east before sunrise" : "west after sunset"}.`, look: { body: name } });
      t = new Date(d.getTime() + 20 * DAY);
    }
  }

  // Close meetings: planet with planet (under 2°), the Moon with a bright planet (under 3°)
  const meetDays = Math.min(days, 120);
  const bodies: [string, Body][] = [["Moon", Body.Moon], ...PLANETS];
  const step = 3 * 3600e3;
  const pos = (b: Body, d: Date) => { const e = Equator(b, d, obs, false, true); return [e.ra * 15, e.dec] as const; };
  const pairs: [string, Body, string, Body, number][] = [];
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const [a, ab] = bodies[i], [b, bb] = bodies[j];
    if (a === "Moon" && b === "Mercury") continue;
    pairs.push([a, ab, b, bb, a === "Moon" ? 3 : 2]);
  }
  for (const [a, ab, b, bb, limit] of pairs) {
    let prev = Infinity, prev2 = Infinity, prevT = from;
    for (let t = from.getTime(); t < from.getTime() + meetDays * DAY; t += a === "Moon" ? step : 8 * step) {
      const d = new Date(t);
      const [r1, d1] = pos(ab, d), [r2, d2] = pos(bb, d);
      const s = sep(r1, d1, r2, d2);
      if (prev < prev2 && prev <= s && prev < limit) { // a minimum, one step back
        const sunAngle = Math.min(AngleFromSun(ab, prevT), AngleFromSun(bb, prevT));
        if (sunAngle > 15) out.push({ id: `meet-${a}-${b}-${prevT.toISOString().slice(0, 10)}`, date: prevT, kind: "meeting",
          title: `${a} and ${b} meet`, detail: `They pass ${prev < 1 ? `just ${prev.toFixed(1)}°` : `${prev.toFixed(1)}°`} apart${prev < 1 ? ": a striking pair to the naked eye" : ""}. ${sunAngle < 30 ? "Low in twilight, so look soon after sunset or before sunrise." : ""}`.trim(),
          look: { body: a === "Moon" ? b : a } });
      }
      prev2 = prev; prev = s; prevT = d;
    }
  }

  out.push(...lineUps(from, days, latDeg, lonDeg).filter((e) => inRange(e.date)));

  // Meteor shower peaks
  for (const s of SHOWERS) for (const y of [from.getFullYear(), from.getFullYear() + 1]) {
    const d = new Date(y, s.month - 1, s.day, 23, 0);
    if (inRange(d) || (d < from && from.getTime() - d.getTime() < DAY)) out.push({ id: `meteor-${s.id}-${y}`, date: d, kind: "meteor", title: `${s.name} meteor shower peaks`,
      detail: `Up to ${s.zhr} shooting stars an hour under dark skies, best after midnight. They come from ${s.parent}.`, look: { ra: s.ra, dec: s.dec } });
  }

  return out.sort((x, y) => x.date.getTime() - y.date.getTime());
}

/** An .ics file with one event, for "Add to my calendar". */
export function icsFor(e: SkyEvent): string {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (t: string) => t.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
  const end = new Date(e.date.getTime() + 3600e3);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Starloom//Space calendar//EN", "BEGIN:VEVENT",
    `UID:${e.id}@starloom`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(e.date)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(`${e.detail}\nSee it on Starloom: https://savir18.github.io/STARMAP/`)}`,
    "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
