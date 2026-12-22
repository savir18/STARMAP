// The Moon's phases: today's, a month of them, when it rises and sets, and the next full and new Moon.
import { Body, Illumination, MoonPhase, Observer, SearchMoonPhase, SearchRiseSet } from "astronomy-engine";

/** `phase`: 0 new, 90 first quarter, 180 full, 270 last quarter (degrees). */
export interface MoonDay { date: Date; phase: number; lit: number }
const MONTH = 29.530588;
export function moonAt(date: Date): MoonDay { return { date, phase: MoonPhase(date), lit: Illumination(Body.Moon, date).phase_fraction }; }
/** The phases on each day of a month, as seen in the evening (9 pm local time). */
export function moonMonth(year: number, month: number): MoonDay[] {
  const n = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => moonAt(new Date(year, month, i + 1, 21)));
}
export const nextPhase = (from: Date, phase: number): Date | null => SearchMoonPhase(phase, from, MONTH + 1)?.date ?? null;
export const moonAge = (phase: number): number => (phase / 360) * MONTH;
export function moonTimes(from: Date, lat: number, lon: number): { rise: Date | null; set: Date | null } {
  const o = new Observer(lat, lon, 0);
  return { rise: SearchRiseSet(Body.Moon, o, +1, from, 1)?.date ?? null, set: SearchRiseSet(Body.Moon, o, -1, from, 1)?.date ?? null };
}
/** The lit part of a disc of radius `r` as an SVG path; from the south the Moon is seen the other way up. */
export function litPath(phase: number, r: number, south = false): string {
  const a = ((phase % 360) + 360) % 360, k = Math.cos((a * Math.PI) / 180), wax = a < 180, right = wax !== south;
  const rx = Math.abs(k) * r, outer = right ? 1 : 0, bulge = k < 0; // past the quarter the lit part bulges over the middle
  return `M0 ${-r}A${r} ${r} 0 0 ${outer} 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${bulge ? outer : 1 - outer} 0 ${-r}Z`;
}
/** The dark "seas" anyone can pick out by eye: x, y, width, height on a disc of radius 1 (north up). */
const SEAS: [number, number, number, number][] = [[-0.28, -0.52, 0.3, 0.24], [0.2, -0.42, 0.2, 0.18], [0.36, -0.14, 0.24, 0.18], [0.57, 0.08, 0.16, 0.22], [0.42, 0.24, 0.12, 0.13], [0.72, -0.28, 0.1, 0.13], [-0.62, -0.1, 0.24, 0.42], [-0.22, 0.32, 0.2, 0.17], [-0.48, 0.42, 0.13, 0.13], [-0.04, -0.78, 0.4, 0.06]];
export function moonSvg(phase: number, size: number, south = false, detail = true): string {
  const id = `mn${Math.round(phase * 10)}-${size}-${south ? 1 : 0}`, seas = detail ? `<g fill="#8b8f96" opacity=".55"${south ? ' transform="rotate(180)"' : ""}>${SEAS.map(([x, y, w, h]) => `<ellipse cx="${x * 50}" cy="${y * 50}" rx="${w * 50}" ry="${h * 50}"/>`).join("")}<circle cx="-5" cy="34" r="2.6" fill="#f4f4ee"/></g>` : "";
  return `<svg class="moon" viewBox="-54 -54 108 108" width="${size}" height="${size}" aria-hidden="true"><defs><clipPath id="${id}"><path d="${litPath(phase, 50, south)}"/></clipPath></defs><circle r="50" fill="#141a22"/>${detail ? `<g opacity=".16"><circle r="50" fill="#dfe3e6"/>${seas}</g>` : ""}<g clip-path="url(#${id})"><circle r="50" fill="#e4e4dd"/>${seas}</g></svg>`;
}
