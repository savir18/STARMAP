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

/** How much of a new sensor reading to take, by how far the head has turned since the last one (degrees): steady when
 *  someone holds still on a star, with no lag when they look round quickly. */
export const smoothing = (deg: number): number => Math.min(1, 0.12 + 0.3 * deg);

/** The menu on the floor: look down and it is there, wherever you face. */
export const MENU_BELOW = -28;
export interface MenuItem { id: string; label: string }
export function gazeMenu(items: MenuItem[], lon: number, perRow = 3): (MenuItem & { lon: number; lat: number })[] {
  return items.map((it, i) => {
    const row = Math.floor(i / perRow), n = Math.min(perRow, items.length - row * perRow), lat = -37 - row * 15, col = (i % perRow) - (n - 1) / 2;
    return { ...it, lat, lon: lon - (col * 21) / Math.cos(lat * D) };
  });
}

/** Common viewers: distance between the lenses, field of view and lens correction. */
export const VIEWERS: { id: string; name: string; set: VrSettings }[] = [
  { id: "cardboard", name: "Cardboard", set: { eyeMm: 60, fov: 80, lens: 2 } },
  { id: "box", name: "Plastic VR box", set: { eyeMm: 63, fov: 90, lens: 3 } },
  { id: "plain", name: "No lenses", set: { eyeMm: 63, fov: 85, lens: 0 } },
];

/** `lens`: how strongly to pre-bend the picture against the lenses, 0 (off) to 3. */
export interface VrSettings { eyeMm: number; fov: number; lens: number }
export const LENS_NAMES = ["Off", "Light", "Medium", "Strong"];
const KEY = "starmap.phonevr";
export function loadVrSettings(): VrSettings {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { eyeMm: clamp(Number(j.eyeMm) || 63, 54, 74), fov: clamp(Number(j.fov) || 85, 60, 110), lens: clamp(Math.round(Number(j.lens ?? 2)) || 0, 0, 3) };
  } catch { return { eyeMm: 63, fov: 85, lens: 2 }; }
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
  /** North is known: an absolute compass, or an iPhone's compass has been read. */
  north = false;
  private wantYaw: number | null = null;
  private onEvent: Listener;
  private type = "deviceorientation";
  changed = false;

  constructor() {
    this.onEvent = (e) => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      const angle = (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) as number;
      const v = phoneView(e.alpha, e.beta, e.gamma, angle);
      // an iPhone counts its turning from anywhere, but also has a compass: while the phone lies flattish the two can be
      // matched, and from then on north is north
      const c = e as DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
      if (typeof c.webkitCompassHeading === "number" && c.webkitCompassHeading >= 0 && (c.webkitCompassAccuracy ?? 0) >= 0 && Math.abs(e.beta) < 60 && Math.abs(e.gamma) < 45) {
        const off = ((((360 - c.webkitCompassHeading - e.alpha - this.yaw) % 360) + 540) % 360) - 180;
        this.yaw += this.north ? off * 0.1 : off;
        this.north = true; this.wantYaw = null;
      }
      if (this.wantYaw !== null) { // line the first reading up with where the camera was looking
        const now = Math.atan2(v.look[1], v.look[0]) / D;
        this.yaw = this.wantYaw - now;
        this.wantYaw = null;
      }
      const look = yawed(v.look, this.yaw), up = yawed(v.up, this.yaw);
      if (!this.live) { this.look = look; this.up = up; this.live = true; }
      else {
        const turned = Math.acos(Math.max(-1, Math.min(1, this.look[0] * look[0] + this.look[1] * look[1] + this.look[2] * look[2]))) / D;
        const k = smoothing(turned);
        this.look = blend(this.look, look, k); this.up = blend(this.up, up, k);
      }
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
    this.north = this.absolute;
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
  ctx.font = "600 17px 'Geist Variable', system-ui, sans-serif";
  const wrapped: string[] = [];
  ctx.font = "400 13px 'Geist Variable', system-ui, sans-serif";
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
  ctx.font = "600 17px 'Geist Variable', system-ui, sans-serif";
  ctx.fillText(title, x, y + 24);
  ctx.fillStyle = "rgba(225, 235, 245, .92)";
  ctx.font = "400 13px 'Geist Variable', system-ui, sans-serif";
  shown.forEach((l, i) => ctx.fillText(l, x, y + 46 + i * 18));
  ctx.restore();
}

/** A menu item in one eye, filling up while it is looked at. */
export function drawButton(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, part: number, accent: string): void {
  ctx.save();
  ctx.font = "600 14px 'Geist Variable', system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const w = 116, lines = ctx.measureText(label).width > w - 16 ? split(label) : [label], h = 46;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 6);
  ctx.fillStyle = "rgba(4, 10, 16, .88)"; ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = accent; ctx.globalAlpha = 0.35; ctx.fillRect(x - w / 2, y - h / 2, w * part, h); ctx.restore();
  ctx.strokeStyle = accent; ctx.lineWidth = part ? 2 : 1; ctx.globalAlpha = part ? 1 : 0.6; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(235, 243, 250, .96)";
  lines.forEach((l, i) => ctx.fillText(l, x, y + (i - (lines.length - 1) / 2) * 17, w - 10));
  ctx.restore();
}
/** Breaks a label into two lines near its middle. */
function split(t: string): string[] {
  const w = t.split(" "); let best = 1, d = Infinity;
  for (let i = 1; i < w.length; i++) { const e = Math.abs(w.slice(0, i).join(" ").length - t.length / 2); if (e < d) { d = e; best = i; } }
  return w.length < 2 ? [t] : [w.slice(0, best).join(" "), w.slice(best).join(" ")];
}

// ---------------------------------------------------------------- lens correction
// The simple lenses in a VR box stretch the picture towards the edges (pincushion). Drawing it squeezed the
// opposite way (barrel) cancels that, so straight lines look straight. The amounts follow Google Cardboard's viewers.
const LENS_K: [number, number][] = [[0, 0], [0.16, 0.06], [0.34, 0.12], [0.44, 0.24]];
/** Screen distance from the lens centre (in units of the lens-to-screen distance) -> where in the flat picture to read. */
export function lensSource(r: number, lens: number): number {
  const [k1, k2] = LENS_K[lens] ?? LENS_K[0];
  return r * (1 + r * r * (k1 + r * r * k2));
}
const LENS_MM = 39; // typical distance from lens to screen

/** Redraws the finished two-eye picture bent for the lenses, on its own WebGL canvas. */
export class LensWarp {
  private gl: WebGL2RenderingContext;
  private u: Record<string, WebGLUniformLocation | null> = {};
  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("no WebGL2");
    this.gl = gl;
    const prog = gl.createProgram()!;
    for (const [t, src] of [[gl.VERTEX_SHADER, "#version 300 es\nout vec2 p; void main(){ vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2); p=vec2(q.x,1.0-q.y); gl_Position=vec4(q*2.0-1.0,0.0,1.0); }"],
      [gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec2 p; uniform vec2 u_size, u_c; uniform float u_unit; uniform vec2 u_k; uniform sampler2D u_tex; out vec4 o;
vec2 src(vec2 d, float s){ float r2=dot(d,d); return d*(1.0+s*r2*(u_k.x+r2*u_k.y)); }
void main(){ vec2 px=p*u_size; float half_=u_size.x*0.5; bool left=px.x<half_; vec2 c=vec2(left?u_c.x:u_c.y,u_size.y*0.5);
  vec2 d=(px-c)/u_unit; vec3 col=vec3(0.0);
  for(int i=0;i<3;i++){ vec2 q=c+src(d,1.0+0.012*float(i-1))*u_unit; // red, green and blue bend by slightly different amounts
    float in_=step(left?0.0:half_,q.x)*step(q.x,left?half_:u_size.x)*step(0.0,q.y)*step(q.y,u_size.y); vec3 t=texture(u_tex,q/u_size).rgb*in_;
    if(i==0)col.r=t.r; else if(i==1)col.g=t.g; else col.b=t.b; }
  o=vec4(col,1.0); }`]] as [number, string][]) {
      const s = gl.createShader(t)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    for (const n of ["u_size", "u_c", "u_unit", "u_k", "u_tex"]) this.u[n] = gl.getUniformLocation(prog, n);
    gl.bindVertexArray(gl.createVertexArray());
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  }
  draw(from: HTMLCanvasElement, cssW: number, cssH: number, eyes: { left: number; right: number }, lens: number): void {
    const gl = this.gl, cv = this.canvas;
    if (cv.width !== from.width || cv.height !== from.height) { cv.width = from.width; cv.height = from.height; }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    gl.uniform2f(this.u.u_size, cssW, cssH); gl.uniform2f(this.u.u_c, eyes.left, eyes.right);
    gl.uniform1f(this.u.u_unit, (Math.min(cssW, cssH) / 68) * LENS_MM); gl.uniform2f(this.u.u_k, ...LENS_K[lens]);
    gl.uniform1i(this.u.u_tex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
