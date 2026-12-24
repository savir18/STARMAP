import type { Vec3 } from "../astro/vec";
import { EQ_TO_GAL } from "../astro/galactic";
import { STAR_FS } from "./shaders";

const DEG = Math.PI / 180;

export interface NearStars {
  count: number;
  ids: BigInt64Array;
  hip: Int32Array;
  xyz: Float32Array;   // galactic, parsecs
  g: Float32Array;
  absmag: Float32Array;
  rgb: Uint32Array;
  bpRp: Float32Array;  // NaN when unknown
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseNear(j: any): NearStars {
  const n = Number(j?.count);
  for (const k of ["id", "hip", "x", "y", "z", "g", "absmag", "rgb"]) {
    if (!Array.isArray(j?.[k]) || j[k].length !== n) throw new Error(`near.json: ${k} has the wrong length`);
  }
  const xyz = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { xyz[3 * i] = j.x[i]; xyz[3 * i + 1] = j.y[i]; xyz[3 * i + 2] = j.z[i]; }
  return {
    count: n,
    ids: BigInt64Array.from(j.id.map((s: string) => BigInt(s))),
    hip: Int32Array.from(j.hip),
    xyz,
    g: Float32Array.from(j.g),
    absmag: Float32Array.from(j.absmag),
    rgb: Uint32Array.from(j.rgb),
    bpRp: Float32Array.from(Array.isArray(j.bp_rp) && j.bp_rp.length === n ? j.bp_rp.map((v: number | null) => (v === null ? NaN : v)) : new Array(n).fill(NaN)),
  };
}

export function apparentMagFrom(absmag: number, distPc: number): number {
  return absmag + 5 * Math.log10(Math.max(distPc, 0.01) / 10);
}

/** Orbit camera around the Sun, galactic north up. */
export class SpaceCamera {
  yaw = -60;
  pitch = 25;
  dist = 70;
  fovy = 55;
  /** Head tilt in degrees; 0 keeps galactic north up. */
  roll = 0;
  /** Where the centre of the view sits, in pixels from the middle of the screen (to keep clear of panels). */
  offX = 0;
  offY = 0;
  /** Farthest the camera can pull back, in parsecs. */
  maxDist = 200;
  /** The point the camera orbits and looks at (the Sun at first). */
  target: Vec3 = [0, 0, 0];
  constructor(public width: number, public height: number) {}

  resize(w: number, h: number): void { this.width = w; this.height = h; }

  eye(): Vec3 {
    const cp = Math.cos(this.pitch * DEG), t = this.target;
    return [t[0] + this.dist * cp * Math.cos(this.yaw * DEG), t[1] + this.dist * cp * Math.sin(this.yaw * DEG), t[2] + this.dist * Math.sin(this.pitch * DEG)];
  }

  /** Right, up and forward unit vectors. */
  basis(): { r: Vec3; u: Vec3; f: Vec3 } {
    const e = this.eye(), t = this.target;
    const v: Vec3 = [t[0] - e[0], t[1] - e[1], t[2] - e[2]];
    const d = Math.hypot(...v) || 1;
    const f: Vec3 = [v[0] / d, v[1] / d, v[2] / d];
    let r: Vec3 = [f[1], -f[0], 0]; // f × (0,0,1)
    const rn = Math.hypot(...r) || 1;
    r = [r[0] / rn, r[1] / rn, 0];
    const u: Vec3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    if (!this.roll) return { r, u, f };
    const c = Math.cos(this.roll * DEG), s = Math.sin(this.roll * DEG);
    return { r: [r[0] * c - u[0] * s, r[1] * c - u[1] * s, r[2] * c - u[2] * s], u: [u[0] * c + r[0] * s, u[1] * c + r[1] * s, u[2] * c + r[2] * s], f };
  }

  pxPerUnit(): number { return (this.height / 2) / Math.tan((this.fovy * DEG) / 2); }

  project(p: Vec3): { x: number; y: number; z: number; scale: number } | null {
    const e = this.eye(), { r, u, f } = this.basis();
    const v: Vec3 = [p[0] - e[0], p[1] - e[1], p[2] - e[2]];
    const z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
    if (z < 0.05) return null;
    const s = this.pxPerUnit();
    const x = v[0] * r[0] + v[1] * r[1] + v[2] * r[2];
    const y = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
    return { x: this.width / 2 + this.offX + (x / z) * s, y: this.height / 2 + this.offY - (y / z) * s, z, scale: s / z };
  }

  orbit(dxPx: number, dyPx: number): void {
    this.yaw = (((this.yaw - dxPx * 0.3) % 360) + 360) % 360;
    this.pitch = Math.max(-89, Math.min(89, this.pitch + dyPx * 0.3));
  }

  zoom(factor: number): void { this.dist = Math.max(0.05, Math.min(this.maxDist, this.dist / factor)); }
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * A trip from one point to another: the camera pulls back, accelerates, cruises with
 * the stars streaking past, slows down and settles close to the destination.
 */
export class Flight {
  constructor(private from: Vec3, private fromDist: number, private to: Vec3, private toDist: number, readonly seconds = 4) {}

  at(t: number): { target: Vec3; dist: number; warp: number; done: boolean } {
    const u = Math.max(0, Math.min(1, t / this.seconds));
    const k = smooth(smooth(u)); // gentle start and finish, fast middle
    const target = [0, 1, 2].map((i) => this.from[i] + (this.to[i] - this.from[i]) * k) as Vec3;
    // distance eases on a log scale so near and far both feel right
    const dist = Math.exp(Math.log(this.fromDist) + (Math.log(this.toDist) - Math.log(this.fromDist)) * smooth(u));
    const warp = Math.sin(Math.PI * u) ** 2;
    return { target, dist, warp: u === 0 ? 0 : warp, done: u >= 1 };
  }
}

/** The sky far behind the nearby stars: the Milky Way's glow (from Gaia star counts) by looking along each pixel's ray. */
const GLOW_VS = "#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0.0,1.0); }";
const GLOW_FS = `#version 300 es
precision highp float;
uniform vec3 u_r, u_u, u_f; uniform float u_s, u_dpr; uniform vec2 u_res, u_off; uniform mat3 u_eq; uniform int u_red, u_colour; uniform sampler2D u_tex; out vec4 o;
void main(){
  vec2 q=(gl_FragCoord.xy/u_dpr-0.5*u_res-u_off)/u_s;
  vec3 s=u_eq*normalize(u_f+q.x*u_r+q.y*u_u);
  vec2 at=vec2(fract(atan(s.y,s.x)/6.283185307+1.0),(1.5707963-asin(clamp(s.z,-1.0,1.0)))/3.14159265);
  if(u_colour==1){ vec3 t=pow(textureLod(u_tex,at,0.0).rgb,vec3(1.6))*0.55; if(u_red==1) t=vec3(dot(t,vec3(0.4)),0.0,0.0); o=vec4(t,1.0); return; }
  float g=texture(u_tex,at).r;
  float a=pow(g,1.9)*0.24;
  vec3 col=mix(vec3(0.60,0.70,1.0),vec3(0.98,0.92,0.84),smoothstep(0.6,1.0,g));
  if(u_red==1) col=vec3(0.8,0.1,0.1);
  o=vec4(col,a);
}`;
const FAR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_dir; layout(location=1) in float a_mag; layout(location=2) in vec3 a_col;
uniform vec3 u_r,u_u,u_f; uniform float u_s,u_dpr; uniform vec2 u_res, u_off; out vec3 v_col; out float v_alpha; out float v_spike; out float v_glow;
void main(){ v_spike=0.0; v_glow=0.0; float z=dot(a_dir,u_f); if(z<0.05){gl_Position=vec4(2.0,2.0,2.0,1.0);gl_PointSize=0.0;return;}
  gl_Position=vec4((vec2(dot(a_dir,u_r),dot(a_dir,u_u))/z*u_s+u_off)/(0.5*u_res),0.0,1.0);
  gl_PointSize=clamp(1.2+0.5*(6.5-a_mag),1.2,4.5)*u_dpr; v_alpha=clamp(0.10+0.075*(6.5-a_mag),0.0,0.5); v_col=a_col; }`;

const SPACE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in float a_abs;
layout(location=2) in vec3 a_col;
uniform vec3 u_eye, u_r, u_u, u_f;
uniform float u_s, u_dpr, u_limit;
uniform vec2 u_res, u_off;
out vec3 v_col;
out float v_alpha;
out float v_spike;
out float v_glow;
void main() {
  v_spike = 0.0; v_glow = 0.0;
  vec3 v = a_pos - u_eye;
  float z = dot(v, u_f);
  float m = a_abs + 5.0 * log(max(length(v), 0.01) / 10.0) / log(10.0);
  float rel = u_limit - m;
  if (z < 0.05 || rel < -0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  vec2 q = vec2(dot(v, u_r), dot(v, u_u)) / z * u_s;
  gl_Position = vec4((q + u_off) / (0.5 * u_res), 0.0, 1.0);
  // truly luminous stars (giants, hot blue stars) get spikes, whatever the distance; near ones look bigger
  v_spike = clamp((1.2 - a_abs) / 3.0, 0.0, 1.0) * smoothstep(1.0, 4.0, rel);
  gl_PointSize = clamp(2.2 + 1.45 * rel, 1.6, 26.0) * (1.0 + 1.1 * v_spike) * u_dpr;
  v_alpha = clamp(0.42 + 0.3 * rel, 0.0, 1.0);
  v_glow = clamp((rel - 5.0) / 5.0, 0.0, 0.7);
  v_col = a_col;
}
`;

export class SpaceRenderer {
  private prog: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private count = 0;
  private u: Record<string, WebGLUniformLocation | null> = {};

  private glow: { prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null> } | null = null;
  private far: { prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; vao: WebGLVertexArrayObject; n: number } | null = null;
  /** The Milky Way texture (shared with the sky map), when it has loaded. */
  tex: () => { tex: WebGLTexture; colour: boolean } | null = () => null;

  private build(vs: string, fs: string, names: string[]): { prog: WebGLProgram; u: Record<string, WebGLUniformLocation | null> } {
    const gl = this.gl, prog = gl.createProgram()!;
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as [number, string][]) {
      const s = gl.createShader(t)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    return { prog, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])) };
  }

  /** Stars beyond the neighbourhood, as a fixed backdrop: unit vectors (galactic frame), magnitudes, colours. */
  setBackdrop(dir: Float32Array, mag: Float32Array, rgb: Uint32Array): void {
    const gl = this.gl, n = mag.length, col = new Uint8Array(3 * n);
    for (let i = 0; i < n; i++) { col[3 * i] = (rgb[i] >> 16) & 255; col[3 * i + 1] = (rgb[i] >> 8) & 255; col[3 * i + 2] = rgb[i] & 255; }
    const f = this.far ?? { ...this.build(FAR_VS, STAR_FS, ["u_r", "u_u", "u_f", "u_s", "u_dpr", "u_res", "u_off", "u_dim", "u_red"]), vao: gl.createVertexArray()!, n: 0 };
    gl.bindVertexArray(f.vao);
    [[dir, 3, gl.FLOAT, false], [mag, 1, gl.FLOAT, false], [col, 3, gl.UNSIGNED_BYTE, true]].forEach(([d, size, type, norm], i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, d as Float32Array<ArrayBuffer>, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size as number, type as number, norm as boolean, 0, 0);
    });
    gl.bindVertexArray(null);
    f.n = n; this.far = f;
  }

  constructor(private gl: WebGL2RenderingContext) {
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    this.prog = gl.createProgram()!;
    gl.attachShader(this.prog, mk(gl.VERTEX_SHADER, SPACE_VS));
    gl.attachShader(this.prog, mk(gl.FRAGMENT_SHADER, STAR_FS));
    gl.linkProgram(this.prog);
    for (const n of ["u_eye", "u_r", "u_u", "u_f", "u_s", "u_dpr", "u_limit", "u_res", "u_off", "u_dim", "u_red"]) {
      this.u[n] = gl.getUniformLocation(this.prog, n);
    }
    this.vao = gl.createVertexArray()!;
  }

  setStars(n: NearStars): void {
    const gl = this.gl;
    const col = new Uint8Array(3 * n.count);
    for (let i = 0; i < n.count; i++) {
      col[3 * i] = (n.rgb[i] >> 16) & 255; col[3 * i + 1] = (n.rgb[i] >> 8) & 255; col[3 * i + 2] = n.rgb[i] & 255;
    }
    gl.bindVertexArray(this.vao);
    const attr = (loc: number, data: ArrayBufferView, size: number, type: number, norm = false) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
    };
    attr(0, n.xyz, 3, gl.FLOAT);
    attr(1, n.absmag, 1, gl.FLOAT);
    attr(2, col, 3, gl.UNSIGNED_BYTE, true);
    gl.bindVertexArray(null);
    this.count = n.count;
  }

  draw(cam: SpaceCamera, dpr: number, red: boolean, limit = 7.5, near = true): void {
    const gl = this.gl;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(red ? 0.02 : 0.012, red ? 0 : 0.016, red ? 0 : 0.03, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const { r, u, f } = cam.basis();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const tex = this.tex();
    if (tex) {
      this.glow ??= this.build(GLOW_VS, GLOW_FS, ["u_r", "u_u", "u_f", "u_s", "u_dpr", "u_res", "u_off", "u_eq", "u_red", "u_tex", "u_colour"]);
      const g = this.glow;
      gl.useProgram(g.prog);
      gl.uniform3fv(g.u.u_r, r); gl.uniform3fv(g.u.u_u, u); gl.uniform3fv(g.u.u_f, f);
      gl.uniform1f(g.u.u_s, cam.pxPerUnit()); gl.uniform1f(g.u.u_dpr, dpr); gl.uniform2f(g.u.u_res, cam.width, cam.height); gl.uniform2f(g.u.u_off, cam.offX, -cam.offY);
      gl.uniformMatrix3fv(g.u.u_eq, false, EQ_TO_GAL); // row by row = the transpose: galactic back to equatorial
      gl.uniform1i(g.u.u_red, red ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.tex); gl.uniform1i(g.u.u_tex, 0); gl.uniform1i(g.u.u_colour, tex.colour ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (this.far?.n) {
      const b = this.far;
      gl.useProgram(b.prog);
      gl.uniform3fv(b.u.u_r, r); gl.uniform3fv(b.u.u_u, u); gl.uniform3fv(b.u.u_f, f);
      gl.uniform1f(b.u.u_s, cam.pxPerUnit()); gl.uniform1f(b.u.u_dpr, dpr); gl.uniform2f(b.u.u_res, cam.width, cam.height); gl.uniform2f(b.u.u_off, cam.offX, -cam.offY);
      gl.uniform1f(b.u.u_dim, 1); gl.uniform1i(b.u.u_red, red ? 1 : 0);
      gl.bindVertexArray(b.vao); gl.drawArrays(gl.POINTS, 0, b.n); gl.bindVertexArray(null);
    }
    if (!this.count || !near) return;
    gl.useProgram(this.prog);
    gl.uniform3fv(this.u.u_eye, cam.eye());
    gl.uniform3fv(this.u.u_r, r);
    gl.uniform3fv(this.u.u_u, u);
    gl.uniform3fv(this.u.u_f, f);
    gl.uniform1f(this.u.u_s, cam.pxPerUnit());
    gl.uniform1f(this.u.u_dpr, dpr);
    gl.uniform1f(this.u.u_limit, limit);
    gl.uniform2f(this.u.u_res, cam.width, cam.height); gl.uniform2f(this.u.u_off, cam.offX, -cam.offY);
    gl.uniform1f(this.u.u_dim, 1);
    gl.uniform1i(this.u.u_red, red ? 1 : 0);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.bindVertexArray(null);
  }
}
