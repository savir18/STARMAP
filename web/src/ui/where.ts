// Where you are and which way you face: the GPS position (kept on this device only) and a single compass reading.
import { angSepDeg, radecToVec } from "../astro/vec";
import { HeadTracker, phoneView } from "./phonevr";

export interface Spot { lat: number; lon: number }
const KEY = "starmap.gps";
/** The last GPS position, to a hundredth of a degree (about a kilometre: plenty for the sky). */
export function savedSpot(): Spot | null {
  try { const j = JSON.parse(localStorage.getItem(KEY) ?? "null"); return j && Math.abs(j.lat) <= 90 && Math.abs(j.lon) <= 180 ? { lat: Number(j.lat), lon: Number(j.lon) } : null; } catch { return null; }
}
export function keepSpot(s: Spot): Spot {
  const r = { lat: Math.round(s.lat * 100) / 100, lon: Math.round(s.lon * 100) / 100 };
  try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* private mode */ }
  return r;
}
/** "Vellore", "near Vellore" or "23.4°N 88.1°E", from a list of cities. */
export function spotName(s: Spot, cities: { name: string; lat: number; lon: number }[]): string {
  let best = "", km = Infinity;
  for (const c of cities) { const d = angSepDeg(radecToVec(s.lon, s.lat), radecToVec(c.lon, c.lat)) * 111.2; if (d < km) { km = d; best = c.name; } }
  if (km < 25) return best;
  if (km < 160) return `near ${best}`;
  return `${Math.abs(s.lat).toFixed(1)}°${s.lat >= 0 ? "N" : "S"} ${Math.abs(s.lon).toFixed(1)}°${s.lon >= 0 ? "E" : "W"}`;
}
/** Whether the browser may already tell us the position without a question. */
export async function gpsState(): Promise<"granted" | "prompt" | "denied"> {
  if (!navigator.geolocation) return "denied";
  try { return (await navigator.permissions.query({ name: "geolocation" })).state; } catch { return "prompt"; }
}
export function gps(): Promise<Spot> {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) { no(new Error("none")); return; }
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), no, { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60e3 });
  });
}

/** The compass direction (azimuth, degrees) someone holding a phone like this is facing. */
export function facingFrom(alpha: number, beta: number, gamma: number, screenAngle: number): number {
  const v = phoneView(alpha, beta, gamma, screenAngle);
  // held up, you look through the phone; lying in the hand, its top edge points ahead
  const d = Math.abs(v.look[2]) < 0.8 ? v.look : v.look[2] < 0 ? v.up : v.up.map((x) => -x);
  return ((-Math.atan2(d[1], d[0]) * 180) / Math.PI + 360) % 360;
}
/** One reading of the compass, or null when the device has none. `ask` may show the iPhone's question, so only from a tap. */
export async function heading(ask: boolean): Promise<number | null> {
  if (typeof matchMedia === "function" && !matchMedia("(pointer: coarse)").matches) return null;
  if (ask && !(await HeadTracker.permission())) return null;
  const type = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
  return new Promise((done) => {
    const over = (x: number | null) => { removeEventListener(type, on as EventListener); clearTimeout(t); done(x); };
    const t = setTimeout(() => over(null), 1200);
    let n = 0;
    const on = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      if (e.alpha == null || e.beta == null || e.gamma == null || ++n < 4) return; // the first readings are often stale
      const angle = screen.orientation?.angle ?? 0;
      if (typeof e.webkitCompassHeading === "number" && e.webkitCompassHeading >= 0) over(facingFrom(360 - e.webkitCompassHeading, e.beta, e.gamma, angle));
      else over(type === "deviceorientationabsolute" ? facingFrom(e.alpha, e.beta, e.gamma, angle) : null);
    };
    addEventListener(type, on as EventListener);
  });
}
