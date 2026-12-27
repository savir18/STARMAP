// "Where am I?": a mini map of the whole sky showing the part on screen, a plain-words readout of
// where the view points, and, in 3D, a top-down map of the neighbourhood around the Sun.
import { pixelRatio } from "../render/quality";
import { EQ_TO_GAL, mat3MulVec, mat3Transpose } from "../astro/galactic";
import { mollweide } from "../astro/projections";
import { DEG, radecToVec, vecToRadec, type Vec3 } from "../astro/vec";

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

export function nearestConstellation(ra: number, dec: number, figs: { name: string; label: [number, number] | null }[], maxDeg = 28): string | null {
  const v = radecToVec(ra, dec);
  let best: string | null = null, bestDot = Math.cos(maxDeg * DEG);
  for (const f of figs) {
    if (!f.label) continue;
    const u = radecToVec(f.label[0], f.label[1]);
    const d = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
    if (d > bestDot) { bestDot = d; best = f.name; }
  }
  return best;
}

export function facing(az: number, alt: number): string {
  if (alt > 80) return "Looking straight up";
  const dir = COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
  if (alt < -2) return `Facing ${dir}, ${alt > -10 ? "just below the horizon" : "below the horizon"}`;
  return `Facing ${dir}, ${Math.round(alt)}° up`;
}

/** Whole-sky Mollweide in a w×h box: RA 0h in the middle, east (larger RA) to the left. */
export function miniXY(ra: number, dec: number, w: number, h: number): { x: number; y: number } {
  let lon = ((ra + 180) % 360 + 360) % 360 - 180;
  if (lon === -180) lon = 180;
  const m = mollweide(lon, dec);
  const k = Math.min(w / (4 * Math.SQRT2), h / (2 * Math.SQRT2)) * 0.96;
  return { x: w / 2 - m.x * k, y: h / 2 - m.y * k };
}

export function wrapSegments(pts: { x: number; y: number }[], w: number): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [];
  let cur: { x: number; y: number }[] = [];
  for (const p of pts) {
    if (cur.length && Math.abs(p.x - cur[cur.length - 1].x) > w * 0.4) { out.push(cur); cur = []; }
    cur.push(p);
  }
  if (cur.length) out.push(cur);
  return out.filter((s) => s.length > 1);
}

/** Direction on the sky (RA, Dec) of a point given in galactic x,y,z around the Sun. */
export function galacticDirection(xyz: Vec3): { ra: number; dec: number } {
  const l = Math.hypot(...xyz) || 1;
  const eq = mat3MulVec(mat3Transpose(EQ_TO_GAL), [xyz[0] / l, xyz[1] / l, xyz[2] / l]);
  return vecToRadec(eq);
}

export interface SkyFrame { centre: { ra: number; dec: number }; border: { ra: number; dec: number }[] | null; northUp: number | null }

export class Locator {
  readonly el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private text: HTMLElement;
  private sub: HTMLElement;
  private bright: { ra: number; dec: number; g: number }[] = [];
  private lastClickMap: ((x: number, y: number) => void) | null = null;

  constructor(onReset: () => void, onPick: (ra: number, dec: number) => void, onFold: () => void = () => {}) {
    this.el = document.createElement("section");
    this.el.id = "locator";
    this.el.className = "locator";
    this.el.innerHTML = `<canvas aria-label="Where you are looking on the whole sky. Click to go there."></canvas>
<div class="loc-text"><b></b><span></span></div>
<button class="loc-reset" title="Reset the view" aria-label="Reset the view"><svg viewBox="0 0 24 24"><path d="M4 11.5 12 4l8 7.5M6.5 9.5V20h11V9.5"/></svg></button>
<button class="loc-fold" aria-label="Small map" aria-expanded="false"></button>`;
    this.canvas = this.el.querySelector("canvas")!;
    this.text = this.el.querySelector(".loc-text b")!;
    this.sub = this.el.querySelector(".loc-text span")!;
    // on a phone it is a name you tap to see the map
    const fold = this.el.querySelector<HTMLElement>(".loc-fold")!;
    fold.addEventListener("click", () => { fold.setAttribute("aria-expanded", String(this.el.classList.toggle("open"))); onFold(); });
    this.el.querySelector(".loc-reset")!.addEventListener("click", onReset);
    this.canvas.addEventListener("click", (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.lastClickMap?.(e.clientX - r.left, e.clientY - r.top);
    });
    this.pickSky = onPick;
  }
  private pickSky: (ra: number, dec: number) => void;

  setBrightStars(s: { ra: number; dec: number; g: number }[]): void { this.bright = s; }

  private prep(): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return null;
    const dpr = pixelRatio();
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) { this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); }
    const ctx = this.canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  /** Sky views: the whole sky with the part on screen outlined. */
  drawSky(f: SkyFrame, title: string, sub: string, red: boolean, inverse: (x: number, y: number, w: number, h: number) => { ra: number; dec: number } | null): void {
    this.el.classList.remove("space");
    this.text.textContent = title; this.sub.textContent = sub;
    const p = this.prep();
    if (!p) return;
    const { ctx, w, h } = p;
    const ink = red ? "255,90,90" : "200,212,245";
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * 2 * Math.PI;
      const k = Math.min(w / (4 * Math.SQRT2), h / (2 * Math.SQRT2)) * 0.96;
      ctx.lineTo(w / 2 + Math.cos(a) * 2 * Math.SQRT2 * k, h / 2 + Math.sin(a) * Math.SQRT2 * k);
    }
    ctx.fillStyle = red ? "rgba(40,0,0,.6)" : "rgba(10,16,34,.75)"; ctx.fill();
    ctx.strokeStyle = `rgba(${ink},.25)`; ctx.lineWidth = 1; ctx.stroke();
    // galactic plane, so the Milky Way's line is recognisable
    const gal: { x: number; y: number }[] = [];
    for (let l = 0; l <= 360; l += 6) {
      const eq = vecToRadec(mat3MulVec(mat3Transpose(EQ_TO_GAL), [Math.cos(l * DEG), Math.sin(l * DEG), 0]));
      gal.push(miniXY(eq.ra, eq.dec, w, h));
    }
    ctx.strokeStyle = red ? "rgba(255,90,90,.18)" : "rgba(170,180,255,.22)"; ctx.lineWidth = 3;
    for (const s of wrapSegments(gal, w)) { ctx.beginPath(); s.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke(); }
    for (const s of this.bright) {
      const q = miniXY(s.ra, s.dec, w, h);
      const r = Math.max(0.7, 1.5 - s.g * 0.25);
      ctx.fillStyle = `rgba(${ink},${Math.min(1, 1.1 - s.g * 0.15)})`;
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
    }
    const accent = red ? "#ff5a5a" : "#9fbaff";
    if (f.border) {
      ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.fillStyle = red ? "rgba(255,90,90,.12)" : "rgba(159,186,255,.14)";
      const pts = f.border.map((b) => miniXY(b.ra, b.dec, w, h));
      for (const s of wrapSegments(pts, w)) {
        ctx.beginPath(); s.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        if (s.length === pts.length) { ctx.closePath(); ctx.fill(); }
        ctx.stroke();
      }
    }
    const c = miniXY(f.centre.ra, f.centre.dec, w, h);
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(c.x, c.y, 2.5, 0, Math.PI * 2); ctx.fill();
    this.lastClickMap = (x, y) => { const s = inverse(x, y, w, h); if (s) this.pickSky(s.ra, s.dec); };
  }

  /** 3D view: the neighbourhood from above, Sun in the middle. */
  drawSpace(at: Vec3, look: number, radiusPc: number, title: string, sub: string, red: boolean, onSun: () => void): void {
    this.el.classList.add("space");
    this.text.textContent = title; this.sub.textContent = sub;
    const p = this.prep();
    if (!p) return;
    const { ctx, w, h } = p;
    const ink = red ? "255,90,90" : "200,212,245";
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 6, k = R / radiusPc;
    ctx.fillStyle = red ? "rgba(40,0,0,.6)" : "rgba(10,16,34,.75)";
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${ink},.2)`; ctx.lineWidth = 1;
    for (const f of [1 / 3, 2 / 3, 1]) { ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = `rgba(${ink},.6)`; ctx.font = "9px Inter, system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(`${Math.round(radiusPc * 3.26)} ly`, cx, cy - R + 10);
    ctx.fillText("→ galactic centre", cx + R * 0.5, cy + R - 4);
    ctx.fillStyle = red ? "#ff6b6b" : "#ffd98a";
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    // galactic x points to the centre (right), y in the direction of rotation (up)
    const px = cx + at[0] * k, py = cy - at[1] * k;
    const clamp = Math.hypot(px - cx, py - cy) > R ? R / Math.hypot(px - cx, py - cy) : 1;
    const qx = cx + (px - cx) * clamp, qy = cy + (py - cy) * clamp;
    const accent = red ? "#ff5a5a" : "#9fbaff";
    ctx.strokeStyle = accent; ctx.fillStyle = red ? "rgba(255,90,90,.18)" : "rgba(159,186,255,.2)";
    ctx.beginPath(); ctx.moveTo(qx, qy);
    ctx.arc(qx, qy, 16, look - 0.45, look + 0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(qx, qy, 3, 0, Math.PI * 2); ctx.fill();
    this.lastClickMap = (x, y) => { if (Math.hypot(x - cx, y - cy) < 12) onSun(); };
  }

  hide(v: boolean): void { this.el.hidden = v; }
}
