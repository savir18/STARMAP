import type { Vec3 } from "../astro/vec";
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
    return { r, u, f };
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
    return { x: this.width / 2 + (x / z) * s, y: this.height / 2 - (y / z) * s, z, scale: s / z };
  }

  orbit(dxPx: number, dyPx: number): void {
    this.yaw = (((this.yaw - dxPx * 0.3) % 360) + 360) % 360;
    this.pitch = Math.max(-89, Math.min(89, this.pitch + dyPx * 0.3));
  }

  zoom(factor: number): void { this.dist = Math.max(0.05, Math.min(200, this.dist / factor)); }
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

const SPACE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in float a_abs;
layout(location=2) in vec3 a_col;
uniform vec3 u_eye, u_r, u_u, u_f;
uniform float u_s, u_dpr, u_limit;
uniform vec2 u_res;
out vec3 v_col;
out float v_alpha;
out float v_spike;
void main() {
  v_spike = 0.0;
  vec3 v = a_pos - u_eye;
  float z = dot(v, u_f);
  float m = a_abs + 5.0 * log(max(length(v), 0.01) / 10.0) / log(10.0);
  float rel = u_limit - m;
  if (z < 0.05 || rel < -0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  vec2 q = vec2(dot(v, u_r), dot(v, u_u)) / z * u_s;
  gl_Position = vec4(q / (0.5 * u_res), 0.0, 1.0);
  gl_PointSize = clamp(1.8 + 1.1 * rel, 1.5, 20.0) * u_dpr;
  v_alpha = clamp(0.4 + 0.3 * rel, 0.0, 1.0);
  v_col = a_col;
}
`;

export class SpaceRenderer {
  private prog: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private count = 0;
  private u: Record<string, WebGLUniformLocation | null> = {};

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
    for (const n of ["u_eye", "u_r", "u_u", "u_f", "u_s", "u_dpr", "u_limit", "u_res", "u_dim", "u_red"]) {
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

  draw(cam: SpaceCamera, dpr: number, red: boolean, limit = 7.5): void {
    const gl = this.gl;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(red ? 0.02 : 0.012, red ? 0 : 0.016, red ? 0 : 0.03, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.count) return;
    const { r, u, f } = cam.basis();
    gl.useProgram(this.prog);
    gl.uniform3fv(this.u.u_eye, cam.eye());
    gl.uniform3fv(this.u.u_r, r);
    gl.uniform3fv(this.u.u_u, u);
    gl.uniform3fv(this.u.u_f, f);
    gl.uniform1f(this.u.u_s, cam.pxPerUnit());
    gl.uniform1f(this.u.u_dpr, dpr);
    gl.uniform1f(this.u.u_limit, limit);
    gl.uniform2f(this.u.u_res, cam.width, cam.height);
    gl.uniform1f(this.u.u_dim, 1);
    gl.uniform1i(this.u.u_red, red ? 1 : 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.bindVertexArray(null);
  }
}
