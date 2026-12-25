// Full VR for headsets with a browser (Meta Quest, Pico and others) through WebXR: a dome of the real sky over
// your place. Point at a star to see its name; the thumbstick moves time. A menu at waist height has guided tours and
// the star room, where the nearest stars float in front of you as a model you can walk round.
// Loaded only when a headset is there and the person presses the button.
import * as THREE from "three";
import { VrGuide, type GuideStop } from "./vrguide";

export interface XrStar { dir: [number, number, number]; name: string; note: string; mag: number }
export type XrStop = GuideStop & { dir: [number, number, number]; picture?: string | null };
export interface XrBody extends XrStar { colour: string; size: number }
export interface XrOptions {
  /** Equatorial unit vectors, magnitudes and colours of every star to draw. */
  stars: { dir: Float32Array; mag: Float32Array; rgb: Uint32Array };
  named: XrStar[];
  lines: Float32Array;                        // pairs of equatorial unit vectors
  /** `from`, `count`: the figure's points within `lines`. */
  constellations: { name: string; dir: [number, number, number]; from: number; count: number }[];
  tours: { title: string; stops: XrStop[] }[];
  say: (text: string, onEnd?: () => void) => void;
  hush: () => void;
  /** Milky Way glow: brightness by right ascension (across) and declination (down). */
  glow: { width: number; height: number; px: Uint8Array } | null;
  /** The Milky Way in colour, when it has loaded: used instead of the glow. */
  sky?: ImageBitmap | null;
  /** How high the hills stand, in degrees, for each degree of the horizon from north round by east. */
  hills?: number[];
  /** The nearest stars, in parsecs from the Sun, for the star room. */
  near: () => Promise<{ xyz: [number, number, number]; rgb: number; absmag: number; name: string }[]>;
  /** Rows of the matrix from equatorial to (north, east, up) at a moment. */
  toHorizon: (d: Date) => number[];
  bodies: (d: Date) => XrBody[];
  start: Date;
  place: string;
  locale: string;
  onEnd: () => void;
}
export interface XrHandle { end: () => void; act: (id: string) => void; state: () => Record<string, unknown> }

type Xr = { isSessionSupported(m: string): Promise<boolean>; requestSession(m: string, o?: object): Promise<XRSession> };
const xr = (): Xr | undefined => (navigator as unknown as { xr?: Xr }).xr;
export async function headsetReady(): Promise<boolean> { try { return !!(await xr()?.isSessionSupported("immersive-vr")); } catch { return false; } }

const R = 60; // the dome, in metres
/** The matrix that turns equatorial directions into the room's axes (x east, y up, z south). */
export function skyMatrix(h: number[]): THREE.Matrix4 {
  const [n, e, u] = [h.slice(0, 3), h.slice(3, 6), h.slice(6, 9)];
  return new THREE.Matrix4().set(e[0], e[1], e[2], 0, u[0], u[1], u[2], 0, -n[0], -n[1], -n[2], 0, 0, 0, 0, 1);
}
/** The thing nearest to where the person points, within `max` degrees; bright ones are easier to hit. */
export function nearestTo(dir: THREE.Vector3, list: { v: THREE.Vector3; mag: number }[], max = 4): number {
  let best = -1, score = max;
  list.forEach((s, i) => { const a = (Math.acos(Math.min(1, Math.max(-1, dir.dot(s.v)))) * 180) / Math.PI + Math.max(0, s.mag) * 0.25; if (a < score) { score = a; best = i; } });
  return best;
}

function textSprite(lines: { text: string; size: number; colour: string; weight?: number }[], height: number, box = false): THREE.Sprite {
  const c = document.createElement("canvas"), x = c.getContext("2d")!, pad = box ? 26 : 6;
  const font = (l: (typeof lines)[number]) => `${l.weight ?? 500} ${l.size}px 'Geist Variable', system-ui, sans-serif`;
  let w = 0, h = pad * 2;
  for (const l of lines) { x.font = font(l); w = Math.max(w, x.measureText(l.text).width); h += l.size * 1.35; }
  c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(h);
  if (box) { x.fillStyle = "rgba(4,9,14,.86)"; x.strokeStyle = "#f2b33d"; x.lineWidth = 3; x.beginPath(); x.roundRect(2, 2, c.width - 4, c.height - 4, 10); x.fill(); x.stroke(); }
  let y = pad;
  for (const l of lines) { x.font = font(l); x.fillStyle = l.colour; x.fillText(l.text, pad, y + l.size); y += l.size * 1.35; }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false }));
  s.scale.set((height * c.width) / c.height, height, 1);
  return s;
}

/** Breaks text into lines of about `n` letters. */
export function wrapText(t: string, n: number): string[] {
  const out: string[] = []; let cur = "";
  for (const w of t.split(" ")) { if (cur && cur.length + w.length + 1 > n) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; }
  return cur ? [...out, cur] : out;
}
/** Where to put the arrow towards something out of view, and how far to turn it. `right`, `up`, `fwd`: the head's axes. */
export function arrowTo(target: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, fwd: THREE.Vector3): { dir: THREE.Vector3; turn: number } {
  const x = target.dot(right), y = target.dot(up), n = Math.hypot(x, y) || 1, a = (17 * Math.PI) / 180;
  const dir = fwd.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, (Math.sin(a) * x) / n).addScaledVector(up, (Math.sin(a) * y) / n);
  return { dir, turn: Math.atan2(y, x) };
}
const drop = (o: THREE.Object3D | null) => { if (!o) return; const m = (o as THREE.Mesh).material as THREE.SpriteMaterial | undefined; m?.map?.dispose(); m?.dispose(); (o as THREE.Mesh).geometry?.dispose?.(); o.removeFromParent(); };
/** A picture drawn on a small canvas, as a texture. */
function picture(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const ROOM = 0.16; // metres per parsec in the star room (about 5 cm for each light-year)

export async function startHeadset(o: XrOptions): Promise<XrHandle> {
  const session = await xr()!.requestSession("immersive-vr", { optionalFeatures: ["local-floor"] });
  const canvas = document.createElement("canvas");
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
  gl.xr.enabled = true;
  gl.xr.setReferenceSpaceType("local-floor");
  gl.setClearColor(0x03050b, 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
  const sky = new THREE.Group(); sky.matrixAutoUpdate = false;
  const dome = new THREE.Group(); dome.position.y = 1.5; dome.add(sky); scene.add(dome);

  // stars
  const n = o.stars.mag.length, pos = new Float32Array(3 * n), col = new Float32Array(3 * n), size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[3 * i + k] = o.stars.dir[3 * i + k] * R; col[3 * i + k] = ((o.stars.rgb[i] >> (16 - 8 * k)) & 255) / 255; }
    const b = 6.6 - o.stars.mag[i];
    size[i] = 1.6 + 1.15 * Math.max(0, b);
    const dim = Math.min(1, 0.22 + 0.17 * b);
    for (let k = 0; k < 3; k++) col[3 * i + k] *= dim;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("tint", new THREE.BufferAttribute(col, 3)); g.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const starMat = new THREE.ShaderMaterial({ uniforms: { px: { value: 1.4 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec3 tint; attribute float size; uniform float px; varying vec3 c; void main(){ vec4 w=modelMatrix*vec4(position,1.0); c=tint*smoothstep(-0.5,2.5,w.y-1.5); gl_Position=projectionMatrix*viewMatrix*w; gl_PointSize=size*px; }",
    fragmentShader: "varying vec3 c; void main(){ float d=length(gl_PointCoord-0.5)*2.0; gl_FragColor=vec4(c,exp(-d*d*4.0)*(1.0-smoothstep(0.8,1.0,d))); }" });
  const stars = new THREE.Points(g, starMat); stars.frustumCulled = false; sky.add(stars);
  // constellation lines and names
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(o.lines.map((v) => v * R * 0.99) as Float32Array<ArrayBuffer>, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x3fd0e0, transparent: true, opacity: 0.32, depthWrite: false })); lines.frustumCulled = false; sky.add(lines);
  const names = new THREE.Group(); sky.add(names);
  // the figure you point into lights up
  const lit = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd257, transparent: true, opacity: 0.9, depthWrite: false })); lit.frustumCulled = false; lit.visible = false; sky.add(lit);
  let litAt = -1;
  const light = (i: number) => {
    if (i === litAt) return;
    litAt = i; lit.visible = i >= 0;
    if (i >= 0) { const c = o.constellations[i]; lit.geometry.dispose(); lit.geometry = new THREE.BufferGeometry(); lit.geometry.setAttribute("position", new THREE.BufferAttribute(o.lines.slice(3 * c.from, 3 * (c.from + c.count)).map((v) => v * R * 0.985) as Float32Array<ArrayBuffer>, 3)); }
  };
  // the Milky Way
  if (o.sky) {
    const tex = new THREE.Texture(o.sky as unknown as HTMLImageElement); tex.flipY = false; tex.wrapS = THREE.RepeatWrapping; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 96, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: tex } },
      vertexShader: "varying vec3 d; varying float h; void main(){ d=position; vec4 w=modelMatrix*vec4(position,1.0); h=w.y-1.5; gl_Position=projectionMatrix*viewMatrix*w; }",
      fragmentShader: "varying vec3 d; varying float h; uniform sampler2D map; void main(){ vec3 s=normalize(d); float a=atan(s.y,s.x)/6.2831853; vec3 t=texture2D(map,vec2(fract(a+1.0),(1.5707963-asin(clamp(s.z,-1.0,1.0)))/3.1415927)).rgb; gl_FragColor=vec4(pow(t,vec3(1.6))*0.6*smoothstep(-0.5,14.0,h),1.0); }" }));
    m.frustumCulled = false; m.renderOrder = -1; sky.add(m);
  } else if (o.glow) {
    const tex = new THREE.DataTexture(o.glow.px, o.glow.width, o.glow.height, THREE.RedFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: tex } },
      vertexShader: "varying vec3 d; varying float h; void main(){ d=position; vec4 w=modelMatrix*vec4(position,1.0); h=w.y-1.5; gl_Position=projectionMatrix*viewMatrix*w; }",
      fragmentShader: "varying vec3 d; varying float h; uniform sampler2D map; void main(){ vec3 s=normalize(d); float a=atan(s.y,s.x)/6.2831853; float g=texture2D(map,vec2(fract(a+1.0),(1.5707963-asin(clamp(s.z,-1.0,1.0)))/3.1415927)).r; gl_FragColor=vec4(vec3(0.72,0.8,1.0)*pow(g,1.8)*0.2*smoothstep(-0.5,6.0,h),1.0); }" }));
    m.frustumCulled = false; m.renderOrder = -1; sky.add(m);
  }
  for (const c of o.constellations) { const s = textSprite([{ text: c.name, size: 44, colour: "#8fb4c4" }], 1.5); s.position.set(...c.dir).multiplyScalar(R * 0.97); names.add(s); }
  // the Sun, Moon and planets, on their own so they can move with time
  const planets = new THREE.Group(); sky.add(planets);
  let bodies: XrBody[] = [];
  const setBodies = (d: Date) => {
    planets.children.slice().forEach((c) => { const s = c as THREE.Sprite; s.material.map?.dispose(); s.material.dispose(); planets.remove(c); });
    bodies = o.bodies(d);
    for (const b of bodies) {
      const c = document.createElement("canvas"); c.width = c.height = 64;
      const x = c.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, b.colour); gr.addColorStop(0.42, b.colour); gr.addColorStop(0.55, `${b.colour}55`); gr.addColorStop(1, `${b.colour}00`);
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); s.scale.setScalar(b.size); s.position.set(...b.dir).multiplyScalar(R * 0.96); planets.add(s);
      const t = textSprite([{ text: b.name, size: 40, colour: "#ffd257" }], 1.25); t.center.set(-0.12, 0.5); t.position.copy(s.position); planets.add(t);
    }
  };
  // the ground, with the compass points
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R * 1.05, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    vertexShader: "varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "varying vec2 p; void main(){ float r=length(p); float ring=smoothstep(0.05,0.0,abs(r-3.0))+smoothstep(0.08,0.0,abs(r-12.0)); vec3 c=vec3(0.012,0.022,0.030)+vec3(0.05,0.16,0.18)*ring*0.5; gl_FragColor=vec4(c,0.93); }" }));
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = 5; scene.add(ground);
  if (o.hills) { // hills all round, so there is a horizon to stand in
    const p: number[] = [], idx: number[] = [], D2 = Math.PI / 180;
    o.hills.forEach((h, a) => { const x = Math.sin(a * D2) * R, z = -Math.cos(a * D2) * R; p.push(x, -4, z, x, 1.5 + Math.tan(h * D2) * R, z); if (a) idx.push(2 * a - 2, 2 * a - 1, 2 * a, 2 * a - 1, 2 * a + 1, 2 * a); });
    const g2 = new THREE.BufferGeometry(); g2.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g2.setIndex(idx);
    const hills = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ color: 0x060b11, side: THREE.DoubleSide, transparent: true, opacity: 0.94, depthWrite: false })); hills.frustumCulled = false; hills.renderOrder = 4; ground.add(hills); hills.rotation.x = Math.PI / 2;
  }
  const compass = new THREE.Group(); scene.add(compass);
  for (const [t, x, z] of [["N", 0, -1], ["E", 1, 0], ["S", 0, 1], ["W", -1, 0]] as [string, number, number][]) { const s = textSprite([{ text: t, size: 60, colour: "#7ddc9b", weight: 700 }], 2.4); s.position.set(x * 40, 2.6, z * 40); s.renderOrder = 6; compass.add(s); }
  // a small board in front with the place, the time and how it works
  let board: THREE.Sprite | null = null, boardText = "", time = o.start.getTime(), speed = 0, lastSet = 0;
  const setBoard = () => {
    const d = new Date(time), when = d.toLocaleString(o.locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    if (when === boardText) return;
    boardText = when;
    if (board) { board.material.map?.dispose(); board.material.dispose(); board.removeFromParent(); }
    board = textSprite([{ text: `${o.place} · ${when}`, size: 38, colour: "#eaf2f7", weight: 600 }, { text: "Point at a star for its name", size: 28, colour: "#9fb4c1" }, { text: "Thumbstick left or right: move through time", size: 28, colour: "#9fb4c1" }, { text: "Trigger: choose from the menu below", size: 28, colour: "#9fb4c1" }], 0.3, true);
    board.position.set(0, 1.12, -1.5); board.renderOrder = 8; scene.add(board);
  };
  const setSky = () => { sky.matrix.copy(skyMatrix(o.toHorizon(new Date(time)))); sky.matrixWorldNeedsUpdate = true; setBodies(new Date(time)); setBoard(); lastSet = time; };
  setSky();
  // the star room: the nearest stars as a model you can walk round
  const room = new THREE.Group(); room.visible = false; room.position.set(0, 1.35, -1.9); scene.add(room);
  let roomStars: { name: string; note: string; v: THREE.Vector3 }[] = [];
  const openRoom = (on: boolean) => {
    room.visible = on; dome.visible = !on; ground.visible = compass.visible = !on; if (board) board.visible = !on; light(-1); guide = null; o.hush(); clearTour(); buildMenu();
    if (!on || roomStars.length) return;
    void o.near().then((list) => {
      if (ended || roomStars.length) return;
      const p = new Float32Array(3 * list.length), c = new Float32Array(3 * list.length), z = new Float32Array(list.length);
      list.forEach((st, k) => { const v = new THREE.Vector3(st.xyz[0], st.xyz[2], -st.xyz[1]).multiplyScalar(ROOM); p.set(v.toArray(), 3 * k); for (let q2 = 0; q2 < 3; q2++) c[3 * k + q2] = ((st.rgb >> (16 - 8 * q2)) & 255) / 255; z[k] = Math.min(0.05, Math.max(0.012, 0.034 - 0.0022 * st.absmag));
        const ly = Math.hypot(...st.xyz) * 3.26156; if (st.name) roomStars.push({ name: st.name, note: ly < 0.01 ? "You are here: our own star" : `${ly.toFixed(1)} light-years from the Sun`, v }); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(p, 3)); geo.setAttribute("tint", new THREE.BufferAttribute(c, 3)); geo.setAttribute("size", new THREE.BufferAttribute(z, 1));
      const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { vh: { value: 1800 } },
        vertexShader: "attribute vec3 tint; attribute float size; uniform float vh; varying vec3 k; void main(){ k=tint; vec4 m=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*m; gl_PointSize=clamp(size*projectionMatrix[1][1]*0.5*vh/-m.z,2.5,90.0); }",
        fragmentShader: "varying vec3 k; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0)discard; float core=smoothstep(0.42,0.3,d); gl_FragColor=vec4(mix(k,vec3(1.0),core*0.25)*(core+0.55*exp(-d*d*5.0)),1.0); }" }));
      pts.frustumCulled = false; room.add(pts);
      for (const ly of [5, 10, 20, 30]) { const r = (ly / 3.26156) * ROOM; const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 72 }, (_, k) => new THREE.Vector3(r * Math.cos((k * Math.PI) / 36), 0, r * Math.sin((k * Math.PI) / 36)))), new THREE.LineBasicMaterial({ color: 0x3fd0e0, transparent: true, opacity: 0.3 })); room.add(ring);
        const t = textSprite([{ text: `${ly} light-years`, size: 30, colour: "#8fb4c4" }], 0.045); t.position.set(r, 0.02, 0); room.add(t); }
      for (const st of roomStars.slice(0, 26)) { const t = textSprite([{ text: st.name, size: 34, colour: "#dfe9ef" }], 0.042); t.center.set(-0.12, 0.5); t.position.copy(st.v); room.add(t); }
    }).catch(() => { /* no data: the rings stay empty */ });
  };

  // tours
  // each stop's picture grows out of the sky above its story
  const pictures = new Map<string, THREE.Texture>(), loader = new THREE.TextureLoader();
  const art = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, opacity: 0 })); art.visible = false; art.renderOrder = 8; scene.add(art);
  let artAt = 0, artOf = "";
  const picture1 = (url?: string | null): THREE.Texture | null => { if (!url) return null; let x = pictures.get(url); if (!x) { x = loader.load(url); x.colorSpace = THREE.SRGBColorSpace; pictures.set(url, x); } return x.image ? x : null; };
  let guide: VrGuide<XrStop> | null = null, story: THREE.Sprite | null = null, told = "";
  const ringTex = picture(128, 128, (x) => { x.strokeStyle = "#ffc46b"; x.lineWidth = 7; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.stroke(); });
  const arrowTex = picture(128, 128, (x) => { x.fillStyle = "#ffc46b"; x.beginPath(); x.moveTo(118, 64); x.lineTo(24, 112); x.lineTo(46, 64); x.lineTo(24, 16); x.closePath(); x.fill(); });
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false })); mark.scale.setScalar(6); mark.visible = false; mark.renderOrder = 9; scene.add(mark);
  const arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTex, transparent: true, depthTest: false })); arrow.scale.setScalar(0.13); arrow.visible = false; arrow.renderOrder = 10; scene.add(arrow);
  const clearTour = () => { mark.visible = arrow.visible = art.visible = false; artOf = ""; drop(story); story = null; told = ""; };

  // the menu, at waist height; it comes along when you turn round
  interface Item { id: string; label: string }
  const menu = new THREE.Group(); scene.add(menu);
  let buttons: { id: string; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; plain: THREE.CanvasTexture; hot: THREE.CanvasTexture }[] = [], menuYaw = 0;
  const items = (): Item[] => room.visible ? [{ id: "sky", label: "Back to the sky" }, { id: "exit", label: "Leave VR" }]
    : guide && guide.phase !== "done" ? [{ id: "next", label: "Next stop" }, { id: "stop", label: "Stop the tour" }, { id: "lines", label: lines.visible ? "Hide the lines" : "Show the lines" }, { id: "exit", label: "Leave VR" }]
    : [...o.tours.map((t, k) => ({ id: `tour${k}`, label: t.title })), { id: "room", label: "Star room" }, { id: "lines", label: lines.visible ? "Hide the lines" : "Show the lines" }, { id: "now", label: "Back to now" }, { id: "exit", label: "Leave VR" }];
  const buildMenu = () => {
    for (const b of buttons) { b.plain.dispose(); b.hot.dispose(); b.mesh.geometry.dispose(); b.mesh.material.dispose(); b.mesh.removeFromParent(); }
    const face = (label: string, hot: boolean) => picture(512, 144, (x) => { x.fillStyle = hot ? "#3fd0e0" : "rgba(5,12,18,.92)"; x.strokeStyle = "#3fd0e0"; x.lineWidth = 5; x.beginPath(); x.roundRect(5, 5, 502, 134, 18); x.fill(); x.stroke(); x.fillStyle = hot ? "#041015" : "#eaf2f7"; x.font = "600 42px 'Geist Variable', system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(label, 256, 74, 470); });
    buttons = items().map((it, k) => {
      const plain = face(it.label, false), hot = face(it.label, true), mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.118), new THREE.MeshBasicMaterial({ map: plain, transparent: true, depthTest: false }));
      mesh.position.set((k % 2 ? 1 : -1) * 0.225, -Math.floor(k / 2) * 0.135, 0); mesh.renderOrder = 11; menu.add(mesh);
      return { id: it.id, mesh, plain, hot };
    });
  };
  const placeMenu = () => { menu.position.set(-Math.sin(menuYaw) * 1.05, 0.92, -Math.cos(menuYaw) * 1.05); menu.rotation.set(-0.75, menuYaw, 0, "YXZ"); };
  const act = (id: string) => {
    if (id === "exit") { void session.end().catch(finish); return; }
    if (id === "lines") { lines.visible = !lines.visible; names.visible = lines.visible; }
    else if (id === "now") { time = Date.now(); setSky(); }
    else if (id === "room" || id === "sky") { openRoom(id === "room"); return; }
    else if (id === "next") guide?.next(performance.now());
    else if (id === "stop") { guide = null; o.hush(); clearTour(); }
    else if (id.startsWith("tour")) { const t = o.tours[Number(id.slice(4))]; clearTour(); guide = new VrGuide(t.title, t.stops, o.say, performance.now()); }
    buildMenu();
  };

  // pointing
  const ray = new THREE.Raycaster();
  const hands = [0, 1].map((k) => {
    const h = gl.xr.getController(k), beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xf2b33d, transparent: true, opacity: 0.5 }));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0, depthTest: false })); dot.renderOrder = 12;
    h.add(beam, dot); scene.add(h);
    const hand = { h, beam, dot, over: null as string | null };
    h.addEventListener("select", () => { if (hand.over) act(hand.over); });
    return hand;
  });
  let card: THREE.Sprite | null = null, shown = "", ended = false, frames = 0;
  const dir = new THREE.Vector3(), q = new THREE.Quaternion(), tmp = new THREE.Vector3(), from = new THREE.Vector3(), head = new THREE.Vector3(), hq = new THREE.Quaternion(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const setCard = (s: { name: string; note: string } | null, at: THREE.Vector3 | null, small = false) => {
    const key = s?.name ?? "";
    if (key !== shown) {
      shown = key; drop(card); card = null;
      if (s) { card = textSprite([{ text: s.name, size: 46, colour: "#ffd257", weight: 600 }, ...s.note.split("\n").map((t) => ({ text: t, size: 30, colour: "#dfe9ef" }))], small ? 0.13 : 5.2, true); card.center.set(-0.08, 0.5); card.renderOrder = 9; scene.add(card); }
    }
    if (card && at) { if (small) card.position.copy(at); else card.position.copy(at).multiplyScalar(R * 0.8).add(dome.position); }
  };
  buildMenu(); placeMenu();
  let lastT = 0;
  gl.setAnimationLoop((t) => {
    frames++;
    const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0;
    lastT = t;
    // thumbsticks move time (a gentle push is slow, a full push about half an hour a second), or turn the star room
    let push = 0;
    for (const src of session.inputSources) { const a = src.gamepad?.axes; if (a) { const v = Math.abs(a[2] ?? 0) > Math.abs(a[0] ?? 0) ? a[2] : a[0] ?? 0; if (Math.abs(v) > 0.15) push = v; } }
    if (room.visible) room.rotation.y += (push ? push * 1.4 : 0.03) * dt;
    speed += ((room.visible ? 0 : push * Math.abs(push) * 1800e3) - speed) * Math.min(1, dt * 7); // milliseconds of sky time per second
    if (Math.abs(speed) > 1000) { time += speed * dt; if (Math.abs(time - lastSet) > 20e3) setSky(); }
    // the head, and the menu that follows it round
    const cam = gl.xr.getCamera(); cam.getWorldPosition(head); cam.getWorldQuaternion(hq);
    fwd.set(0, 0, -1).applyQuaternion(hq); right.set(1, 0, 0).applyQuaternion(hq); up.set(0, 1, 0).applyQuaternion(hq);
    const yaw = Math.atan2(-fwd.x, -fwd.z), away = Math.atan2(Math.sin(yaw - menuYaw), Math.cos(yaw - menuYaw));
    if (Math.abs(away) > 0.9 && Math.abs(fwd.y) < 0.8) { menuYaw += away * Math.min(1, dt * 3); placeMenu(); }
    // each hand: on a button, else on a star
    const over = new Set<string>(); let has = false, aim: (typeof hands)[number] | null = null;
    let k = 0;
    for (const src of session.inputSources) {
      const hand = hands[k++]; if (!hand) break;
      const track = src.targetRayMode === "tracked-pointer"; has ||= track; aim ??= track ? hand : null;
      hand.h.getWorldQuaternion(q); hand.h.getWorldPosition(from); ray.set(from, dir.set(0, 0, -1).applyQuaternion(q));
      const hit = ray.intersectObjects(buttons.map((b) => b.mesh))[0];
      hand.over = hit ? buttons.find((b) => b.mesh === hit.object)!.id : null;
      if (hand.over) over.add(hand.over);
      hand.beam.visible = hand.dot.visible = track; const far = hit ? hit.distance : 6; hand.beam.scale.z = far; hand.dot.position.z = -far; hand.dot.visible &&= !!hit;
      if (hand !== aim && !hand.over && track) aim = aim?.over ? hand : aim;
    }
    for (const b of buttons) { const want = over.has(b.id) ? b.hot : b.plain; if (b.mesh.material.map !== want) b.mesh.material.map = want; }
    const src: THREE.Object3D = has && aim ? aim.h : cam;
    src.getWorldQuaternion(q); src.getWorldPosition(from); dir.set(0, 0, -1).applyQuaternion(q);
    if (over.size) { setCard(null, null); light(-1); }
    else if (room.visible) {
      let best = -1, close = 0.07;
      roomStars.forEach((s, n2) => { tmp.copy(s.v).applyAxisAngle(up.clone().set(0, 1, 0), room.rotation.y).add(room.position).sub(from); const along = tmp.dot(dir); if (along <= 0) return; const off = Math.sqrt(Math.max(0, tmp.lengthSq() - along * along)); if (off < close) { close = off; best = n2; } });
      if (best >= 0) setCard(roomStars[best], tmp.copy(roomStars[best].v).applyAxisAngle(up.clone().set(0, 1, 0), room.rotation.y).add(room.position), true); else setCard(null, null);
    } else {
      const all: XrStar[] = [...bodies, ...o.named], m = sky.matrix;
      const list = all.map((s) => ({ v: tmp.set(...s.dir).applyMatrix4(m).clone(), mag: s.mag }));
      const i = nearestTo(dir, list);
      if (i >= 0 && list[i].v.y > 0) setCard(all[i], list[i].v); else setCard(null, null);
      let c = -1, near = 13;
      if (lines.visible) o.constellations.forEach((x, n2) => { const a = (dir.angleTo(tmp.set(...x.dir).applyMatrix4(m)) * 180) / Math.PI; if (a < near) { near = a; c = n2; } });
      light(c);
    }
    // the tour: a ring on the stop, an arrow when it is out of view, and its story below it
    if (guide && !room.visible) {
      const was = guide.phase, stop = guide.stop;
      if (stop) {
        const v = tmp.set(...stop.dir).applyMatrix4(sky.matrix).normalize(), off = (fwd.angleTo(v) * 180) / Math.PI;
        mark.visible = true; mark.position.copy(v).multiplyScalar(R * 0.9).add(dome.position); mark.scale.setScalar(6 + 0.6 * Math.sin(t / 300));
        arrow.visible = off > 22;
        if (arrow.visible) { const a = arrowTo(v, right, up, fwd); arrow.position.copy(head).addScaledVector(a.dir, 1.6); arrow.material.rotation = a.turn; }
        const key = guide.telling ? stop.title : "";
        if (key !== told) { told = key; drop(story); story = null; if (key) { story = textSprite([{ text: stop.title, size: 46, colour: "#ffc46b", weight: 600 }, ...wrapText(stop.text, 46).map((l) => ({ text: l, size: 32, colour: "#eaf2f7" }))], 11, true); story.center.set(0.5, 1); story.renderOrder = 9; scene.add(story); } }
        const pt = key ? picture1(stop.picture) : null;
        if (pt && artOf !== key) { artOf = key; artAt = t; art.material.map = pt; art.material.needsUpdate = true; picture1(guide.stops[guide.i + 1]?.picture); }
        if (!key) artOf = "";
        art.visible = !!pt && artOf === key;
        if (art.visible) { // nearer than the stars, so it stands out in depth
          const k2 = Math.min(1, (t - artAt) / 1800), e = 1 - (1 - k2) ** 3, img = pt!.image as HTMLImageElement, size = 17 * (0.15 + 0.85 * e);
          art.material.opacity = Math.min(1, e * 1.5); art.scale.set(size, (size * img.height) / Math.max(1, img.width), 1);
          art.position.copy(v).multiplyScalar(R * 0.42).add(dome.position); art.position.y += 2.5 * e; mark.visible = e < 0.4;
        }
        if (story) { story.position.copy(v).multiplyScalar(R * (art.visible ? 0.42 : 0.8)).add(dome.position); story.scale.setScalar(1); const im = (story.material.map!.image as HTMLCanvasElement), hgt = art.visible ? 5.6 : 11; story.scale.set((hgt * im.width) / im.height, hgt, 1); story.position.y -= art.visible ? 5.4 : 4.5; setCard(null, null); }
        guide.tick(performance.now(), off, v.y < 0);
      } else guide.tick(performance.now(), 0, false);
      if (guide.phase !== was && guide.phase === "done") { clearTour(); buildMenu(); }
    }
    gl.render(scene, camera);
  });
  const finish = () => {
    if (ended) return;
    ended = true;
    o.hush();
    for (const b of buttons) { b.plain.dispose(); b.hot.dispose(); } ringTex.dispose(); arrowTex.dispose(); pictures.forEach((x) => x.dispose());
    gl.setAnimationLoop(null);
    scene.traverse((x) => { const mm = x as THREE.Mesh; mm.geometry?.dispose?.(); const mt = mm.material as THREE.SpriteMaterial | undefined; mt?.map?.dispose?.(); mt?.dispose?.(); });
    gl.dispose();
    gl.forceContextLoss(); // hand the WebGL context back (see Stage.dispose)
    o.onEnd();
  };
  session.addEventListener("end", finish);
  await gl.xr.setSession(session as unknown as Parameters<typeof gl.xr.setSession>[0]);
  return { end: () => { void session.end().catch(finish); }, state: () => ({ frames, shown, lines: lines.visible, time, stars: n, ended, menu: buttons.map((b) => b.id), room: room.visible ? roomStars.length : -1, lit: litAt >= 0 ? o.constellations[litAt].name : null, guide: guide && { phase: guide.phase, i: guide.i, picture: art.visible, to: guide.stop ? tmp.set(...guide.stop.dir).applyMatrix4(sky.matrix).normalize().toArray() : null } }), act };
}
