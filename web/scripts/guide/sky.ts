// Dates for the calendar pages, worked out with astronomy-engine each time the site is built (once a day).
import { Body, Constellation, Elongation, EquatorFromVector, GeoVector, Illumination, MoonPhase, NextGlobalSolarEclipse, NextLunarEclipse, NextMoonQuarter, SearchGlobalSolarEclipse, SearchLunarEclipse, SearchMoonQuarter } from "astronomy-engine";
import { upcomingShowers, type Shower } from "../../src/ui/fun";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthName = (m: number): string => MONTHS[m];
export const day = (d: Date): string => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const time = (d: Date): string => { const r = new Date(Math.round(d.getTime() / 60000) * 60000); return `${String(r.getUTCHours()).padStart(2, "0")}:${String(r.getUTCMinutes()).padStart(2, "0")}`; };
export const conName = (ra: number, dec: number): string => Constellation(ra, dec).name;

export interface Phase { name: string; at: Date }
export function phases(from: Date, count: number): Phase[] {
  const out: Phase[] = []; let q = SearchMoonQuarter(from);
  for (let i = 0; i < count; i++) { out.push({ name: ["New Moon", "First quarter", "Full Moon", "Last quarter"][q.quarter], at: q.time.date }); q = NextMoonQuarter(q); }
  return out;
}
export const moonLit = (d: Date): number => Illumination(Body.Moon, d).phase_fraction;
export function moonWord(d: Date): string {
  const a = MoonPhase(d);
  return a < 6 || a > 354 ? "New Moon" : a < 84 ? "Waxing crescent" : a < 96 ? "First quarter" : a < 174 ? "Waxing gibbous" : a < 186 ? "Full Moon" : a < 264 ? "Waning gibbous" : a < 276 ? "Last quarter" : "Waning crescent";
}
export interface PlanetNow { name: string; mag: number; con: string; when: string }
/** The planets you can see with your eyes, and at which end of the night. True wherever you live, give or take the horizon. */
export function planetsNow(d: Date): PlanetNow[] {
  return ([Body.Mercury, Body.Venus, Body.Mars, Body.Jupiter, Body.Saturn] as Body[]).map((b) => {
    const e = Elongation(b, d), q = EquatorFromVector(GeoVector(b, d, true)), low = e.elongation < (b === Body.Venus ? 8 : 14);
    return { name: String(b), mag: Illumination(b, d).mag, con: conName(q.ra, q.dec), when: low ? "Too close to the Sun to see" : e.elongation > 150 ? "All night" : e.visibility === "evening" ? "In the evening, after sunset" : "In the morning, before sunrise" };
  });
}

export interface Eclipse { body: "Sun" | "Moon"; kind: string; at: Date; where: string }
/** Where the path of each central eclipse of the Sun runs, and who sees the partial ones. */
const PATHS: Record<string, string> = {
  "2027-02-06": "Ring visible from southern Chile and Argentina, then across the Atlantic to the coast of West Africa from Côte d'Ivoire to Nigeria",
  "2027-08-02": "Total from southern Spain, Morocco, Algeria, Tunisia, Libya, Egypt, Saudi Arabia, Yemen and Somalia; over six minutes long near Luxor. Partial from India",
  "2028-01-26": "Ring visible from Ecuador, Peru, Brazil and French Guiana, then at sunset from Portugal and Spain",
  "2028-07-22": "Total across Australia, including Sydney, and the south of New Zealand",
  "2029-01-14": "Partial from North America", "2029-06-12": "Partial from the Arctic, Scandinavia and northern North America", "2029-07-11": "Partial from southern Chile and Argentina", "2029-12-05": "Partial from Antarctica and the far south of South America",
  "2030-06-01": "Ring visible from Algeria, Tunisia, Greece, Turkey, Russia, northern China and Hokkaido in Japan. Partial from India",
  "2030-11-25": "Total from Namibia, Botswana, South Africa and Lesotho, then south-eastern Australia",
  "2031-05-21": "Ring visible from Angola, Zambia, Tanzania, southern India, Sri Lanka, Malaysia and Indonesia",
  "2031-11-14": "Over the Pacific, ending in Panama; total in the middle of its path and a ring at the ends",
};
const half = (lon: number): string => {
  const places: [number, string][] = [[-150, "the Pacific"], [-100, "North America"], [-60, "South America"], [-20, "the Atlantic"], [15, "Africa and Europe"], [60, "the Middle East"], [85, "South Asia"], [120, "East Asia and Australia"], [165, "the western Pacific"]];
  const near = [...places].sort((a, b) => Math.abs(((a[0] - lon + 540) % 360) - 180) - Math.abs(((b[0] - lon + 540) % 360) - 180));
  return `${near[0][1]}; also good from ${near[1][1]}`;
};
export function eclipses(from: Date, years: number): Eclipse[] {
  const end = from.getTime() + years * 365.25 * 86400e3, out: Eclipse[] = [];
  for (let e = SearchGlobalSolarEclipse(from); e.peak.date.getTime() < end; e = NextGlobalSolarEclipse(e.peak)) {
    const at = e.peak.date, key = at.toISOString().slice(0, 10);
    out.push({ body: "Sun", kind: key === "2031-11-14" ? "hybrid" : e.kind, at, where: PATHS[key] ?? "See the space calendar for your own place" });
  }
  for (let e = SearchLunarEclipse(from); e.peak.date.getTime() < end; e = NextLunarEclipse(e.peak)) {
    // the Moon is overhead where it is local midnight, and the whole night side of the Earth can see the eclipse
    const at = e.peak.date, lon = ((-(at.getUTCHours() + at.getUTCMinutes() / 60) * 15 + 540) % 360) - 180;
    out.push({ body: "Moon", kind: e.kind, at, where: `Best placed for ${half(lon)}` });
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}
export interface ShowerRow { shower: Shower; peak: Date; con: string; lit: number }
const RADIANT: Record<string, string> = { qua: "Boötes", lyr: "Lyra", eta: "Aquarius", sda: "Aquarius", per: "Perseus", dra: "Draco", ori: "Orion", leo: "Leo", gem: "Gemini", urs: "Ursa Minor" };
export const showers = (now: Date): ShowerRow[] => upcomingShowers(now).map(({ shower, peak }) => {
  const at = new Date(Date.UTC(peak.getFullYear(), peak.getMonth(), peak.getDate(), 21));
  return { shower, peak: at, con: RADIANT[shower.id], lit: moonLit(at) };
});
