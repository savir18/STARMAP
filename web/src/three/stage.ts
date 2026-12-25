// The shared 3D stage for Satellites and Planetary systems: renderer, orbit controls, the real stars as a
// backdrop, camera moves, and labels that follow points in the scene. Loaded only when one of them opens.
import { pixelRatio } from "../render/quality";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

/** Bright stars for the backdrop: unit vectors (equatorial frame), magnitudes and 0xRRGGBB colours. */
export interface Backdrop { dir: Float32Array; mag: Float32Array; rgb: Uint32Array }

/** Astronomy uses z for north; three.js uses y for up. */
export const toScene = (x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 => out.set(x, z, -y);

export interface Tag { el: HTMLElement; at: THREE.Vector3; hideBehind?: number; off?: boolean; w?: number; h?: number; ox?: number; oy?: number; step?: number; centred?: boolean }

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.01, 4000);
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: OrbitControls;
  readonly tags: Tag[] = [];
  /** Called every frame with the seconds since the last one. */
  onFrame: (dt: number) => void = () => {};
  private raf = 0;
  private last = 0;
  private move: { p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3; at: number; dur: number } | null = null;
  private ro: ResizeObserver;
  private stars: THREE.Points | null = null;
  readonly dpr = pixelRatio();

  constructor(readonly canvas: HTMLCanvasElement, private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setClearColor(0x020609, 1);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.8;
    this.controls.addEventListener("start", () => { this.move = null; });
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.applyShift();
  }
  private shiftNow = { x: 0, y: 0 };
  private shiftTo = { x: 0, y: 0 };
  /** Moves the centre of the picture by some pixels, so panels don't cover it. */
  shift(x: number, y: number, now = false): void { this.shiftTo = { x, y }; if (now) { this.shiftNow = { x, y }; this.applyShift(); } }
  private applyShift(): void {
    const w = this.width, h = this.height;
    this.camera.setViewOffset(w, h, -this.shiftNow.x, -this.shiftNow.y, w, h); // also updates the projection
  }
  get width(): number { return Math.max(1, this.host.clientWidth); }
  get height(): number { return Math.max(1, this.host.clientHeight); }
  /** In portrait the scene must sit farther back to fit the same width. */
  fit(dist: number): number { return dist * Math.max(1, 1.05 / this.camera.aspect); }

  /** The real night sky behind everything, in its true orientation. */
  setBackdrop(b: Backdrop, tilt = new THREE.Quaternion()): void {
    const n = b.mag.length, R = 1500;
    const pos = new Float32Array(3 * n), col = new Float32Array(3 * n), size = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[3 * i] = b.dir[3 * i] * R; pos[3 * i + 1] = b.dir[3 * i + 2] * R; pos[3 * i + 2] = -b.dir[3 * i + 1] * R;
      const k = Math.min(1, 0.16 + 0.17 * Math.max(0, 6.5 - b.mag[i]));
      col[3 * i] = (((b.rgb[i] >> 16) & 255) / 255) * k; col[3 * i + 1] = (((b.rgb[i] >> 8) & 255) / 255) * k; col[3 * i + 2] = ((b.rgb[i] & 255) / 255) * k;
      size[i] = Math.min(5, 1.1 + 0.55 * Math.max(0, 5 - b.mag[i]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("tint", new THREE.BufferAttribute(col, 3));
    g.setAttribute("size", new THREE.BufferAttribute(size, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { dpr: { value: this.dpr } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute vec3 tint; attribute float size; uniform float dpr; varying vec3 c; void main(){ c=tint; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(mat3(modelMatrix)*position),1.0); gl_PointSize=size*dpr; }",
      fragmentShader: "varying vec3 c; void main(){ float d=length(gl_PointCoord-0.5)*2.0; gl_FragColor=vec4(c, smoothstep(1.0,0.1,d)); }",
    });
    this.stars?.removeFromParent();
    this.stars = new THREE.Points(g, m);
    this.stars.quaternion.copy(tilt);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -10;
    this.scene.add(this.stars);
  }

  /** Glide the camera to a new place, around the outside rather than through the middle. */
  flyTo(pos: THREE.Vector3, target = new THREE.Vector3(), seconds = 1.6): void {
    if (reduced() || seconds <= 0) { this.camera.position.copy(pos); this.controls.target.copy(target); this.controls.update(); this.move = null; return; }
    this.move = { p0: this.camera.position.clone().sub(this.controls.target), p1: pos.clone().sub(target), t0: this.controls.target.clone(), t1: target.clone(), at: performance.now(), dur: seconds * 1000 };
  }
  get moving(): boolean { return this.move !== null; }

  private step(now: number): void {
    const m = this.move;
    if (!m) return;
    const u = Math.min(1, (now - m.at) / m.dur), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
    const r0 = m.p0.length(), r1 = m.p1.length();
    const a = m.p0.clone().divideScalar(r0 || 1), b = m.p1.clone().divideScalar(r1 || 1);
    const q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), e);
    a.applyQuaternion(q).multiplyScalar(Math.exp(Math.log(r0 || 1) + (Math.log(r1 || 1) - Math.log(r0 || 1)) * e));
    this.controls.target.lerpVectors(m.t0, m.t1, e);
    this.camera.position.copy(a).add(this.controls.target);
    if (u >= 1) this.move = null;
  }

  /** Where a point lands on the screen, or null when behind the camera. */
  project(p: THREE.Vector3): { x: number; y: number; z: number } | null {
    const v = p.clone().applyMatrix4(this.camera.matrixWorldInverse);
    if (v.z > -this.camera.near) return null;
    const z = -v.z;
    v.applyMatrix4(this.camera.projectionMatrix);
    return { x: (v.x / 2 + 0.5) * this.width, y: (0.5 - v.y / 2) * this.height, z };
  }

  /** Is a ball of radius r at the origin between the camera and p? */
  hidden(p: THREE.Vector3, r: number): boolean {
    const c = this.camera.position, d = p.clone().sub(c), L = d.length();
    d.divideScalar(L);
    const along = -c.dot(d);
    if (along <= 0 || along >= L) return false;
    return c.clone().addScaledVector(d, along).lengthSq() < r * r;
  }

  private placeTags(): void {
    const taken: { x: number; y: number; w: number; h: number }[] = [];
    for (const t of this.tags) {
      const p = this.project(t.at);
      const show = p && !t.off && p.x > -40 && p.y > -20 && p.x < this.width + 40 && p.y < this.height + 20 && !(t.hideBehind && this.hidden(t.at, t.hideBehind));
      t.el.style.visibility = show ? "visible" : "hidden";
      if (p && show) {
        t.w ??= t.el.offsetWidth;
        const flip = !t.centred && p.x + t.w + 12 > this.width && p.x < this.width; // no room on the right: put it on the left
        // two names never lie on top of each other: the later one steps aside, and stays there while it needs to
        if (t.h === undefined) { // its size, and how far its style sets it off from the point it names
          t.el.style.transform = "none";
          const r = t.el.getBoundingClientRect(), b = (t.el.offsetParent ?? document.body).getBoundingClientRect();
          t.h = r.height; t.ox = r.left - b.left; t.oy = r.top - b.top;
        }
        const w = t.w, h = t.h, x = (flip ? p.x - w - 16 : p.x) + t.ox!, y = p.y + t.oy!;
        const free = (d: number) => !taken.some((r) => x < r.x + r.w && r.x < x + w && y + d < r.y + r.h && r.y < y + d + h);
        const d = [t.step ?? 0, 0, h + 2, -h - 2, 2 * h + 4].find(free) ?? 0;
        t.step = d; taken.push({ x, y: y + d, w, h });
        t.el.style.transform = `translate(${(flip ? p.x - w - 16 : p.x).toFixed(1)}px, ${(p.y + d).toFixed(1)}px)`;
      }
    }
  }

  frame(now: number): void {
    const dt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 0;
    this.last = now;
    this.step(now);
    if (this.controls.enabled) this.controls.update();
    const sx = this.shiftTo.x - this.shiftNow.x, sy = this.shiftTo.y - this.shiftNow.y;
    if (Math.abs(sx) + Math.abs(sy) > 0.5) { const k = reduced() ? 1 : 1 - Math.exp(-6 * dt); this.shiftNow.x += sx * k; this.shiftNow.y += sy * k; this.applyShift(); }
    this.onFrame(dt);
    this.camera.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
    this.placeTags();
  }

  start(): void {
    if (this.raf) return;
    this.last = 0;
    const loop = (now: number) => { this.raf = requestAnimationFrame(loop); this.frame(now); };
    this.raf = requestAnimationFrame(loop);
  }
  stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }

  dispose(): void {
    this.stop();
    this.ro.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        for (const u of Object.values((mat as THREE.ShaderMaterial).uniforms ?? {})) if (u?.value instanceof THREE.Texture) u.value.dispose();
        mat.dispose();
      }
    });
    this.renderer.dispose();
    // Give the WebGL context back now. dispose() alone leaves it to the garbage collector, and phones allow about
    // eight: past that the browser kills the oldest one, which is the star map's.
    this.renderer.forceContextLoss();
  }
}

/** Tap = pressed and released in about the same place, quickly. */
export function onTap(el: HTMLElement, fn: (x: number, y: number) => void): void {
  let d: { x: number; y: number; t: number } | null = null, n = 0;
  el.addEventListener("pointerdown", (e) => { n++; d = n === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
  const up = (e: PointerEvent) => {
    n = Math.max(0, n - 1);
    if (d && e.type === "pointerup" && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8 && performance.now() - d.t < 600) {
      const r = el.getBoundingClientRect(); fn(e.clientX - r.left, e.clientY - r.top);
    }
    d = null;
  };
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
}
