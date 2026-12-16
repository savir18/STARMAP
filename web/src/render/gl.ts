import type { Catalog } from "../data/catalog";
import type { Camera } from "./camera";
import { STAR_FS, STAR_VS } from "./shaders";
import { mat3MulVec, mat3Transpose } from "../astro/galactic";

const MAS_TO_RAD = Math.PI / 180 / 3.6e6;

export interface DrawOptions {
  limitMag: number;
  years: number;
  dim: number;       // 0..1 star brightness (daylight washes stars out)
  red: boolean;
  background: [number, number, number];
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader error");
  return s;
}

export class StarRenderer {
  readonly gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private count = 0;
  private u: Record<string, WebGLUniformLocation | null> = {};

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, STAR_VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, STAR_FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link error");
    this.prog = prog;
    for (const n of ["u_m", "u_mode", "u_k", "u_res", "u_offY", "u_years", "u_limit", "u_dpr", "u_zenith",
      "u_clipHorizon", "u_dim", "u_red"]) this.u[n] = gl.getUniformLocation(prog, n);
    this.vao = gl.createVertexArray()!;
  }

  setCatalog(cat: Catalog): void {
    const gl = this.gl, n = cat.count;
    const pos = new Float32Array(3 * n), mu = new Float32Array(3 * n), mag = new Float32Array(n);
    const col = new Uint8Array(3 * n);
    for (let i = 0; i < n; i++) {
      const a = (cat.ra[i] * Math.PI) / 180, d = (cat.dec[i] * Math.PI) / 180;
      const sa = Math.sin(a), ca = Math.cos(a), sd = Math.sin(d), cd = Math.cos(d);
      pos[3 * i] = cd * ca; pos[3 * i + 1] = cd * sa; pos[3 * i + 2] = sd;
      const pa = Number.isFinite(cat.pmra[i]) ? cat.pmra[i] * MAS_TO_RAD : 0;
      const pd = Number.isFinite(cat.pmdec[i]) ? cat.pmdec[i] * MAS_TO_RAD : 0;
      mu[3 * i] = -sa * pa - sd * ca * pd;
      mu[3 * i + 1] = ca * pa - sd * sa * pd;
      mu[3 * i + 2] = cd * pd;
      mag[i] = Number.isFinite(cat.g[i]) ? cat.g[i] : 99;
      const rgb = cat.rgb[i];
      col[3 * i] = (rgb >> 16) & 255; col[3 * i + 1] = (rgb >> 8) & 255; col[3 * i + 2] = rgb & 255;
    }
    gl.bindVertexArray(this.vao);
    const attr = (loc: number, data: ArrayBufferView, size: number, type: number, norm = false) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
    };
    attr(0, pos, 3, gl.FLOAT);
    attr(1, mu, 3, gl.FLOAT);
    attr(2, mag, 1, gl.FLOAT);
    attr(3, col, 3, gl.UNSIGNED_BYTE, true);
    gl.bindVertexArray(null);
    this.count = n;
  }

  draw(cam: Camera, o: DrawOptions): void {
    const gl = this.gl, dpr = this.canvas.width / Math.max(1, cam.width);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(o.background[0], o.background[1], o.background[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.count) return;
    gl.useProgram(this.prog);
    const m = cam.matrix();
    // GLSL mat3 is column-major: pass the transpose of our row-major matrix.
    gl.uniformMatrix3fv(this.u.u_m, false, new Float32Array(mat3Transpose(m)));
    gl.uniform1i(this.u.u_mode, cam.mode === "map" ? 0 : 1);
    gl.uniform1f(this.u.u_k, cam.scale());
    gl.uniform2f(this.u.u_res, cam.width, cam.height);
    gl.uniform1f(this.u.u_offY, cam.mode === "map" ? cam.mapOffsetY : 0);
    gl.uniform1f(this.u.u_years, o.years);
    gl.uniform1f(this.u.u_limit, o.limitMag);
    gl.uniform1f(this.u.u_dpr, dpr);
    const zenith = mat3MulVec(mat3Transpose(cam.base()), [0, 0, 1]);
    gl.uniform3f(this.u.u_zenith, zenith[0], zenith[1], zenith[2]);
    gl.uniform1i(this.u.u_clipHorizon, cam.mode === "horizon" ? 1 : 0);
    gl.uniform1f(this.u.u_dim, o.dim);
    gl.uniform1i(this.u.u_red, o.red ? 1 : 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.bindVertexArray(null);
  }
}
