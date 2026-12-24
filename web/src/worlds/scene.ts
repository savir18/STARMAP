// A planetary system in 3D: the star in its real colour, planets on their measured orbits, and the band where water
// could stay liquid. Three views: orbits (sizes eased and wide gaps squeezed, so that everything can be seen), true
// distances (one scale for all of it: what is too small to see is a dot) and true sizes (side by side, the star too).
import * as THREE from "three";
import { Stage, type Tag } from "../three/stage";
import { habitableZone, keplerPosition, look, planetTitle, SOLAR_SYSTEM, starColour, type LookType, type Planet, type System } from "./data";

const NOISE = `float h(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const VS = "varying vec3 o; varying vec3 n; varying vec3 w; varying mat3 rot; void main(){ o=normalize(position); rot=mat3(modelMatrix); n=normalize(rot*normal); vec4 p=modelMatrix*vec4(position,1.0); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }";
const STAR_FS = `${NOISE} uniform vec3 col; uniform float t, fine; varying vec3 o; varying vec3 n; varying vec3 w; varying mat3 rot;
void main(){ vec3 q=o*6.0*fine; float f=fbm(q+vec3(0.0,t*0.05,t*0.03)+1.4*f3(q*0.7-t*0.02)); float g=ns(o*34.0*fine+vec3(t*0.12)); float mu=max(dot(normalize(n),normalize(cameraPosition-w)),0.0);
  float spot=smoothstep(0.31,0.20,f3(o*3.1*fine+4.0)); float fac=smoothstep(0.55,0.8,f);
  vec3 c=col*(0.50+0.72*f+0.16*g)*(0.34+0.78*pow(mu,0.5)); c=mix(c,c*0.35,spot*0.8); c+=col*fac*0.35*(1.2-mu); c+=vec3(1.0)*pow(mu,2.5)*0.14; gl_FragColor=vec4(c,1.0); }`;
const CORONA_FS = `${NOISE} uniform vec3 col; uniform float t, edge; varying vec2 p;
void main(){ float r=length(p); if(r>1.0) discard; float k=max(r-edge,0.0)/(1.0-edge); vec2 d=p/max(r,1e-3);
  float ray=f3(vec3(d*3.2,t*0.05+r*0.7))*0.75+ns(vec3(d*11.0,t*0.09-r*2.0))*0.35; float g=exp(-k*5.2)*0.95+exp(-k*2.0)*0.28*ray; g*=smoothstep(1.0,0.55,r)*smoothstep(edge*0.86,edge*1.01,r);
  gl_FragColor=vec4(mix(col,vec3(1.0),exp(-k*12.0)*0.5),g); }`;
/** Light round a star of any size, worked out from how close each line of sight passes to its edge. */
const HALO_FS = `uniform vec3 col, c; uniform float R; varying vec3 w; void main(){ vec3 d=normalize(w-cameraPosition), q=c-cameraPosition; float k=length(q-d*dot(q,d))-R; if(k<0.0) discard; gl_FragColor=vec4(mix(col,vec3(1.0),exp(-k*5.0)*0.5),exp(-k*2.6)*0.8+exp(-k*0.8)*0.16); }`;
// types: 0 lava, 1 rock, 2 desert, 3 ocean, 4 ice, 5 haze, 6 bands
const PLANET_FS = `${NOISE} uniform float kind, seed, t; uniform vec3 A, B, C; uniform vec4 lamp; uniform float fill; varying vec3 o; varying vec3 n; varying vec3 w; varying mat3 rot;
float height(vec3 q){ float f=fbm(q*2.6+seed); if(kind<2.5){ vec3 c=q*5.0+seed; float cr=0.0; for(int i=0;i<2;i++){ vec3 g=floor(c), r=fract(c)-0.5; float rad=0.18+0.24*h(g+3.0); float d=length(r+0.3*(vec3(h(g),h(g+1.7),h(g+5.1))-0.5)); cr+=(smoothstep(rad,rad*0.8,d)*-0.10+smoothstep(0.07,0.0,abs(d-rad))*0.06)/float(i+1); c=c*2.3+4.0; } f+=cr*(kind<0.5?0.4:1.0); } return f; }
void main(){ vec3 N=normalize(n), V=normalize(cameraPosition-w), L=lamp.w>0.5?normalize(lamp.xyz):normalize(-w); vec3 c, glow=vec3(0.0); float gloss=0.0, air=0.0; vec3 sky=B;
  if(kind<4.5){
    float f=height(o); vec3 e=vec3(0.012,0.0,0.0); vec3 grad=vec3(height(normalize(o+e.xyy))-f,height(normalize(o+e.yxy))-f,height(normalize(o+e.yyx))-f)/0.012; grad-=o*dot(grad,o);
    float bump=kind>2.5&&kind<3.5?0.05:0.11; vec3 M=normalize(N-rot*grad*bump); float g=f3(o*13.0+seed);
    if(kind<0.5){ c=mix(A,B,smoothstep(0.35,0.7,f)+0.2*g); float cr=smoothstep(0.055,0.0,abs(f3(o*4.2+seed+1.2*f)-0.46)); float pool=smoothstep(0.40,0.33,f); glow=C*(cr*0.95+pool)*(0.75+0.25*sin(t*0.7+f*30.0)); N=M; }
    else if(kind<2.5){ c=mix(A,B,smoothstep(0.32,0.68,f)); c=mix(c,C,smoothstep(0.62,0.8,g)*0.55); if(kind>1.5){ c=mix(c,vec3(0.93,0.92,0.9),smoothstep(0.86,0.93,abs(o.y)+0.10*(f-0.5))); air=0.35; } N=M; }
    else if(kind<3.5){ float land=smoothstep(0.505,0.53,f); vec3 sea=mix(A*0.55,A*1.5,smoothstep(0.38,0.505,f)); vec3 gr=mix(B,C,smoothstep(0.53,0.64,f+0.12*(g-0.5)-0.10*abs(o.y))); c=mix(sea,gr*(0.8+0.4*g),land); float ice=smoothstep(0.80,0.88,abs(o.y)+0.14*(f-0.5)); c=mix(c,vec3(0.93,0.96,0.98),ice);
      vec3 q=o*3.3+seed*1.7+vec3(t*0.006,0.0,t*0.004); float cl=smoothstep(0.50,0.74,fbm(q+1.1*f3(q*1.7))); gloss=(1.0-land)*(1.0-ice)*(1.0-cl); N=normalize(mix(M,N,max(cl,1.0-land))); c=mix(c,vec3(0.96),cl*0.88); air=1.0; sky=vec3(0.36,0.62,1.0); }
    else { c=mix(A,B,smoothstep(0.30,0.62,f)); float cr=smoothstep(0.030,0.0,abs(f3(o*5.0+seed+0.7*f)-0.47)); c=mix(c,C,cr*0.75); N=M; gloss=0.25; air=0.25; }
  } else {
    float s=kind>5.5?1.0:0.0; vec3 q=vec3(o.x,o.y*mix(1.6,3.4,s),o.z); float warp=fbm(q*2.2+seed+vec3(t*0.012,0.0,0.0)); float lat=o.y*mix(5.0,11.0,s)+(warp-0.5)*mix(1.4,1.9,s); float b=0.5+0.5*sin(lat*2.0+seed), d=0.5+0.5*sin(lat*5.3+seed*2.0);
    float fine=f3(vec3(o.x*5.0,o.y*26.0,o.z*5.0)+warp*3.0+seed); c=mix(A,B,mix(0.35+0.35*b,0.75*b+0.25*d,s)); c*=0.86+0.28*fine*s+0.14*(1.0-s); c=mix(c,C,smoothstep(0.72,0.95,d)*(0.25+0.3*s));
    if(s>0.5){ vec3 sp=normalize(vec3(cos(seed),-0.36,sin(seed))); vec3 dd=o-sp; dd.y*=1.9; float r=length(dd); float sw=sin(r*46.0-atan(dd.y,dot(dd,vec3(-sp.z,0.0,sp.x)))*2.0-t*0.25); float m=smoothstep(0.24,0.17,r); c=mix(c,C*(0.95+0.22*sw),m*0.85); c=mix(c,B,smoothstep(0.03,0.0,abs(r-0.235))*0.5); }
    c=mix(c,C*0.8,smoothstep(0.78,1.0,abs(o.y))*0.45); air=1.0; sky=mix(B,vec3(1.0),0.15); }
  float d=dot(N,L), dg=dot(normalize(n),L); float day=smoothstep(-0.10,0.22,dg); float light=day*(0.16+1.02*max(d,0.0));
  vec3 H=normalize(L+V); float spec=pow(max(dot(normalize(n),H),0.0),60.0)*gloss*day; float mu=max(dot(normalize(n),V),0.0); float rim=pow(1.0-mu,2.6);
  vec3 dusk=vec3(1.0,0.42,0.16)*exp(-pow((dg-0.03)/0.10,2.0))*0.16*air; vec3 back=c*(0.02+fill*(0.35+0.65*mu)*(1.0-day))+vec3(0.006,0.010,0.018)*rim*3.0;
  gl_FragColor=vec4(c*light+back+glow*(1.0-0.55*light)+vec3(1.0,0.95,0.85)*spec*0.8+dusk*c*2.0+sky*rim*air*day*0.55,1.0); }`;
const AIR_FS = `uniform vec3 A; uniform vec4 lamp; varying vec3 o; varying vec3 n; varying vec3 w; varying mat3 rot; void main(){ vec3 N=normalize(n), V=normalize(cameraPosition-w), L=lamp.w>0.5?normalize(lamp.xyz):normalize(-w); float e=max(dot(-N,V),0.0); gl_FragColor=vec4(A,pow(e*2.4,2.6)*smoothstep(-0.25,0.5,dot(N,L))*0.75); }`;
const RING_VS = "varying float r; varying vec3 w, c; void main(){ r=length(position.xy); vec4 p=modelMatrix*vec4(position,1.0); w=p.xyz; c=(modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*p; }";
const RING_FS = `${NOISE} uniform vec3 A; uniform vec4 lamp; uniform float r0, r1, body; varying float r; varying vec3 w, c;
void main(){ float u=(r-r0)/(r1-r0); if(u<0.0||u>1.0) discard; float b=0.45+0.35*ns(vec3(u*26.0,1.0,2.0))+0.28*ns(vec3(u*90.0,3.0,1.0)); b*=1.0-0.92*smoothstep(0.016,0.0,abs(u-0.70)-0.018); b*=smoothstep(0.0,0.10,u)*smoothstep(1.0,0.96,u);
  vec3 L=lamp.w>0.5?normalize(lamp.xyz):normalize(-w); vec3 d=w-c; float along=dot(d,L); float sh=along<0.0&&length(d-along*L)<body?0.12:1.0; gl_FragColor=vec4(A*(0.55+0.6*b)*sh,b*0.92); }`;
const TYPE: Record<LookType, number> = { lava: 0, rock: 1, desert: 2, ocean: 3, ice: 4, haze: 5, bands: 6 };
/** Colours are chosen by eye on screen, so they go to the shaders as they are. */
const rgb = (hex: string) => new THREE.Vector3(...[1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as [number, number, number]);

const SOLAR: [string, number][] = [["Mercury", 0.387], ["Venus", 0.723], ["Earth", 1], ["Mars", 1.524], ["Jupiter", 5.203], ["Saturn", 9.58], ["Neptune", 30.1]];
export interface World { planet: Planet; mesh: THREE.Mesh; r: number; phase: number; tag: Tag; at: THREE.Vector3; trail: THREE.ShaderMaterial | null }
export type Mode = "orbits" | "real" | "sizes";
/** The Sun's and Earth's radius in au, and the Sun's in Earths. */
export const SUN_AU = 0.00465047, EARTH_AU = 4.26352e-5, SUN_EARTHS = 109.076;
/** How wide a planet is drawn among the orbits: closer to the truth than equal dots, but with the smallest still visible. */
export const easedSize = (radius: number, largest: number): number => Math.max(0.06, 0.5 * (radius / Math.max(largest, 4)) ** 0.7);
export const easedStar = (srad: number | null): number => Math.min(1.5, 0.45 + 0.65 * Math.sqrt(srad ?? 1));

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
  mode: Mode = "orbits";
  onTime: () => void = () => {};
  private time = { value: 0 };
  private lamp = { value: new THREE.Vector4(0, 0, 0, 0) };
  /** A little light on the night side in the overview, so no planet is a black dot. */
  private fill = { value: 0 };
  private corona: THREE.Mesh | null = null;
  private starR = 1;
  private home: { mesh: THREE.Mesh; tag: Tag; r: number } | null = null; // Earth, for size
  private span = 10;
  private group = new THREE.Group();
  private star: THREE.Mesh | null = null;
  private tags: Tag[] = [];
  private scale: (au: number) => number = (a) => a;
  private lastAt = new THREE.Vector3();
  private zone: THREE.Mesh | null = null;
  private lines: THREE.Line[] = [];

  constructor(canvas: HTMLCanvasElement, host: HTMLElement, private tagHost: HTMLElement) {
    this.stage = new Stage(canvas, host);
    this.stage.controls.minDistance = 0.3; this.stage.controls.maxDistance = 90;
    this.stage.scene.add(this.group);
    this.stage.onFrame = (dt) => this.tick(dt);
  }

  private tag(text: string, at: THREE.Vector3, cls: string): Tag {
    const el = document.createElement("span");
    el.className = cls; el.textContent = text;
    this.tagHost.append(el);
    const t: Tag = { el, at, centred: /planet|size/.test(cls) };
    this.tags.push(t); this.stage.tags.push(t);
    return t;
  }

  clear(): void {
    for (const t of this.tags) { t.el.remove(); this.stage.tags.splice(this.stage.tags.indexOf(t), 1); }
    this.zone = null; this.lines = []; this.corona = null; this.home = null; this.star = null;
    this.tags = []; this.worlds = []; this.selected = -1;
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); (m.material as THREE.Material | undefined)?.dispose?.(); });
    this.group.clear();
  }

  /** A plain dashed circle: one of our own planets' orbits, for scale. */
  private ring(r: number): void {
    const pts = Array.from({ length: 241 }, (_, i) => new THREE.Vector3(Math.cos((i / 120) * Math.PI) * r, 0, -Math.sin((i / 120) * Math.PI) * r));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x8fa5b3, transparent: true, opacity: 0.4, dashSize: 0.16, gapSize: 0.14, depthWrite: false }));
    line.computeLineDistances(); line.userData.opacity = 0.4;
    this.lines.push(line); this.group.add(line);
  }
  /** A planet's orbit as a thin ribbon, bright just behind the planet and fading round to where it is going. */
  private orbit(p: Planet, colour: THREE.Vector3): THREE.ShaderMaterial {
    const N = 300, pos = new Float32Array((N + 1) * 6), side = new Float32Array((N + 1) * 6), at = new Float32Array((N + 1) * 2), idx: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i <= N; i++) {
      this.place(p, i / N, a); this.place(p, (i + 0.5) / N, b).sub(a).normalize();
      for (let k = 0; k < 2; k++) { pos.set([a.x, a.y, a.z], 6 * i + 3 * k); const q = k ? 1 : -1; side.set([b.z * q, 0, -b.x * q], 6 * i + 3 * k); at[2 * i + k] = i / N; }
      if (i < N) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("side", new THREE.BufferAttribute(side, 3)); g.setAttribute("at", new THREE.BufferAttribute(at, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ uniforms: { col: { value: colour }, now: { value: 0 }, dim: { value: 1 }, px: { value: 0.0016 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: "attribute vec3 side; attribute float at; uniform float now, px; varying float f; varying float e; void main(){ f=1.0-fract(now-at+1.0); float z=max(-(viewMatrix*vec4(position,1.0)).z,0.1); float w=z*px*(0.75+1.5*pow(f,6.0)); e=0.0; gl_Position=projectionMatrix*viewMatrix*vec4(position+side*w,1.0); }",
      fragmentShader: "uniform vec3 col; uniform float dim; varying float f; void main(){ gl_FragColor=vec4(mix(col,vec3(1.0),pow(f,9.0)*0.35),(0.20+0.75*pow(f,3.0))*dim); }" });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1;
    this.group.add(mesh);
    return m;
  }
  private planetMesh(p: Planet, r: number): THREE.Mesh {
    const l = look(p), u = { kind: { value: TYPE[l.type] }, seed: { value: l.seed }, t: this.time, A: { value: rgb(l.colours[0]) }, B: { value: rgb(l.colours[1]) }, C: { value: rgb(l.colours[2]) }, lamp: this.lamp, fill: this.fill };
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 40), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: PLANET_FS }));
    if (["ocean", "haze", "bands"].includes(l.type)) {
      const sky = l.type === "ocean" ? new THREE.Vector3(0.36, 0.62, 1) : rgb(l.colours[1]);
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 48, 28), new THREE.ShaderMaterial({ uniforms: { A: { value: sky }, lamp: this.lamp }, vertexShader: VS, fragmentShader: AIR_FS, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    }
    if (l.ring) {
      const [a, b, c] = l.ring;
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * a, r * b, 160, 1), new THREE.ShaderMaterial({ uniforms: { A: { value: rgb(c) }, lamp: this.lamp, r0: { value: r * a }, r1: { value: r * b }, body: { value: r } }, vertexShader: RING_VS, fragmentShader: RING_FS, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      mesh.add(ring);
      mesh.rotation.z = 0.46; // Saturn's real tilt
    }
    return mesh;
  }

  /** Where a planet is, in the scene (squeezed or not, the direction is always right). */
  private place(p: Planet, turns: number, out = new THREE.Vector3()): THREE.Vector3 {
    const [x, y] = keplerPosition(p.au!, p.ecc, turns), r = Math.hypot(x, y) || 1e-9, k = this.scale(r) / r;
    return out.set(x * k, 0, -y * k);
  }

  show(s: System, mode: Mode = this.mode): void {
    this.clear();
    this.mode = mode; this.days = 0; this.squeezed = false;
    const [r, g, b] = starColour(s.teff);
    if (mode === "sizes") this.buildSizes(s, new THREE.Vector3(r, g, b)); else this.buildOrbits(s, new THREE.Vector3(r, g, b), mode === "real");
    // the quickest planet goes round in about nine seconds; side by side, they simply turn
    const quick = Math.min(...this.worlds.map((w) => w.planet.period ?? Infinity), Infinity);
    this.rate = Number.isFinite(quick) ? quick / 9 : 10;
    this.layout();
    this.overview();
  }

  private addStar(col: THREE.Vector3, R: number, at: THREE.Vector3): void {
    const glow = 3.4; this.starR = R;
    this.star = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 48), new THREE.ShaderMaterial({ uniforms: { col: { value: col }, t: this.time, fine: { value: 1 } }, vertexShader: VS, fragmentShader: STAR_FS }));
    this.star.position.copy(at);
    this.group.add(this.star);
    this.corona = new THREE.Mesh(new THREE.PlaneGeometry(R * 2 * glow, R * 2 * glow), new THREE.ShaderMaterial({ uniforms: { col: { value: col }, t: this.time, edge: { value: 1 / glow } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 p; void main(){ p=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }", fragmentShader: CORONA_FS }));
    this.corona.position.copy(at);
    this.group.add(this.corona);
  }

  /** Every planet at its true size next to the others, lit from the star's side, with Earth to compare. */
  private buildSizes(s: System, col: THREE.Vector3): void {
    this.lamp.value.set(-0.72, 0.30, 0.62, 1);
    const list = [...s.planets], size = (p: Planet) => p.radius ?? 1.5, most = Math.max(...list.map(size), 1);
    const k = 1.9 / most, rad = (p: Planet) => size(p) * k, wide = (p: Planet) => rad(p) * (look(p).ring ? 2.1 : 1);
    const gap = Math.max(0.42, 1.5 / Math.sqrt(list.length + 1));
    const shown = s === SOLAR_SYSTEM ? [] : [SOLAR_SYSTEM.planets[2]];
    // on a tall screen the row is broken in two, so the planets can be twice as big
    const all = [...list, ...shown], rows: Planet[][] = this.stage.camera.aspect < 0.8 && all.length > 4 ? [all.slice(0, Math.ceil(all.length / 2)), all.slice(Math.ceil(all.length / 2))] : [all];
    const tall = rows.map((row) => Math.max(...row.map(rad))), offsets = rows.length === 2 ? [tall[1] + 0.55, -tall[0] - 0.35] : [0];
    this.span = 0;
    rows.forEach((row, ri) => {
      const at0 = this.tags.length, made: THREE.Mesh[] = [];
      let x = 0;
      for (const p of row) {
        const R = rad(p), W = Math.max(wide(p), rows.length === 2 ? 0.62 : 0.36), home = shown.includes(p);
        if (home) x += gap * 0.6;
        x += W;
        const mesh = this.planetMesh(p, R), at = new THREE.Vector3(x, offsets[ri] - R - 0.1, 0);
        mesh.position.set(x, offsets[ri], 0); x += W + gap;
        this.group.add(mesh); made.push(mesh);
        if (home) this.home = { mesh, r: R, tag: this.tag("Earth, for size", at, "wo-tag size home") };
        else this.worlds.push({ planet: p, mesh, r: R, phase: 0, at, trail: null, tag: this.tag(planetTitle(p), at, "wo-tag size") });
      }
      const span = x - gap;
      for (const m of made) m.position.x -= span / 2;
      for (const t of this.tags.slice(at0)) t.at.x -= span / 2;
      this.span = Math.max(this.span, span);
    });
    // the star at the same scale, so only its edge fits. It is placed where that edge, as the camera sees it, ends just left of the row
    const R = s.srad ? s.srad * SUN_EARTHS * k : 7, X = this.span / 2 + 0.6, C = this.away(), len = Math.hypot(X, C), at = new THREE.Vector3(-X - (R * C) / len, 0, (R * X) / len);
    this.starR = R;
    this.star = new THREE.Mesh(new THREE.SphereGeometry(R, 360, 180), new THREE.ShaderMaterial({ uniforms: { col: { value: col }, t: this.time, fine: { value: Math.max(1, R / 5) } }, vertexShader: VS, fragmentShader: STAR_FS }));
    this.star.position.copy(at); this.group.add(this.star);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShaderMaterial({ uniforms: { col: { value: col }, c: { value: at }, R: { value: R } }, vertexShader: VS, fragmentShader: HALO_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.set(-X, 0, -3); this.group.add(halo);
  }

  /** How far the camera stands to see the whole row, in the part of the screen the panel leaves free. */
  private away(): number {
    const free = this.stage.width < 700 ? 1 : Math.max(0.4, (this.stage.width - 340) / this.stage.width), fov = (this.stage.camera.fov * Math.PI) / 360;
    return Math.max(7.5, (this.span + 2.1) / 2 / (Math.tan(fov) * this.stage.camera.aspect * free));
  }

  private buildOrbits(s: System, col: THREE.Vector3, real: boolean): void {
    this.lamp.value.set(0, 0, 0, 0);
    const known = s.planets.filter((p) => p.au !== null && p.au > 0);
    const outer = Math.max(...known.map((p) => p.au! * (1 + p.ecc)), 1e-4), inner = Math.min(...known.map((p) => p.au! * (1 - p.ecc)), outer);
    this.squeezed = !real && known.length > 1 && outer / inner > 14;
    // leave room for the star in the middle
    const R = easedStar(s.srad), room = R + 0.75;
    this.scale = this.squeezed ? (a) => room + (OUT - room) * (a / outer) ** (outer / inner > 60 ? 0.36 : 0.5) : (a) => (known.length > 1 && (inner / outer) * OUT < room ? room * 0.9 + (OUT - room * 0.9) * (a / outer) : (a / outer) * OUT);
    if (known.length === 1) this.scale = (a) => (a / outer) * OUT * 0.62;
    if (real) this.scale = (a) => (a / outer) * OUT * (known.length === 1 ? 0.62 : 1);
    this.addStar(col, real ? this.scale((s.srad ?? 1) * SUN_AU) : R, new THREE.Vector3());

    // the band where liquid water is possible, soft at both edges
    if (s.lum) {
      const [a0, a1] = habitableZone(s.lum), r0 = this.scale(a0), r1 = Math.min(this.scale(a1), OUT * 2.4);
      if (r0 < OUT * 1.7) {
        const z = new THREE.Mesh(new THREE.RingGeometry(r0 * 0.93, r1 * 1.05, 200, 1), new THREE.ShaderMaterial({ uniforms: { a: { value: r0 }, b: { value: r1 } }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
          vertexShader: "varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
          fragmentShader: "uniform float a,b; varying vec2 p; void main(){ float r=length(p); float k=smoothstep(a*0.93,a*1.03,r)*smoothstep(b*1.05,b*0.94,r); float line=smoothstep(0.05,0.0,abs(r-a))+smoothstep(0.05,0.0,abs(r-b)); vec3 c=mix(vec3(0.62,0.86,0.36),vec3(0.20,0.72,0.66),clamp((r-a)/(b-a),0.0,1.0)); gl_FragColor=vec4(c,k*0.15+line*0.10); }" }));
        z.rotation.x = -Math.PI / 2; z.renderOrder = -2;
        this.group.add(z); this.zone = z;
        this.tag("Liquid water possible", new THREE.Vector3(0, 0, Math.min((r0 + r1) / 2, r0 * 1.25, OUT * 1.2)), "wo-tag zone");
      }
    }
    // one of our own planets' orbits, dashed, for scale
    if (s !== SOLAR_SYSTEM) {
      const near = SOLAR.filter(([, a]) => a < outer * 1.5 && a > outer * 0.12).pop();
      if (near) { this.ring(this.scale(near[1])); this.tag(`${near[0]}'s orbit, for scale`, new THREE.Vector3(this.scale(near[1]) * 0.76, 0, this.scale(near[1]) * 0.65), "wo-tag scale"); }
    }
    const maxR = Math.max(...known.map((p) => p.radius ?? 2), 1);
    known.forEach((p, i) => {
      const r = real ? this.scale((p.radius ?? 2) * EARTH_AU) : easedSize(p.radius ?? 2, maxR), mesh = this.planetMesh(p, r);
      this.group.add(mesh);
      const l = look(p), at = new THREE.Vector3(), c = rgb(l.type === "lava" ? l.colours[2] : l.colours[1]).lerp(new THREE.Vector3(1, 1, 1), 0.15);
      // where each one is today isn't known precisely, so they start spread out
      this.worlds.push({ planet: p, mesh, r, phase: (0.13 + i * 0.382) % 1, at, trail: this.orbit(p, p.temperate ? new THREE.Vector3(0.42, 0.93, 0.6) : c), tag: this.tag(planetTitle(p), at, "wo-tag planet") });
    });
  }

  overview(seconds = 1.6): void {
    this.select(-1, false);
    if (this.mode === "sizes") {
      this.stage.flyTo(new THREE.Vector3(0, 0.10, 1).normalize().multiplyScalar(this.away()), new THREE.Vector3(), seconds);
      return;
    }
    const d = this.stage.fit(this.worlds.length === 1 ? 17 : 25);
    this.stage.flyTo(new THREE.Vector3(0.28, 0.5, 0.82).normalize().multiplyScalar(d), new THREE.Vector3(), seconds);
  }

  private layout(): void {
    const turn = this.time.value * 0.10;
    if (this.home) this.home.mesh.rotation.y = turn;
    for (const w of this.worlds) {
      w.mesh.rotation.y = turn + w.phase * 6;
      if (this.mode === "sizes") continue;
      const turns = w.phase + (w.planet.period ? this.days / w.planet.period : 0);
      this.place(w.planet, turns, w.mesh.position);
      w.at.copy(w.mesh.position).add(new THREE.Vector3(0, w.r * w.mesh.scale.x * 1.15, 0));
      if (w.trail) w.trail.uniforms.now.value = ((turns % 1) + 1) % 1;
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
      const now = sel.mesh.position, turn = this.mode === "sizes" ? 0 : Math.atan2(-now.z, now.x) - Math.atan2(-this.lastAt.z, this.lastAt.x);
      const c = this.stage.controls.target;
      this.stage.camera.position.sub(c).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(now);
      c.copy(now);
    }
    this.time.value += dt;
    if (this.star) this.star.rotation.y += dt * 0.03;
    this.corona?.quaternion.copy(this.stage.camera.quaternion);
    if (this.mode === "real") this.dots();
    this.onTime();
  }

  /** At true scale nearly everything is too small to see: it is drawn as a dot until you come close enough. */
  private dots(): void {
    const cam = this.stage.camera, unit = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, this.stage.height), least = (m: THREE.Mesh, r: number, px: number) => m.scale.setScalar(Math.max(1, (px * unit * cam.position.distanceTo(m.position)) / r));
    if (this.star) { least(this.star, this.starR, 5); this.corona?.scale.copy(this.star.scale); }
    for (const w of this.worlds) least(w.mesh, w.r, 3);
    if (this.selected >= 0) return;
    const sun = this.stage.project(new THREE.Vector3()), band = this.tags.find((t) => t.el.classList.contains("zone")), edge = band && this.stage.project(band.at);
    if (band) band.off = !sun || !edge || Math.hypot(edge.x - sun.x, edge.y - sun.y) < 48;
    // names that would sit on top of each other wait until there is room, the farthest planets first
    const taken: { x: number; y: number }[] = [];
    for (const w of [...this.worlds].reverse()) { const q = this.stage.project(w.at); w.tag.off = !q || taken.some((o) => Math.abs(o.x - q.x) < 62 && Math.abs(o.y - q.y) < 17); if (q && !w.tag.off) taken.push(q); }
  }

  select(i: number, fly = true): void {
    this.selected = i;
    this.worlds.forEach((w, k) => w.tag.el.classList.toggle("on", k === i));
    const w = this.worlds[i];
    // up close, the flat green band and the orbit lines would cut through the planet
    if (this.zone) this.zone.visible = !w;
    this.fill.value = w || this.mode === "sizes" ? 0.03 : 0.42;
    for (const q of this.worlds) if (q.trail) q.trail.uniforms.dim.value = w ? 0.25 : 1;
    for (const l of this.lines) (l.material as THREE.LineBasicMaterial).opacity = l.userData.opacity * (w ? 0.22 : 1);
    for (const t of this.tags) if (!t.el.classList.contains("planet") && !t.el.classList.contains("size")) t.off = !!w;
    if (!w || !fly) return;
    if (this.mode === "sizes") { this.stage.flyTo(w.mesh.position.clone().add(new THREE.Vector3(-w.r * 0.8, w.r * 0.7, this.stage.fit(w.r * (look(w.planet).ring ? 9 : 5.8)))), w.mesh.position.clone(), 1.3); return; }
    if (this.mode === "real") { this.stage.flyTo(w.mesh.position.clone().add(new THREE.Vector3(0.9, 1.6, 2.6)), w.mesh.position.clone(), 1.5); return; }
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
