// "Constellations in depth": a figure's stars at their real distances, seen first from Earth and then from the side.
import { EQ_TO_GAL, mat3MulVec } from "../astro/galactic";
import { radecToVec, type Vec3 } from "../astro/vec";

export interface DepthStar { name: string; ra: number; dec: number; pc: number; sure: boolean; mag: number; rgb: number }
export interface Placed { name: string; xyz: Vec3; ly: number; sure: boolean; mag: number; rgb: number }
export interface Depth { name: string; stars: Placed[]; edges: [number, number][]; missing: number }
export interface View { yaw: number; pitch: number; dist: number; target: Vec3; fovy: number; roll: number }

export function buildDepth(name: string, stars: DepthStar[], edges: [number, number][]): Depth | null {
  const map = new Map<number, number>(), out: Placed[] = [];
  stars.forEach((s, i) => {
    if (!(s.pc > 0) || !Number.isFinite(s.pc)) return;
    const v = mat3MulVec(EQ_TO_GAL, radecToVec(s.ra, s.dec));
    map.set(i, out.length);
    out.push({ name: s.name, xyz: [v[0] * s.pc, v[1] * s.pc, v[2] * s.pc], ly: s.pc * 3.26156, sure: s.sure, mag: s.mag, rgb: s.rgb });
  });
  if (out.length < 2) return null;
  return { name, stars: out, edges: edges.filter(([a, b]) => map.has(a) && map.has(b)).map(([a, b]) => [map.get(a)!, map.get(b)!]), missing: stars.length - out.length };
}

const DEG = Math.PI / 180;
const unit = (v: Vec3): Vec3 => { const d = Math.hypot(...v) || 1; return [v[0] / d, v[1] / d, v[2] / d]; };
const middle = (d: Depth): Vec3 => unit(d.stars.reduce<Vec3>((a, s) => { const u = unit(s.xyz); return [a[0] + u[0], a[1] + u[1], a[2] + u[2]]; }, [0, 0, 0]));
/** Middling distance of the stars (on a log scale, so one far star doesn't dominate). */
const reach = (d: Depth) => Math.exp(d.stars.reduce((a, s) => a + Math.log(Math.hypot(...s.xyz)), 0) / d.stars.length);

/** The camera at the Sun, looking at the figure: the constellation as we know it. */
export function earthView(d: Depth, w: number, h: number): View {
  const m = middle(d), R = reach(d);
  const spread = Math.max(...d.stars.map((s) => { const u = unit(s.xyz); return Math.acos(Math.min(1, u[0] * m[0] + u[1] * m[1] + u[2] * m[2])); })) / DEG;
  const pitch = -Math.asin(m[2]) / DEG, yaw = ((Math.atan2(-m[1], -m[0]) / DEG) + 360) % 360;
  // enough height for the figure, or for its width on a narrow screen
  const half = Math.min(62, spread * 1.3 + 2) * DEG;
  const fovy = 2 * Math.atan(Math.tan(half) * Math.max(1, h / w)) / DEG;
  // tip the head so that celestial north is up, as on a sky chart (the 3D view normally keeps galactic north up)
  const r = unit([m[1], -m[0], 0]), u: Vec3 = [r[1] * m[2], -r[0] * m[2], r[0] * m[1] - r[1] * m[0]];
  const n = mat3MulVec(EQ_TO_GAL, [0, 0, 1]);
  const roll = Math.atan2(n[0] * r[0] + n[1] * r[1] + n[2] * r[2], n[0] * u[0] + n[1] * u[1] + n[2] * u[2]) / DEG;
  return { yaw, pitch: Math.max(-89, Math.min(89, pitch)), dist: R, target: [m[0] * R, m[1] * R, m[2] * R], fovy: Math.min(120, fovy), roll };
}

/** From the side, far enough out to see the Sun and every star. */
export function sideView(d: Depth, w: number, h: number): View {
  // frame every named star; a nameless one far beyond the rest may run off the edge (zoom out to reach it)
  const dist = (l: Placed[]) => l.map((s) => Math.hypot(...s.xyz)).sort((a, b) => a - b), all = dist(d.stars), named = dist(d.stars.filter((s) => s.name));
  const e = earthView(d, w, h), far = Math.max(all[Math.floor((all.length - 1) * 0.8)], named[named.length - 1] ?? all[all.length - 1]);
  const m = middle(d), t: Vec3 = [m[0] * far * 0.5, m[1] * far * 0.5, m[2] * far * 0.5];
  return { yaw: (e.yaw + 90) % 360, pitch: Math.max(-60, Math.min(60, e.pitch * 0.4 + 16)), dist: far * 1.15 * Math.max(1, (1.25 * h) / w), target: t, fovy: 55, roll: 0 };
}

/** "883", or "about 2,000" when the distance is less certain. */
export function lyWords(s: { ly: number; sure: boolean }): string {
  if (s.sure) return Math.round(s.ly).toLocaleString("en-GB");
  const step = 10 ** Math.max(0, Math.floor(Math.log10(s.ly)) - 1);
  return `about ${(Math.round(s.ly / step) * step).toLocaleString("en-GB")}`;
}

export function depthCaption(d: Depth): string {
  const named = d.stars.filter((s) => s.name), pool = named.length >= 2 ? named : d.stars;
  const near = pool.reduce((a, s) => (s.ly < a.ly ? s : a)), far = pool.reduce((a, s) => (s.ly > a.ly ? s : a));
  return `${near.name || "The nearest star"} is ${lyWords(near)} light-years away and ${far.name || "the farthest"} ${lyWords(far)}. They only look like neighbours from Earth.`;
}

/** How many stars had to be left out, in words. */
export const missingNote = (d: Depth): string => (d.missing ? ` ${d.missing} ${d.missing === 1 ? "star is" : "stars are"} left out because the distance isn't known well enough.` : "");

type Cam = { project(p: Vec3): { x: number; y: number; z: number } | null; width: number; height: number };
/** Lines of sight from the Sun, the figure, and each star with its distance. */
export function drawDepth(ctx: CanvasRenderingContext2D, cam: Cam, d: Depth, red: boolean, side: number, big = 1): void {
  const c = (a: number) => (red ? `rgba(255,80,80,${a})` : `rgba(63,208,224,${a})`);
  const sun = cam.project([0, 0, 0]), P = d.stars.map((s) => cam.project(s.xyz));
  if (side > 0.02 && sun) {
    ctx.setLineDash([3, 5]); ctx.strokeStyle = red ? `rgba(255,90,90,${0.35 * side})` : `rgba(242,179,61,${0.4 * side})`; ctx.lineWidth = 1;
    for (const p of P) if (p) { ctx.beginPath(); ctx.moveTo(sun.x, sun.y); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = c(0.75); ctx.lineWidth = 1.6; ctx.lineCap = "round";
  for (const [a, b] of d.edges) { const p = P[a], q = P[b]; if (!p || !q) continue; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
  const taken: { x: number; y: number; w: number }[] = [];
  const order = d.stars.map((_, i) => i).sort((a, b) => Number(!!d.stars[b].name) - Number(!!d.stars[a].name) || d.stars[a].mag - d.stars[b].mag);
  for (const i of order) {
    const s = d.stars[i], p = P[i];
    if (!p) continue;
    const r = Math.max(2.2, 6.5 - s.mag * 0.9) * big, col = red ? "255,90,90" : `${(s.rgb >> 16) & 255},${(s.rgb >> 8) & 255},${s.rgb & 255}`;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
    g.addColorStop(0, red ? "rgba(255,170,170,1)" : "rgba(255,255,255,1)"); g.addColorStop(0.22, `rgba(${col},.95)`); g.addColorStop(0.5, `rgba(${col},.25)`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, 2 * Math.PI); ctx.fill();
    const ly = `${lyWords(s)} ly`;
    ctx.font = `500 ${12.5 * big}px 'Geist Variable', system-ui, sans-serif`;
    const w = Math.max(ctx.measureText(s.name).width, 60), x = p.x + r + 8, y = p.y - 4;
    if (taken.some((t) => Math.abs(t.y - y) < 30 * big && x < t.x + t.w && t.x < x + w)) continue;
    taken.push({ x, y, w });
    if (s.name) { ctx.fillStyle = red ? "rgba(255,110,110,.95)" : "rgba(230,238,245,.95)"; ctx.fillText(s.name, x, y); }
    ctx.font = `400 ${11 * big}px 'DM Mono', monospace`;
    ctx.fillStyle = red ? "rgba(230,80,80,.8)" : "rgba(242,179,61,.92)"; ctx.fillText(ly, x, y + (s.name ? 14 * big : 4));
  }
}
