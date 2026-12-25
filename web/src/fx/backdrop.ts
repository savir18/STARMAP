/**
 * The title page's backdrop: folds of cloud (domain warping), light that streams out from behind the globe (god rays), and
 * dust carried round it (curl noise). The clouds are drawn small and stretched, which is cheap and suits them. It stops when it
 * is out of sight, and a device that cannot draw 24 pictures a second gets one still picture instead.
 */
import { pixelRatio } from "../render/quality";
import { curl } from "./noise";

const VERT = `#version 300 es
in vec2 a; out vec2 v; void main() { v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }`;
/** First pass: how thick the cloud is at each place. */
const CLOUD = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float t, wide;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int k = 0; k < 4; k++) { s += a * n(p); p = p * 2.03 + 11.7; a *= .5; } return s; }
void main() {
  vec2 p = vec2(v.x * wide, v.y) * 2.4;
  vec2 q = vec2(fbm(p + t * .02), fbm(p + vec2(5.2, 1.3) - t * .015));
  vec2 r = vec2(fbm(p + 3. * q + vec2(1.7, 9.2) + t * .03), fbm(p + 3. * q + vec2(8.3, 2.8)));
  o = vec4(fbm(p + 3. * r), length(q) * .7, r.x, 1.);
}`;
/** Second pass: colour, and light gathered along the line from each place to the globe. */
const LIGHT = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D cloud; uniform vec3 globe; uniform float wide, t;
float glow(vec2 p) { float d = length(p - globe.xy) / globe.z; return smoothstep(.93, 1.02, d) * exp(-(d - 1.) * 2.6); }
void main() {
  vec2 at = vec2(v.x * wide, v.y), hop = (globe.xy - at) / 28., p = at; vec3 c = texture(cloud, v).rgb;
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453), rays = 0., keep = 1.;
  p += hop * grain;
  for (int i = 0; i < 28; i++) {
    float thick = smoothstep(.36, .66, texture(cloud, vec2(p.x / wide, p.y)).r);
    rays += glow(p) * keep * (1. - .85 * thick); keep *= .955; p += hop;
  }
  rays /= 7.;
  float f = smoothstep(.3, .78, c.r), edge = smoothstep(0., .3, v.y) * smoothstep(1., .8, v.y);
  vec3 sky = mix(vec3(.018, .029, .037), vec3(.035, .105, .14), f) + vec3(.02, .085, .1) * pow(f, 3.) + vec3(.1, .062, .02) * pow(c.g, 3.) * f;
  vec3 lit = sky * edge + (vec3(.24, .46, .54) * rays + vec3(.5, .34, .13) * rays * rays * .7) * edge;
  o = vec4(lit + (grain - .5) / 255., 1.);
}`;

interface Mote { x: number; y: number; age: number; life: number; size: number }

export class Backdrop {
  private cv = document.createElement("canvas");
  private dust = document.createElement("canvas");
  private gl: WebGL2RenderingContext | null = null;
  private progs: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }[] = [];
  private fbo: WebGLFramebuffer | null = null; private tex: WebGLTexture | null = null;
  private motes: Mote[] = [];
  private raf = 0; private last = 0; private slow = 0; private clock = 40;
  still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private host: HTMLElement, private globe: HTMLElement) {
    this.cv.className = "lp-fx"; this.dust.className = "lp-dust";
    for (const c of [this.dust, this.cv]) { c.setAttribute("aria-hidden", "true"); host.prepend(c); }
    try { this.build(); } catch (e) { console.warn("backdrop", e); this.gl = null; }
    this.cv.addEventListener("webglcontextlost", () => { this.gl = null; this.cv.hidden = true; });
  }

  start(shown: () => boolean): void {
    if (this.raf) return;
    this.last = 0; this.cv.classList.add("on");
    const draw = (t: number) => {
      this.raf = 0;
      if (!shown()) return;
      const box = this.host.getBoundingClientRect(), seen = box.bottom > 0 && !document.hidden;
      if (!this.still || !this.last) this.raf = requestAnimationFrame(draw);
      if (!seen) { this.last = t; return; }
      const gap = t - (this.last || t);
      if (this.last && gap < 24) return;
      if (this.last) { this.slow = gap > 45 ? this.slow + 1 : Math.max(0, this.slow - 0.5); if (this.slow > 12) { this.still = true; this.dust.getContext("2d")!.clearRect(0, 0, this.dust.width, this.dust.height); return; } }
      this.last = t; this.clock += Math.min(gap, 60) / 1000;
      const g = this.globe.getBoundingClientRect(), at = { x: g.left + g.width / 2 - box.left, y: g.top + g.height / 2 - box.top, r: g.width / 2 };
      this.paint(box.width, box.height, at);
      if (!this.still) this.drift(box.width, box.height, at, Math.min(gap, 60) / 1000);
    };
    this.raf = requestAnimationFrame(draw);
  }

  private build(): void {
    const gl = this.gl = this.cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) return;
    const make = (frag: string, names: string[]) => {
      const p = gl.createProgram()!;
      for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s); }
      gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
      return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) };
    };
    this.progs = [make(CLOUD, ["t", "wide"]), make(LIGHT, ["cloud", "globe", "wide", "t"])];
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fbo = gl.createFramebuffer();
  }

  private paint(w: number, h: number, at: { x: number; y: number; r: number }): void {
    const gl = this.gl; if (!gl || !w || !h) return;
    const W = Math.round(Math.min(640, w / 2)), H = Math.max(2, Math.round(W * h / w)), cw = W >> 1, ch = Math.max(1, H >> 1), wide = w / h;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    if (this.cv.width !== W || this.cv.height !== H) {
      this.cv.width = W; this.cv.height = H;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    }
    const [cloud, light] = this.progs;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, cw, ch); gl.useProgram(cloud.p);
    gl.uniform1f(cloud.u.t, this.clock); gl.uniform1f(cloud.u.wide, wide); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(light.p);
    gl.uniform1i(light.u.cloud, 0); gl.uniform1f(light.u.wide, wide); gl.uniform3f(light.u.globe, at.x / h, 1 - at.y / h, at.r / h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Dust on a swirling current that parts round the globe. */
  private drift(w: number, h: number, at: { x: number; y: number; r: number }, dt: number): void {
    const dpr = Math.min(2, pixelRatio()), W = Math.round(w * dpr), H = Math.round(h * dpr), cv = this.dust, ctx = cv.getContext("2d")!;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    const count = Math.round(Math.min(340, w * h / 3000));
    while (this.motes.length < count) this.motes.push({ x: Math.random() * w, y: Math.random() * h, age: Math.random() * 8, life: 6 + Math.random() * 8, size: 0.5 + Math.random() ** 3 * 1.3 });
    this.motes.length = count;
    for (const m of this.motes) {
      let [vx, vy] = curl(m.x / 230, m.y / 230, this.clock * 0.03);
      const dx = m.x - at.x, dy = m.y - at.y, d = Math.hypot(dx, dy) || 1, near = Math.exp(-Math.max(0, d / at.r - 1) * 3);
      const inward = (vx * dx + vy * dy) / d; // what would run into the globe goes round it
      if (inward < 0) { vx -= inward * dx / d * near; vy -= inward * dy / d * near; }
      vx -= dy / d * near * 0.8; vy += dx / d * near * 0.8;
      m.x += vx * 26 * dt; m.y += vy * 26 * dt; m.age += dt;
      if (m.age > m.life || m.x < -10 || m.x > w + 10 || m.y < -10 || m.y > h + 10 || d < at.r * 0.98) Object.assign(m, { x: Math.random() * w, y: Math.random() * h, age: 0 });
      const fade = Math.sin(Math.PI * Math.min(1, m.age / m.life)), hot = near > 0.45;
      ctx.globalAlpha = fade * (0.34 + 0.5 * near); ctx.strokeStyle = hot ? "#cfe9f2" : "#7fb4c6"; ctx.lineWidth = m.size;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - vx * 8, m.y - vy * 8); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
