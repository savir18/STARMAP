import type { Catalog } from "../data/catalog";
import type { Camera } from "./camera";
import { SKY_FS, SKY_VS, STAR_FS, STAR_VS } from "./shaders";
import { mat3MulVec, mat3Transpose } from "../astro/galactic";

const MAS_TO_RAD = Math.PI / 180 / 3.6e6;

export interface DrawOptions {
  limitMag: number;
  years: number;
  dim: number;       // 0..1 star brightness (daylight washes stars out)
  red: boolean;
  background: [number, number, number];
}

export interface DensityMap { width: number; height: number; data: string }

function link(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link error");
  return prog;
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
  private chunks = new Map<string, { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number }>();
  private u: Record<string, WebGLUniformLocation | null> = {};
  private skyProg: WebGLProgram;
  private skyVao: WebGLVertexArrayObject;
  private su: Record<string, WebGLUniformLocation | null> = {};
  private tex: WebGLTexture | null = null;
  /** The Milky Way glow, also used behind the 3D view. */
  get glowTexture(): WebGLTexture | null { return this.tex; }

  /** Star-density glow (see pipeline/starmap_data/density.py). */
  setMilkyWay(d: DensityMap): void {
    const gl = this.gl;
    const bin = atob(d.data);
    const px = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) px[i] = bin.charCodeAt(i);
    if (px.length !== d.width * d.height) return;
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, d.width, d.height, 0, gl.RED, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error("WebGL2 is not available");
    this.gl = gl;
    const prog = link(gl, STAR_VS, STAR_FS);
    this.prog = prog;
    for (const n of ["u_m", "u_mode", "u_k", "u_res", "u_offY", "u_years", "u_limit", "u_dpr", "u_zenith",
      "u_clipHorizon", "u_dim", "u_red", "u_sizeScale"]) this.u[n] = gl.getUniformLocation(prog, n);
    this.skyProg = link(gl, SKY_VS, SKY_FS);
    for (const n of ["u_minv", "u_mode", "u_k", "u_res", "u_dpr", "u_offY", "u_dim", "u_red", "u_tex"]) {
      this.su[n] = gl.getUniformLocation(this.skyProg, n);
    }
    this.skyVao = gl.createVertexArray()!;
  }

  /** The always-loaded bright stars. */
  setCatalog(cat: Catalog): void { this.setChunk("base", cat); }

  /** Add or replace a group of stars (the base set or one sky tile). */
  setChunk(key: string, cat: Catalog): void {
    this.removeChunk(key);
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
    const vao = gl.createVertexArray()!;
    const buffers: WebGLBuffer[] = [];
    gl.bindVertexArray(vao);
    const attr = (loc: number, data: ArrayBufferView, size: number, type: number, norm = false) => {
      const b = gl.createBuffer()!;
      buffers.push(b);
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
    this.chunks.set(key, { vao, buffers, count: n });
  }

  removeChunk(key: string): void {
    const c = this.chunks.get(key);
    if (!c) return;
    for (const b of c.buffers) this.gl.deleteBuffer(b);
    this.gl.deleteVertexArray(c.vao);
    this.chunks.delete(key);
  }

  starCount(): number { let n = 0; for (const c of this.chunks.values()) n += c.count; return n; }

  draw(cam: Camera, o: DrawOptions): void {
    const gl = this.gl, dpr = this.canvas.width / Math.max(1, cam.width);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(o.background[0], o.background[1], o.background[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const m = cam.matrix();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    if (this.tex) {
      gl.useProgram(this.skyProg);
      // u_minv = transpose(M) (view -> sky); column-major upload of a row-major matrix => pass M itself.
      gl.uniformMatrix3fv(this.su.u_minv, false, new Float32Array(m));
      gl.uniform1i(this.su.u_mode, cam.mode === "map" ? 0 : cam.perspective ? 2 : 1);
      gl.uniform1f(this.su.u_k, cam.scale());
      gl.uniform2f(this.su.u_res, cam.width, cam.height);
      gl.uniform1f(this.su.u_dpr, dpr);
      gl.uniform1f(this.su.u_offY, cam.mode === "map" ? cam.mapOffsetY : 0);
      gl.uniform1f(this.su.u_dim, o.dim);
      gl.uniform1i(this.su.u_red, o.red ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(this.su.u_tex, 0);
      gl.bindVertexArray(this.skyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!this.chunks.size) return;
    gl.useProgram(this.prog);
    // GLSL mat3 is column-major: pass the transpose of our row-major matrix.
    gl.uniformMatrix3fv(this.u.u_m, false, new Float32Array(mat3Transpose(m)));
    gl.uniform1i(this.u.u_mode, cam.mode === "map" ? 0 : cam.perspective ? 2 : 1);
    gl.uniform1f(this.u.u_k, cam.scale());
    gl.uniform2f(this.u.u_res, cam.width, cam.height);
    gl.uniform1f(this.u.u_offY, cam.mode === "map" ? cam.mapOffsetY : 0);
    gl.uniform1f(this.u.u_years, o.years);
    gl.uniform1f(this.u.u_limit, o.limitMag);
    gl.uniform1f(this.u.u_dpr, dpr);
    const zenith = mat3MulVec(mat3Transpose(cam.base()), [0, 0, 1]);
    gl.uniform3f(this.u.u_zenith, zenith[0], zenith[1], zenith[2]);
    gl.uniform1i(this.u.u_clipHorizon, cam.mode === "horizon" && !cam.perspective ? 1 : 0);
    gl.uniform1f(this.u.u_dim, o.dim);
    gl.uniform1i(this.u.u_red, o.red ? 1 : 0);
    gl.uniform1f(this.u.u_sizeScale, Math.max(0.6, Math.min(1, Math.min(cam.width, cam.height) / 700)));
    for (const c of this.chunks.values()) {
      gl.bindVertexArray(c.vao);
      gl.drawArrays(gl.POINTS, 0, c.count);
    }
    gl.bindVertexArray(null);
  }
}
