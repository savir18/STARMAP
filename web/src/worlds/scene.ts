// A planetary system in 3D: the star in its real colour, planets on their measured orbits, and the band where water
// could stay liquid. Orbits keep their proportions unless they are too spread out to fit, and the view says so.
import * as THREE from "three";
import { Stage, type Tag } from "../three/stage";
import { habitableZone, keplerPosition, planetKind, starColour, type Planet, type System } from "./data";

const NOISE = `float h(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const VS = "varying vec3 o; varying vec3 n; varying vec3 w; void main(){ o=normalize(position); n=normalize(mat3(modelMatrix)*normal); vec4 p=modelMatrix*vec4(position,1.0); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }";
const STAR_FS = `${NOISE} uniform vec3 col; uniform float t; varying vec3 o; varying vec3 n; varying vec3 w;
void main(){ float f=fbm(o*7.0+vec3(0.0,t*0.05,t*0.03)); float g=fbm(o*22.0-vec3(t*0.09)); float mu=max(dot(normalize(n),normalize(cameraPosition-w)),0.0);
  vec3 c=col*(0.62+0.55*f+0.35*g)*(0.45+0.65*pow(mu,0.55)); float spot=smoothstep(0.30,0.22,fbm(o*3.1+4.0)); c*=1.0-0.45*spot; gl_FragColor=vec4(c+vec3(0.18)*mu,1.0); }`;
const PLANET_FS = `${NOISE} uniform float kind, temp, seed; varying vec3 o; varying vec3 n; varying vec3 w;
vec3 giant(){ float lat=o.y*9.0+fbm(o*4.0+seed)*1.6; float b=0.5+0.5*sin(lat*2.1+fbm(vec3(o.x*3.0,o.y*14.0,o.z*3.0)+seed)*2.4); vec3 a,c;
  if(temp>1400.0){a=vec3(0.16,0.06,0.07);c=vec3(0.52,0.20,0.12);} else if(temp>650.0){a=vec3(0.44,0.27,0.17);c=vec3(0.80,0.58,0.38);} else if(temp>140.0||temp<0.0){a=vec3(0.62,0.44,0.30);c=vec3(0.93,0.84,0.70);} else {a=vec3(0.40,0.54,0.68);c=vec3(0.72,0.84,0.92);} return mix(a,c,b); }
vec3 icy(){ float b=0.5+0.5*sin(o.y*8.0+fbm(o*3.0+seed)*1.5); vec3 a=temp>700.0?vec3(0.42,0.33,0.46):temp>330.0?vec3(0.36,0.50,0.60):vec3(0.14,0.33,0.68); vec3 c=temp>700.0?vec3(0.72,0.60,0.66):temp>330.0?vec3(0.68,0.80,0.84):vec3(0.42,0.68,0.92); return mix(a,c,0.35+0.4*b); }
vec3 rock(){ float f=fbm(o*3.2+seed), g=fbm(o*11.0+seed);
  if(temp>180.0&&temp<330.0){ float land=smoothstep(0.50,0.56,f); vec3 sea=vec3(0.05,0.17,0.34), l=mix(vec3(0.36,0.30,0.20),vec3(0.24,0.33,0.18),g); vec3 c=mix(sea,l,land); float cl=smoothstep(0.52,0.72,fbm(o*4.6+seed*2.0+9.0)); return mix(c,vec3(0.92),cl*0.8); }
  if(temp<=180.0&&temp>=0.0) return mix(vec3(0.58,0.68,0.76),vec3(0.95,0.97,1.0),f*0.6+g*0.5);
  vec3 base=temp>600.0?mix(vec3(0.15,0.11,0.10),vec3(0.36,0.25,0.20),f+0.3*g):mix(vec3(0.36,0.27,0.20),vec3(0.74,0.58,0.42),f+0.3*g); return base*(0.7+0.6*g); }
void main(){ vec3 N=normalize(n), L=normalize(-w), V=normalize(cameraPosition-w); float d=dot(N,L);
  vec3 c=kind>2.5?giant():kind>1.5?icy():rock(); float light=smoothstep(-0.12,0.3,d)*(0.25+0.95*max(d,0.0));
  vec3 glow=vec3(0.0); if(kind<1.5&&temp>1000.0){ float cr=smoothstep(0.10,0.0,abs(fbm(o*5.0+seed)-0.5)); glow=vec3(1.0,0.32,0.06)*cr*clamp((temp-900.0)/900.0,0.0,1.0)*1.2; } if(kind>2.5&&temp>1400.0) glow=vec3(0.55,0.12,0.03)*0.5;
  float rim=pow(1.0-max(dot(N,V),0.0),3.0); vec3 air=(kind>1.5?c:temp>180.0&&temp<330.0?vec3(0.35,0.6,1.0):vec3(0.0))*rim*light*0.8;
  gl_FragColor=vec4(c*(light+0.025)+glow+air,1.0); }`;

const SOLAR: [string, number][] = [["Mercury", 0.387], ["Venus", 0.723], ["Earth", 1], ["Mars", 1.524], ["Jupiter", 5.203], ["Saturn", 9.58], ["Neptune", 30.1]];
export interface World { planet: Planet; mesh: THREE.Mesh; r: number; phase: number; tag: Tag; at: THREE.Vector3 }

/** Outer radius of the drawing, in scene units. */
const OUT = 10;

export class WorldScene {
  readonly stage: Stage;
  worlds: World[] = [];
  /** Days gone by since the system opened, and days that pass each second. */
  days = 0;
  rate = 1;
  speed = 1;
  selected = -1;
  /** True when the gaps between orbits are drawn squeezed. */
  squeezed = false;
  onTime: () => void = () => {};
  private group = new THREE.Group();
  private star: THREE.Mesh | null = null;
  private tags: Tag[] = [];
  private scale: (au: number) => number = (a) => a;
  private lastAt = new THREE.Vector3();
  private zone: THREE.Mesh | null = null;
  private lines: THREE.Line[] = [];

  constructor(canvas: HTMLCanvasElement, host: HTMLElement, private tagHost: HTMLElement) {
    this.stage = new Stage(canvas, host);
    this.stage.controls.minDistance = 0.3; this.stage.controls.maxDistance = 70;
    this.stage.scene.add(this.group);
    this.stage.onFrame = (dt) => this.tick(dt);
  }

  private tag(text: string, at: THREE.Vector3, cls: string): Tag {
    const el = document.createElement("span");
    el.className = cls; el.textContent = text;
    this.tagHost.append(el);
    const t = { el, at };
    this.tags.push(t); this.stage.tags.push(t);
    return t;
  }

  clear(): void {
    for (const t of this.tags) { t.el.remove(); this.stage.tags.splice(this.stage.tags.indexOf(t), 1); }
    this.zone = null; this.lines = [];
    this.tags = []; this.worlds = []; this.selected = -1;
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); (m.material as THREE.Material | undefined)?.dispose?.(); });
    this.group.clear();
  }

  private ring(r: number, e: number, colour: number, opacity: number, dashed = false, map: ((x: number, y: number) => THREE.Vector3) | null = null): void {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 240; i++) {
      if (map) { const [x, y] = keplerPosition(1, e, i / 240); pts.push(map(x, y)); }
      else pts.push(new THREE.Vector3(Math.cos((i / 120) * Math.PI) * r, 0, -Math.sin((i / 120) * Math.PI) * r));
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(g, dashed ? new THREE.LineDashedMaterial({ color: colour, transparent: true, opacity, dashSize: 0.16, gapSize: 0.14, depthWrite: false }) : new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false }));
    if (dashed) line.computeLineDistances();
    line.userData.opacity = opacity; this.lines.push(line);
    this.group.add(line);
  }

  /** Where a planet is, in the scene (squeezed or not, the direction is always right). */
  private place(p: Planet, turns: number, out = new THREE.Vector3()): THREE.Vector3 {
    const [x, y] = keplerPosition(p.au!, p.ecc, turns), r = Math.hypot(x, y) || 1e-9, k = this.scale(r) / r;
    return out.set(x * k, 0, -y * k);
  }

  show(s: System): void {
    this.clear();
    const known = s.planets.filter((p) => p.au !== null && p.au > 0);
    const outer = Math.max(...known.map((p) => p.au! * (1 + p.ecc)), 1e-4), inner = Math.min(...known.map((p) => p.au! * (1 - p.ecc)), outer);
    this.squeezed = known.length > 1 && outer / inner > 14;
    // leave room for the star in the middle
    const room = 1.25;
    this.scale = this.squeezed ? (a) => room + (OUT - room) * Math.sqrt(a / outer) : (a) => (known.length > 1 && (inner / outer) * OUT < room ? room * 0.9 + (OUT - room * 0.9) * (a / outer) : (a / outer) * OUT);
    if (known.length === 1) this.scale = (a) => (a / outer) * OUT * 0.62;

    const [r, g, b] = starColour(s.teff), col = new THREE.Vector3(r, g, b);
    const R = Math.min(1, 0.42 + 0.3 * Math.sqrt(Math.min(4, s.srad ?? 1))) * (known.length === 1 ? 1.15 : 0.95);
    this.star = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 32), new THREE.ShaderMaterial({ uniforms: { col: { value: col }, t: { value: 0 } }, vertexShader: VS, fragmentShader: STAR_FS }));
    this.group.add(this.star);
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const cx = c.getContext("2d")!, gr = cx.createRadialGradient(128, 128, 0, 128, 128, 128), rgb = `${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)}`;
    gr.addColorStop(0, `rgba(${rgb},.9)`); gr.addColorStop(0.22, `rgba(${rgb},.42)`); gr.addColorStop(0.5, `rgba(${rgb},.1)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    halo.scale.setScalar(R * 6.4);
    this.group.add(halo);

    // the band where liquid water is possible
    if (s.lum) {
      const [a0, a1] = habitableZone(s.lum), r0 = this.scale(a0), r1 = this.scale(a1);
      if (r0 < OUT * 1.7) {
        const z = new THREE.Mesh(new THREE.RingGeometry(r0, Math.min(r1, OUT * 2.4), 160, 1), new THREE.MeshBasicMaterial({ color: 0x46d47e, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
        z.rotation.x = -Math.PI / 2;
        this.group.add(z); this.zone = z;
        this.tag("Liquid water possible", new THREE.Vector3(0, 0, Math.min((r0 + r1) / 2, r0 * 1.25, OUT * 1.2)), "wo-tag zone");
      }
    }
    // our own planets' orbits, dashed, for scale
    const near = SOLAR.filter(([, a]) => a < outer * 1.5 && a > outer * 0.12).slice(-1);
    for (const [name, a] of near.length ? near : outer < 0.387 ? [] : [SOLAR[SOLAR.length - 1]].filter(([, x]) => x < outer * 1.5)) {
      this.ring(this.scale(a), 0, 0x8fa5b3, 0.4, true);
      this.tag(`${name}'s orbit, for scale`, new THREE.Vector3(this.scale(a) * 0.76, 0, this.scale(a) * 0.65), "wo-tag scale");
    }

    const maxR = Math.max(...known.map((p) => p.radius ?? 2), 1);
    known.forEach((p, i) => {
      const k = planetKind(p.radius), rad = Math.max(0.11, 0.42 * ((p.radius ?? 2) / Math.max(maxR, 4)) ** 0.6);
      const kind = k.id === "giant" ? 3 : k.id === "neptune" || k.id === "mini" ? 2 : 1;
      const temp = p.temp ?? (p.flux !== null ? 278 * p.flux ** 0.25 : -1);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(rad, 48, 24), new THREE.ShaderMaterial({ uniforms: { kind: { value: kind }, temp: { value: temp }, seed: { value: (p.name.length * 7.3 + i * 13.7) % 50 } }, vertexShader: VS, fragmentShader: PLANET_FS }));
      this.group.add(mesh);
      const phase = (0.13 + i * 0.382) % 1; // where each one is today isn't known precisely, so they start spread out
      this.ring(0, p.ecc, p.temperate ? 0x5fe08f : 0x3fd0e0, p.temperate ? 0.8 : 0.5, false, (x, y) => { const rr = Math.hypot(x, y) * p.au!, kk = this.scale(rr) / (Math.hypot(x, y) || 1e-9); return new THREE.Vector3(x * kk, 0, -y * kk); });
      const at = new THREE.Vector3();
      this.worlds.push({ planet: p, mesh, r: rad, phase, at, tag: this.tag(p.letter, at, "wo-tag planet") });
    });
    // the quickest planet goes round in about seven seconds
    const quick = Math.min(...known.map((p) => p.period ?? Infinity), Infinity);
    this.rate = Number.isFinite(quick) ? quick / 7 : 10;
    this.days = 0;
    this.layout();
    this.overview();
  }

  overview(seconds = 1.6): void {
    this.select(-1, false);
    const d = this.stage.fit(this.worlds.length === 1 ? 17 : 25);
    this.stage.flyTo(new THREE.Vector3(0.28, 0.5, 0.82).normalize().multiplyScalar(d), new THREE.Vector3(), seconds);
  }

  private layout(): void {
    for (const w of this.worlds) {
      this.place(w.planet, w.phase + (w.planet.period ? this.days / w.planet.period : 0), w.mesh.position);
      w.at.copy(w.mesh.position).add(new THREE.Vector3(0, w.r * 1.15, 0));
      w.mesh.rotation.y = this.days * 0.4 + w.phase * 6;
    }
  }

  private tick(dt: number): void {
    const sel = this.worlds[this.selected];
    // time waits while the camera flies to a planet, so it is there on arrival
    if (!(sel && this.stage.moving)) this.days += dt * this.rate * this.speed;
    if (sel) this.lastAt.copy(sel.mesh.position);
    this.layout();
    if (sel && !this.stage.moving) {
      // go round the star with it, so its sunlit side stays in view
      const now = sel.mesh.position, turn = Math.atan2(-now.z, now.x) - Math.atan2(-this.lastAt.z, this.lastAt.x);
      const c = this.stage.controls.target;
      this.stage.camera.position.sub(c).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(now);
      c.copy(now);
    }
    if (this.star) { (this.star.material as THREE.ShaderMaterial).uniforms.t.value += dt; this.star.rotation.y += dt * 0.03; }
    this.onTime();
  }

  select(i: number, fly = true): void {
    this.selected = i;
    this.worlds.forEach((w, k) => w.tag.el.classList.toggle("on", k === i));
    const w = this.worlds[i];
    // up close, the flat green band and the orbit lines would cut through the planet
    if (this.zone) this.zone.visible = !w;
    for (const l of this.lines) (l.material as THREE.LineBasicMaterial).opacity = l.userData.opacity * (w ? 0.22 : 1);
    for (const t of this.tags) if (!t.el.classList.contains("planet")) t.off = !!w;
    if (!w || !fly) return;
    // stand on the lit side, a little above, so the planet shows as more than half full; time waits meanwhile
    const p = w.mesh.position.clone(), out = p.clone().normalize(), side = new THREE.Vector3(-out.z, 0, out.x);
    const from = out.multiplyScalar(-0.62).add(side.multiplyScalar(0.75)).add(new THREE.Vector3(0, 0.32, 0)).normalize().multiplyScalar(this.stage.fit(w.r * 6.5));
    this.stage.flyTo(p.clone().add(from), p, 1.5);
  }

  pick(x: number, y: number, max = 24): number {
    let best = -1, bd = max;
    this.worlds.forEach((w, i) => {
      const q = this.stage.project(w.mesh.position);
      if (!q) return;
      const edge = this.stage.project(w.mesh.position.clone().add(new THREE.Vector3(0, w.r, 0)));
      const d = Math.max(0, Math.hypot(q.x - x, q.y - y) - (edge ? Math.abs(edge.y - q.y) : 0));
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  dispose(): void { this.clear(); this.stage.dispose(); }
}
