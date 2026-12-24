// The 3D scene for satellites: the real Earth (NASA Blue Marble and city lights) lit by the real Sun, and every
// tracked satellite where it is right now. Distances are in Earth radii; the frame is fixed to the stars.
import { isUhd } from "../render/quality";
import * as THREE from "three";
import { gstime } from "satellite.js";
import { Stage, toScene, type Tag } from "../three/stage";
import { EARTH_R, orbitPath, positions, stateOf, type OrbitClass, type Sat, type SatCategory } from "./catalog";
import { sunDirection } from "./passes";

export const CATEGORY: Record<SatCategory, { label: string; colour: string; size: number }> = {
  stations: { label: "Space stations", colour: "#ffd257", size: 7 },
  starlink: { label: "Starlink", colour: "#7aa9ff", size: 3 },
  oneweb: { label: "OneWeb", colour: "#3fd9bd", size: 3.2 },
  gnss: { label: "Navigation (GPS, Galileo…)", colour: "#7be36b", size: 5 },
  comms: { label: "Communications and TV", colour: "#ff9a4d", size: 3.8 },
  weather: { label: "Weather and climate", colour: "#38e1ff", size: 4.4 },
  science: { label: "Science", colour: "#d08bff", size: 4.4 },
  amateur: { label: "Amateur radio", colour: "#ff7fb0", size: 3.6 },
  other: { label: "Everything else", colour: "#b9c4cc", size: 3 },
};
/** The heights that divide the kinds of orbit, in km above the ground. */
export const SHELLS: { id: OrbitClass; km: number; label: string }[] = [
  { id: "LEO", km: 2000, label: "Low orbit ends · 2,000 km" },
  { id: "MEO", km: 20200, label: "GPS height · 20,200 km" },
  { id: "GEO", km: 35786, label: "Geostationary belt · 35,786 km" },
];
const MU = 398600.4418 / EARTH_R ** 3; // Earth radii cubed per second squared

const EARTH_VS = "varying vec2 vUv; varying vec3 n; varying vec3 w; void main(){ vUv=uv; n=normalize(mat3(modelMatrix)*normal); vec4 p=modelMatrix*vec4(position,1.0); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }";
const EARTH_FS = `uniform sampler2D day, night; uniform vec3 sun; varying vec2 vUv; varying vec3 n; varying vec3 w;
void main(){
  vec3 N=normalize(n), V=normalize(cameraPosition-w);
  float d=dot(N,sun);
  vec3 c=texture2D(day,vUv).rgb;
  float sea=smoothstep(0.02,0.16,c.b-max(c.r,c.g)*0.92);
  float light=smoothstep(-0.10,0.22,d);
  vec3 lit=pow(c,vec3(0.86))*(0.10+1.12*max(d,0.0)+0.10*light);
  float spec=pow(max(dot(reflect(-sun,N),V),0.0),28.0)*sea*light;
  lit+=vec3(1.0,0.93,0.78)*spec*0.55;
  vec3 dusk=vec3(1.0,0.45,0.20)*exp(-pow((d-0.04)/0.05,2.0))*0.06;
  vec3 lamps=texture2D(night,vUv).rgb; lamps=max(lamps-0.06,0.0)*vec3(1.35,1.12,0.80)*1.5;
  vec3 dark=c*vec3(0.030,0.042,0.075)+lamps;
  float rim=pow(1.0-max(dot(N,V),0.0),3.2);
  vec3 col=mix(dark,lit,light)+dusk+vec3(0.28,0.58,1.0)*rim*(0.06+0.62*light);
  gl_FragColor=vec4(col,1.0);
}`;
const AIR_VS = "varying vec3 n; varying vec3 w; void main(){ n=normalize(mat3(modelMatrix)*normal); vec4 p=modelMatrix*vec4(position,1.0); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }";
const AIR_FS = `uniform vec3 sun; varying vec3 n; varying vec3 w;
void main(){ vec3 N=normalize(n), V=normalize(cameraPosition-w); float e=max(dot(-N,V),0.0);
  float lit=smoothstep(-0.35,0.45,dot(N,sun)); gl_FragColor=vec4(vec3(0.30,0.60,1.0), pow(e*2.6,2.4)*(0.07+0.75*lit)); }`;
// positions are moved on from the last full calculation with velocity and gravity, so motion stays smooth
const SAT_VS = `attribute vec3 vel; attribute vec3 tint; attribute float size; attribute float show;
uniform float dt, dpr, zoom; uniform vec3 sun; varying vec3 c; varying float a;
void main(){
  float r=length(position);
  if(show<0.5||r<0.5){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; return; }
  vec3 p=position+vel*dt-position*(${MU.toExponential(6)}*dt*dt*0.5/(r*r*r));
  float along=dot(p,sun); float sh=(along<0.0&&length(p-along*sun)<1.0)?0.38:1.0;
  vec4 mv=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(size*zoom*sqrt(4.0/-mv.z),1.6,15.0)*dpr; c=tint*sh; a=show;
}`;
const SAT_FS = "varying vec3 c; varying float a; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float core=smoothstep(0.62,0.28,d); float glow=smoothstep(1.0,0.0,d)*0.45; gl_FragColor=vec4(c+core*core*0.12, max(core,glow)); }";

/** A simple stand-in: a gold body with blue solar panels (eight wings for a space station). Not a real likeness, and far bigger than life. */
function satelliteModel(station: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = (colour: number, lines = 0) => new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(colour).convertLinearToSRGB() }, sun: { value: new THREE.Vector3(1, 0, 0) }, lines: { value: lines } },
    vertexShader: "varying vec3 n; varying vec2 q; void main(){ q=uv; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 col, sun; uniform float lines; varying vec3 n; varying vec2 q; void main(){ float d=abs(dot(normalize(n),sun)); vec3 c=col*(0.35+0.85*d); if(lines>0.0){ vec2 g=abs(fract(q*vec2(lines,4.0))-0.5); c*=1.0-0.45*step(0.44,max(g.x,g.y)); } gl_FragColor=vec4(c,1.0); }",
    side: THREE.DoubleSide,
  });
  const box = (x: number, y: number, z: number, m: THREE.Material, px = 0, py = 0, pz = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m); b.position.set(px, py, pz); g.add(b); };
  const body = mat(station ? 0xd8dde2 : 0xd9a441), panel = mat(0x2f5fb0, 8), grey = mat(0x9aa5ad);
  if (station) {
    box(3.2, 0.42, 0.42, body); box(0.42, 0.42, 1.5, body, 0.5); box(0.16, 0.16, 6.4, grey, 0, 0.32, 0);
    for (const z of [-3, -2.2, 2.2, 3]) for (const x of [-1, 1]) box(1.5, 0.03, 0.62, panel, x * 0.95, 0.34, z);
  } else {
    box(1, 0.8, 0.8, body); box(0.08, 0.08, 4.6, grey);
    for (const z of [-1.6, 1.6]) box(0.8, 0.03, 1.9, panel, 0, 0, z);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.26, 24, 1, true), grey); dish.position.set(0, -0.56, 0); g.add(dish);
  }
  return g;
}

export class SatScene {
  readonly stage: Stage;
  /** The moment being shown (ms). */
  time = Date.now();
  speed = 1;
  selected = -1;
  following = false;
  sats: Sat[] = [];
  visible = 0;
  private earth: THREE.Mesh;
  private sun = { value: new THREE.Vector3(1, 0, 0) };
  private points: THREE.Points | null = null;
  private epoch = 0;                         // moment the front buffers describe
  private work: { at: number; next: number; pos: Float32Array<ArrayBuffer>; vel: Float32Array<ArrayBuffer> } | null = null;
  private front: { pos: Float32Array<ArrayBuffer>; vel: Float32Array<ArrayBuffer> } = { pos: new Float32Array(), vel: new Float32Array() };
  private show: Float32Array<ArrayBuffer> = new Float32Array();
  private orbit: THREE.Line | null = null;
  private drop: THREE.Line | null = null;
  private orbitAt = 0;
  private ringTags: { r: number; id: OrbitClass; tag: Tag }[] = [];
  /** Ride-along view: behind the satellite, looking the way it flies. */
  private ride: { yaw: number; pitch: number; dist: number; ease: number } | null = null;
  private model: THREE.Group | null = null;
  onTime: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, host: HTMLElement, private tagHost: HTMLElement, textures: string, phone: boolean) {
    const st = (this.stage = new Stage(canvas, host));
    st.controls.minDistance = 1.25; st.controls.maxDistance = 45;
    const tex = (f: string) => {
      const t = new THREE.TextureLoader().load(`${textures}/${f}`);
      t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(8, st.renderer.capabilities.getMaxAnisotropy());
      return t;
    };
    const big = (!phone || isUhd()) && st.renderer.capabilities.maxTextureSize >= 4096;
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), new THREE.ShaderMaterial({
      uniforms: { day: { value: tex(big ? "day-4k.webp" : "day-2k.webp") }, night: { value: tex(big ? "night-4k.webp" : "night-2k.webp") }, sun: this.sun }, vertexShader: EARTH_VS, fragmentShader: EARTH_FS }));
    st.scene.add(this.earth);
    st.scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.045, 96, 48), new THREE.ShaderMaterial({
      uniforms: { sun: this.sun }, vertexShader: AIR_VS, fragmentShader: AIR_FS, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    for (const s of SHELLS) this.addRing(s);
    st.onFrame = (dt) => this.tick(dt);
    // while riding, dragging looks around and scrolling moves closer or farther
    let from: { x: number; y: number } | null = null;
    canvas.addEventListener("pointerdown", (e) => { if (this.ride) from = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.ride || !from) return;
      this.ride.yaw -= (e.clientX - from.x) * 0.006; this.ride.pitch = Math.max(-0.2, Math.min(1.45, this.ride.pitch + (e.clientY - from.y) * 0.005));
      from = { x: e.clientX, y: e.clientY };
    });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) canvas.addEventListener(t, () => { from = null; });
    canvas.addEventListener("wheel", (e) => { if (this.ride) this.ride.dist = Math.max(0.05, Math.min(1.5, this.ride.dist * Math.exp(e.deltaY * 0.001))); }, { passive: true });
  }

  private addRing(s: (typeof SHELLS)[number]): void {
    const r = 1 + s.km / EARTH_R, pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 256; i++) pts.push(toScene(Math.cos((i / 128) * Math.PI) * r, Math.sin((i / 128) * Math.PI) * r, 0));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3fd0e0, transparent: true, opacity: s.id === "GEO" ? 0.42 : 0.26, depthWrite: false }));
    const grp = new THREE.Group();
    grp.add(line);
    this.stage.scene.add(grp);
    this.ringTags.push({ r, id: s.id, tag: this.tag(s.label, toScene(0, -r, 0), "sat-tag ring", 1) });
  }

  /** First view: over a place on Earth, leaning towards the sunlit side. */
  startOver(lat: number, lon: number): void {
    const now = new Date(this.time), g = gstime(now), la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180 + g;
    const dir = toScene(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)).add(toScene(...sunDirection(now)).multiplyScalar(0.55));
    if (dir.lengthSq() < 0.05) dir.set(1, 0.4, 0.3);
    this.stage.camera.position.copy(dir.normalize().multiplyScalar(this.stage.fit(4.7)));
    this.stage.controls.update();
  }

  tag(text: string, at: THREE.Vector3, cls: string, hideBehind?: number): Tag {
    const el = document.createElement("span");
    el.className = cls; el.textContent = text;
    this.tagHost.append(el);
    const t: Tag = { el, at, hideBehind };
    this.stage.tags.push(t);
    return t;
  }

  setSats(sats: Sat[]): void {
    this.sats = sats;
    const n = sats.length, tint = new Float32Array(3 * n), size = new Float32Array(n), c = new THREE.Color();
    const look = Object.fromEntries(Object.entries(CATEGORY).map(([k, v]) => { c.set(v.colour); const s = c.clone().convertLinearToSRGB(); return [k, [s.r, s.g, s.b, v.size]]; }));
    sats.forEach((s, i) => { const L = look[s.cat] ?? look.other; tint.set((L as number[]).slice(0, 3), 3 * i); size[i] = L[3]; });
    const show = (this.show = new Float32Array(n).fill(1));
    this.front = { pos: new Float32Array(3 * n), vel: new Float32Array(3 * n) };
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.front.pos as Float32Array<ArrayBuffer>, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("vel", new THREE.BufferAttribute(this.front.vel as Float32Array<ArrayBuffer>, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
    g.setAttribute("size", new THREE.BufferAttribute(size, 1));
    g.setAttribute("show", new THREE.BufferAttribute(show, 1).setUsage(THREE.DynamicDrawUsage));
    this.points?.removeFromParent();
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { dt: { value: 0 }, dpr: { value: this.stage.dpr }, zoom: { value: 1 }, sun: this.sun },
      vertexShader: SAT_VS, fragmentShader: SAT_FS, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
    this.stage.scene.add(this.points);
    this.visible = n;
    this.recompute();
  }

  /** Chooses which satellites show. */
  filter(keep: (s: Sat) => boolean): number {
    let n = 0;
    this.sats.forEach((s, i) => { const k = keep(s) || i === this.selected; this.show[i] = k ? 1 : 0; if (k) n++; });
    this.visible = n;
    (this.points?.geometry.getAttribute("show") as THREE.BufferAttribute | undefined)!.needsUpdate = true;
    // big crowds get small dots, small groups get big ones
    if (this.points) (this.points.material as THREE.ShaderMaterial).uniforms.zoom.value = n > 4000 ? 1 : n > 600 ? 1.35 : 1.8;
    return n;
  }

  private store(pos: Float32Array, vel: Float32Array, from: number, to: number): void {
    // km in the astronomer's frame -> Earth radii in the scene's frame
    for (let i = 3 * from; i < 3 * to; i += 3) {
      const x = pos[i], y = pos[i + 1], z = pos[i + 2], u = vel[i], v = vel[i + 1], w = vel[i + 2];
      if (Number.isNaN(x)) { pos[i] = pos[i + 1] = pos[i + 2] = vel[i] = vel[i + 1] = vel[i + 2] = 0; continue; }
      pos[i] = x / EARTH_R; pos[i + 1] = z / EARTH_R; pos[i + 2] = -y / EARTH_R;
      vel[i] = u / EARTH_R; vel[i + 1] = w / EARTH_R; vel[i + 2] = -v / EARTH_R;
    }
  }
  private swap(pos: Float32Array, vel: Float32Array, at: number): void {
    this.front.pos.set(pos); this.front.vel.set(vel); this.epoch = at;
    const g = this.points!.geometry;
    (g.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (g.getAttribute("vel") as THREE.BufferAttribute).needsUpdate = true;
  }
  /** Works everything out at once (at the start, and after a jump in time). */
  recompute(): void {
    if (!this.points) return;
    this.work = null;
    const { pos, vel } = positions(this.sats, new Date(this.time));
    this.store(pos, vel, 0, this.sats.length);
    this.swap(pos, vel, this.time);
    this.orbitAt = 0;
  }
  setTime(ms: number): void { this.time = ms; this.recompute(); }

  /** Where satellite i is at the moment shown, in the scene. */
  at(i: number, out = new THREE.Vector3()): THREE.Vector3 {
    const p = this.front.pos, v = this.front.vel, dt = (this.time - this.epoch) / 1000, k = 3 * i;
    out.set(p[k], p[k + 1], p[k + 2]);
    const r = out.length();
    if (r < 0.5) return out;
    const f = 1 - (MU * dt * dt * 0.5) / (r * r * r);
    return out.multiplyScalar(f).add(new THREE.Vector3(v[k], v[k + 1], v[k + 2]).multiplyScalar(dt));
  }

  private tick(dt: number): void {
    this.time += dt * 1000 * this.speed;
    const now = new Date(this.time);
    this.earth.rotation.y = gstime(now);
    toScene(...sunDirection(now), this.sun.value);
    const n = this.sats.length;
    if (this.points && n) {
      // refresh a slice each frame, aimed a little ahead so the swap lands on time
      if (Math.abs(this.time - this.epoch) > 1200e3) this.recompute();
      else if (this.speed !== 0) {
        const chunk = 700;
        this.work ??= { at: this.time + (n / chunk) * dt * 1000 * this.speed, next: 0, pos: new Float32Array(3 * n), vel: new Float32Array(3 * n) };
        const w = this.work, to = Math.min(n, w.next + chunk);
        positions(this.sats, new Date(w.at), w.pos, w.vel, w.next, to);
        this.store(w.pos, w.vel, w.next, to);
        w.next = to;
        if (to >= n) { this.swap(w.pos, w.vel, w.at); this.work = null; }
      }
      (this.points.material as THREE.ShaderMaterial).uniforms.dt.value = (this.time - this.epoch) / 1000;
    }
    // the ring names sit at the right-hand end of each ring, clear of the Earth
    const right = new THREE.Vector3().setFromMatrixColumn(this.stage.camera.matrixWorld, 0).setY(0);
    if (right.lengthSq() > 1e-6) { right.normalize(); for (const q of this.ringTags) q.tag.at.copy(right).multiplyScalar(q.r); }
    if (this.selected >= 0) this.trackSelected(dt);
    this.onTime();
  }

  private trackSelected(dt: number): void {
    const s = this.sats[this.selected], p = this.at(this.selected);
    if (p.lengthSq() < 0.25) return;
    if (!this.orbit || Math.abs(this.time - this.orbitAt) > (1440 / s.mm) * 60e3 * 0.5) this.drawOrbit(s);
    const d = this.drop!.geometry.getAttribute("position") as THREE.BufferAttribute;
    const foot = p.clone().normalize();
    d.setXYZ(0, p.x, p.y, p.z); d.setXYZ(1, foot.x, foot.y, foot.z); d.needsUpdate = true;
    if (!this.ride) return;
    const up = p.clone().normalize(), v = this.front.vel, k = 3 * this.selected;
    const ahead = new THREE.Vector3(v[k], v[k + 1], v[k + 2]).addScaledVector(up, -new THREE.Vector3(v[k], v[k + 1], v[k + 2]).dot(up)).normalize();
    const side = ahead.clone().cross(up), R = this.ride;
    if (this.model) this.model.matrix.makeBasis(ahead, up, side).setPosition(p);
    const flat = ahead.clone().multiplyScalar(-Math.cos(R.yaw)).addScaledVector(side, Math.sin(R.yaw));
    const want = p.clone().addScaledVector(flat, Math.cos(R.pitch) * R.dist).addScaledVector(up, Math.sin(R.pitch) * R.dist);
    if (want.length() < 1.02) want.setLength(1.02);
    R.ease = Math.min(1, R.ease + dt / 1.8);
    const e = R.ease >= 1 ? 1 : 1 - Math.exp(-(1.5 + 7 * R.ease) * dt * 2), cam = this.stage.camera;
    cam.position.lerp(want, e);
    if (cam.position.length() < 1.03) cam.position.setLength(1.03);
    cam.up.lerp(up, e).normalize();
    cam.lookAt(p.clone().addScaledVector(ahead, R.dist * 0.35));
  }

  setRide(on: boolean): void {
    const st = this.stage;
    this.following = on && this.selected >= 0;
    st.controls.enabled = !this.following;
    this.model?.removeFromParent(); this.model = null;
    if (this.following) {
      const r = this.at(this.selected).length();
      this.ride = { yaw: 0.35, pitch: 0.42, dist: Math.min(0.9, 0.12 + (r - 1) * 0.12), ease: 0 };
      this.model = satelliteModel(this.sats[this.selected].cat === "stations");
      this.model.scale.setScalar(this.ride.dist * 0.075);
      this.model.matrixAutoUpdate = false;
      const holder = this.model.scale.x;
      this.model.children.forEach((c) => { c.scale.multiplyScalar(holder); c.position.multiplyScalar(holder); });
      this.model.scale.setScalar(1);
      this.model.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined; if (m?.uniforms?.sun) m.uniforms.sun = this.sun; });
      st.scene.add(this.model);
    } else if (this.ride) {
      this.ride = null;
      st.camera.up.set(0, 1, 0);
      st.controls.target.set(0, 0, 0);
      const p = st.camera.position;
      st.flyTo(p.clone().normalize().multiplyScalar(st.fit(Math.max(2.6, p.length() * 1.6))));
    }
  }

  private drawOrbit(s: Sat): void {
    const path = orbitPath(s, new Date(this.time), 220), pts = new Float32Array(path.length), col = new Float32Array(path.length), c = new THREE.Color(CATEGORY[s.cat].colour);
    for (let i = 0; i < path.length; i += 3) {
      pts[i] = path[i] / EARTH_R; pts[i + 1] = path[i + 2] / EARTH_R; pts[i + 2] = -path[i + 1] / EARTH_R;
      const f = 0.25 + 0.75 * (1 - i / path.length); // brightest just ahead of the satellite
      col[i] = c.r * f; col[i + 1] = c.g * f; col[i + 2] = c.b * f;
    }
    this.clearOrbit();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    this.orbit = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }));
    this.orbit.frustumCulled = false;
    const dg = new THREE.BufferGeometry();
    dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    this.drop = new THREE.Line(dg, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.55, depthWrite: false }));
    this.drop.frustumCulled = false;
    this.stage.scene.add(this.orbit, this.drop);
    this.orbitAt = this.time;
  }
  private clearOrbit(): void {
    for (const l of [this.orbit, this.drop]) if (l) { l.removeFromParent(); l.geometry.dispose(); (l.material as THREE.Material).dispose(); }
    this.orbit = this.drop = null;
  }

  select(i: number, fly = true): void {
    if (this.following) this.setRide(false);
    this.selected = i;
    this.clearOrbit();
    if (i < 0) return;
    this.show[i] = 1;
    (this.points!.geometry.getAttribute("show") as THREE.BufferAttribute).needsUpdate = true;
    if (!fly) return;
    const p = this.at(i), r = p.length();
    if (r < 0.5) return;
    // stand outside the orbit and a little to the side, so the Earth is behind the satellite
    const side = new THREE.Vector3(0, 1, 0).cross(p).normalize().multiplyScalar(r * 0.35);
    const d = Math.max(2.6, r * 1.75);
    this.stage.flyTo(p.clone().normalize().multiplyScalar(this.stage.fit(d)).add(side));
  }

  /** Which height names to show: all of them, or just the one that matters on a small screen. */
  nameRings(only: OrbitClass | null, short: boolean): void {
    for (const q of this.ringTags) {
      q.tag.off = only !== null && q.id !== only;
      const full = SHELLS.find((s) => s.id === q.id)!.label, text = short ? full.split(" · ")[1] : full;
      if (q.tag.el.textContent !== text) { q.tag.el.textContent = text; q.tag.w = undefined; }
    }
  }

  /** Pull back until a whole kind of orbit fits. */
  frameOrbit(o: OrbitClass | "ALL"): void {
    const d = { ALL: 5.4, LEO: 4.3, MEO: 14, GEO: 22, HEO: 22 }[o];
    const dir = o === "GEO" ? this.stage.camera.position.clone().setY(this.stage.camera.position.length() * 0.45) : this.stage.camera.position.clone();
    this.stage.flyTo(dir.normalize().multiplyScalar(this.stage.fit(d)));
  }

  /** The satellite nearest a tap that is showing and not behind the Earth, or -1. */
  pick(x: number, y: number, max = 18): number {
    let best = -1, score = max;
    const p = new THREE.Vector3();
    for (let i = 0; i < this.sats.length; i++) {
      if (this.show[i] < 0.5) continue;
      this.at(i, p);
      if (p.lengthSq() < 0.25) continue;
      const q = this.stage.project(p);
      if (!q) continue;
      const d = Math.hypot(q.x - x, q.y - y);
      // a slight pull towards the big, famous ones
      const s = d - Math.min(4, CATEGORY[this.sats[i].cat].size * 0.6);
      if (s < score && d <= max && !this.stage.hidden(p, 1)) { score = s; best = i; }
    }
    return best;
  }
  state(i: number) { return stateOf(this.sats[i], new Date(this.time)); }
  dispose(): void { this.clearOrbit(); this.stage.dispose(); }
}
