// Phone VR: the sky split into two eye views for a phone slid into a cheap VR box, turned by the
// phone's motion sensors. Stars are so far away that both eyes see the same picture, so each eye
// gets the same rendering, placed under its lens.
import type { Vec3 } from "../astro/vec";

const D = Math.PI / 180;

/**
 * Phone orientation (the W3C deviceorientation angles, in degrees) and the screen's rotation ->
 * where the viewer looks and which way is up for them, in the horizon frame (north, west, zenith).
 * The viewer looks through the screen, out of the back of the phone.
 */
export function phoneView(alpha: number, beta: number, gamma: number, screenAngle: number): { look: Vec3; up: Vec3 } {
  // device -> earth (east, north, up): R = Rz(alpha) Rx(beta) Ry(gamma)
  const ca = Math.cos(alpha * D), sa = Math.sin(alpha * D);
  const cb = Math.cos(beta * D), sb = Math.sin(beta * D);
  const cg = Math.cos(gamma * D), sg = Math.sin(gamma * D);
  const R = [
    ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg,
    sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg,
    -cb * sg, sb, cb * cg,
  ];
  const mul = (v: Vec3): Vec3 => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
  const toHorizon = (e: Vec3): Vec3 => [e[1], -e[0], e[2]]; // (east, north, up) -> (north, west, up)
  const s = Math.sin(screenAngle * D), c = Math.cos(screenAngle * D);
  return { look: toHorizon(mul([0, 0, -1])), up: toHorizon(mul([s, c, 0])) };
}

/** Turn a horizon-frame vector about the zenith (for a compass that isn't absolute). */
export function yawed(v: Vec3, deg: number): Vec3 {
  const c = Math.cos(deg * D), s = Math.sin(deg * D);
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
}

/**
 * Look and up directions -> the camera's centre (lon, lat of the look direction) and roll, for a
 * camera whose view is Rz(roll) * lookAt(centre). `lookAtM` is the camera's lookAt.
 */
export function viewFromLook(look: Vec3, up: Vec3, lookAtM: (c: Vec3) => number[]): { lon: number; lat: number; roll: number } {
  const n = Math.hypot(...look) || 1;
  const c: Vec3 = [look[0] / n, look[1] / n, look[2] / n];
  const lat = Math.asin(Math.max(-1, Math.min(1, c[2]))) / D;
  const lon = ((Math.atan2(c[1], c[0]) / D) % 360 + 360) % 360;
  const m = lookAtM(c);
  const ux = m[0] * up[0] + m[1] * up[1] + m[2] * up[2];
  const uy = m[3] * up[0] + m[4] * up[1] + m[5] * up[2];
  return { lon, lat, roll: 90 - Math.atan2(uy, ux) / D };
}

/** Blend toward a new direction (simple sensor smoothing), keeping unit length. */
export function blend(a: Vec3, b: Vec3, k: number): Vec3 {
  const v: Vec3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const n = Math.hypot(...v) || 1;
  return [v[0] / n, v[1] / n, v[2] / n];
}

export interface VrSettings { eyeMm: number; fov: number }
const KEY = "starmap.phonevr";
export function loadVrSettings(): VrSettings {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { eyeMm: clamp(Number(j.eyeMm) || 63, 54, 74), fov: clamp(Number(j.fov) || 85, 60, 110) };
  } catch { return { eyeMm: 63, fov: 85 }; }
}
export function saveVrSettings(s: VrSettings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/**
 * Where each eye's picture goes on the screen, in CSS pixels. The two centres sit one eye-distance
 * apart (most boxes put their lenses ~63 mm apart), estimated from the phone's short side (~68 mm).
 */
export function eyeLayout(width: number, height: number, eyeMm: number): { half: number; left: number; right: number } {
  const pxPerMm = Math.min(width, height) / 68;
  const sep = Math.min(width / 2, eyeMm * pxPerMm);
  return { half: width / 2, left: width / 2 - sep / 2, right: width / 2 + sep / 2 };
}

type Listener = (e: DeviceOrientationEvent) => void;

/** Reads the motion sensors and keeps a smoothed look/up direction. */
export class HeadTracker {
  look: Vec3 = [1, 0, 0.3];
  up: Vec3 = [0, 0, 1];
  live = false;            // a sensor reading has arrived
  absolute = false;        // the compass is real (Android); otherwise north is set on start
  yaw = 0;                 // degrees added about the zenith when the compass isn't absolute
  private wantYaw: number | null = null;
  private onEvent: Listener;
  private type = "deviceorientation";
  changed = false;

  constructor() {
    this.onEvent = (e) => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      const angle = (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) as number;
      const v = phoneView(e.alpha, e.beta, e.gamma, angle);
      if (this.wantYaw !== null) { // line the first reading up with where the camera was looking
        const now = Math.atan2(v.look[1], v.look[0]) / D;
        this.yaw = this.wantYaw - now;
        this.wantYaw = null;
      }
      const look = yawed(v.look, this.yaw), up = yawed(v.up, this.yaw);
      if (!this.live) { this.look = look; this.up = up; this.live = true; }
      else { this.look = blend(this.look, look, 0.55); this.up = blend(this.up, up, 0.55); }
      this.changed = true;
    };
  }

  /** Must be called from a tap: iPhones only let a page read the sensors after the person agrees. */
  static async permission(): Promise<boolean> {
    const D0 = (globalThis as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (D0?.requestPermission) {
      try { return (await D0.requestPermission()) === "granted"; } catch { return false; }
    }
    return typeof DeviceOrientationEvent !== "undefined";
  }

  start(startAzimuthLon: number): void {
    this.live = false;
    this.absolute = "ondeviceorientationabsolute" in window;
    this.type = this.absolute ? "deviceorientationabsolute" : "deviceorientation";
    this.yaw = 0;
    this.wantYaw = this.absolute ? null : startAzimuthLon;
    addEventListener(this.type, this.onEvent as EventListener);
  }

  stop(): void { removeEventListener(this.type, this.onEvent as EventListener); this.live = false; }

  /** Make the direction the person is facing now count as `lon` (for a compass that drifts). */
  recentre(lon: number): void {
    const now = Math.atan2(this.look[1], this.look[0]) / D;
    const turn = lon - now;
    this.yaw += turn;
    this.look = yawed(this.look, turn);
    this.up = yawed(this.up, turn);
    this.changed = true;
  }
}

/** Draw a short block of text centred on (x, y) in one eye: a title and a line or two under it. */
export function drawCard(ctx: CanvasRenderingContext2D, x: number, y: number, maxW: number, title: string, lines: string[], accent: string): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "600 17px 'Inter', system-ui, sans-serif";
  const wrapped: string[] = [];
  ctx.font = "400 13px 'Inter', system-ui, sans-serif";
  for (const l of lines) {
    let cur = "";
    for (const w of l.split(" ")) {
      const t = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(t).width > maxW - 24 && cur) { wrapped.push(cur); cur = w; } else cur = t;
    }
    if (cur) wrapped.push(cur);
  }
  const shown = wrapped.slice(0, 6);
  const h = 30 + shown.length * 18;
  ctx.fillStyle = "rgba(4, 8, 14, .78)";
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x - maxW / 2, y, maxW, h + 8, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = "600 17px 'Inter', system-ui, sans-serif";
  ctx.fillText(title, x, y + 24);
  ctx.fillStyle = "rgba(225, 235, 245, .92)";
  ctx.font = "400 13px 'Inter', system-ui, sans-serif";
  shown.forEach((l, i) => ctx.fillText(l, x, y + 46 + i * 18));
  ctx.restore();
}
