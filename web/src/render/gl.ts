import type { Catalog } from "../data/catalog";
import type { Camera } from "./camera";
import { AIR_FS, LAND_FS, SKY_FS, SKY_VS, STAR_FS, STAR_VS } from "./shaders";
import { mat3MulVec, mat3Transpose } from "../astro/galactic";

const MAS_TO_RAD = Math.PI / 180 / 3.6e6;

export interface DrawOptions {
  limitMag: number;
  years: number;
  dim: number;       // 0..1 star brightness (daylight washes stars out)
  red: boolean;
  /** Tonight: where the Sun and Moon are, as unit vectors (north, west, up), how much of the Moon is lit, and seconds for the twinkling (0 = still). */
  air?: { sun: number[]; moon: number[]; moonLit: number; time: number; land: number };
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

type Uniforms = Record<string, WebGLUniformLocation | null>;
const PIXEL = ["u_minv", "u_mode", "u_k", "u_res", "u_dpr", "u_offY", "u_shift"];

export class StarRenderer {
  readonly gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private chunks = new Map<string, { vao: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number }>();
  private u: Uniforms = {};
  private skyVao: WebGLVertexArrayObject;
  private sky: { prog: WebGLProgram; u: Uniforms };
  private air: { prog: WebGLProgram; u: Uniforms };
  private land: { prog: WebGLProgram; u: Uniforms } | null = null;
  private tex: WebGLTexture | null = null;
  private gaia: WebGLTexture | null = null;
  /** The Milky Way, also used behind the 3D view. */
  get milkyWay(): { tex: WebGLTexture; colour: boolean } | null { return this.gaia ? { tex: this.gaia, colour: true } : this.tex ? { tex: this.tex, colour: false } : null; }

  /** The Milky Way in colour: the light of every star in Gaia DR4 (see pipeline/starmap_data/glow.py). */
  setGaiaSky(img: TexImageSource): void {
    const gl = this.gl;
    if (this.gaia) gl.deleteTexture(this.gaia);
    this.gaia = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.gaia);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  /** The widest picture this graphics card takes. */
  get maxTexture(): number { return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number; }

  private program(fs: string, names: string[]): { prog: WebGLProgram; u: Uniforms } {
    const gl = this.gl, prog = link(gl, SKY_VS, fs);
    return { prog, u: Object.fromEntries([...PIXEL, ...names].map((n) => [n, gl.getUniformLocation(prog, n)])) };
  }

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
    for (const n of ["u_m", "u_mode", "u_k", "u_res", "u_offY", "u_shift", "u_years", "u_limit", "u_dpr", "u_zenith",
      "u_clipHorizon", "u_dim", "u_red", "u_sizeScale", "u_air", "u_time"]) this.u[n] = gl.getUniformLocation(prog, n);
    this.sky = this.program(SKY_FS, ["u_dim", "u_red", "u_tex", "u_gaia", "u_colour", "u_close", "u_air", "u_zenith"]);
    this.air = this.program(AIR_FS, ["u_base", "u_air", "u_sun", "u_moon", "u_moonLit", "u_red"]);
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

  /** The numbers every whole-screen pass needs. */
  private pixels(p: { prog: WebGLProgram; u: Uniforms }, cam: Camera, m: ReturnType<Camera["matrix"]>, dpr: number): void {
    const gl = this.gl;
    gl.useProgram(p.prog);
    // u_minv = transpose(M) (view -> sky); column-major upload of a row-major matrix => pass M itself.
    gl.uniformMatrix3fv(p.u.u_minv, false, new Float32Array(m));
    gl.uniform1i(p.u.u_mode, cam.mode === "map" ? 0 : cam.perspective ? 2 : 1);
    gl.uniform1f(p.u.u_k, cam.scale());
    gl.uniform2f(p.u.u_res, cam.width, cam.height);
    gl.uniform1f(p.u.u_dpr, dpr);
    gl.uniform1f(p.u.u_offY, cam.mode === "map" ? cam.mapOffsetY : 0);
    gl.uniform2f(p.u.u_shift, cam.cx - cam.width / 2, cam.height / 2 - cam.cy);
  }
  private surroundings(p: { u: Uniforms }, cam: Camera, o: DrawOptions): void {
    const gl = this.gl;
    gl.uniformMatrix3fv(p.u.u_base, false, new Float32Array(mat3Transpose(cam.base())));
    gl.uniform3fv(p.u.u_sun, o.air?.sun ?? [0, 0, -1]);
    gl.uniform3fv(p.u.u_moon, o.air?.moon ?? [0, 0, -1]);
    gl.uniform1f(p.u.u_moonLit, o.air?.moonLit ?? 0);
    gl.uniform1i(p.u.u_red, o.red ? 1 : 0);
  }

  draw(cam: Camera, o: DrawOptions): void {
    const gl = this.gl, dpr = this.canvas.width / Math.max(1, cam.width);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const m = cam.matrix(), air = cam.mode === "horizon" && o.air ? 1 : 0;
    const zenith = mat3MulVec(mat3Transpose(cam.base()), [0, 0, 1]);
    gl.bindVertexArray(this.skyVao);
    gl.disable(gl.BLEND);
    this.pixels(this.air, cam, m, dpr);
    this.surroundings(this.air, cam, o);
    gl.uniform1f(this.air.u.u_air, air);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    if (this.tex || this.gaia) {
      const p = this.sky;
      this.pixels(p, cam, m, dpr);
      gl.uniform1f(p.u.u_dim, air ? o.dim * o.dim : o.dim);
      gl.uniform1i(p.u.u_red, o.red ? 1 : 0);
      gl.uniform1f(p.u.u_air, air);
      gl.uniform3f(p.u.u_zenith, zenith[0], zenith[1], zenith[2]);
      gl.uniform1f(p.u.u_close, Math.max(0, Math.min(1, (45 - cam.fieldDeg()) / 38)));
      gl.uniform1i(p.u.u_colour, this.gaia ? 1 : 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.gaia); gl.uniform1i(p.u.u_gaia, 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(p.u.u_tex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (this.chunks.size) this.drawStars(cam, m, dpr, zenith, air, o);
    if (air && o.air!.land > 0) {
      this.land ??= this.program(LAND_FS, ["u_base", "u_sun", "u_moon", "u_moonLit", "u_red", "u_solid"]);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(this.skyVao);
      this.pixels(this.land, cam, m, dpr);
      this.surroundings(this.land, cam, o);
      gl.uniform1f(this.land.u.u_solid, o.air!.land);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindVertexArray(null);
  }

  private drawStars(cam: Camera, m: ReturnType<Camera["matrix"]>, dpr: number, zenith: number[], air: number, o: DrawOptions): void {
    const gl = this.gl;
    gl.useProgram(this.prog);
    // GLSL mat3 is column-major: pass the transpose of our row-major matrix.
    gl.uniformMatrix3fv(this.u.u_m, false, new Float32Array(mat3Transpose(m)));
    gl.uniform1i(this.u.u_mode, cam.mode === "map" ? 0 : cam.perspective ? 2 : 1);
    gl.uniform1f(this.u.u_k, cam.scale());
    gl.uniform2f(this.u.u_res, cam.width, cam.height);
    gl.uniform1f(this.u.u_offY, cam.mode === "map" ? cam.mapOffsetY : 0);
    gl.uniform2f(this.u.u_shift, cam.cx - cam.width / 2, cam.height / 2 - cam.cy);
    gl.uniform1f(this.u.u_years, o.years);
    gl.uniform1f(this.u.u_limit, o.limitMag);
    gl.uniform1f(this.u.u_dpr, dpr);
    gl.uniform3f(this.u.u_zenith, zenith[0], zenith[1], zenith[2]);
    gl.uniform1i(this.u.u_clipHorizon, cam.mode === "horizon" && !cam.perspective ? 1 : 0);
    gl.uniform1f(this.u.u_dim, o.dim);
    gl.uniform1i(this.u.u_red, o.red ? 1 : 0);
    gl.uniform1f(this.u.u_air, air);
    gl.uniform1f(this.u.u_time, o.air?.time ?? 0);
    gl.uniform1f(this.u.u_sizeScale, Math.max(0.6, Math.min(1, Math.min(cam.width, cam.height) / 700)));
    for (const c of this.chunks.values()) {
      gl.bindVertexArray(c.vao);
      gl.drawArrays(gl.POINTS, 0, c.count);
    }
    gl.bindVertexArray(null);
  }
}
