// Full VR for headsets with a browser (Meta Quest, Pico and others) through WebXR: a dome of the real sky over
// your place. Point (or look) at a star to see its name; the thumbstick moves time; the trigger hides the lines.
// Loaded only when a headset is there and the person presses the button.
import * as THREE from "three";

export interface XrStar { dir: [number, number, number]; name: string; note: string; mag: number }
export interface XrBody extends XrStar { colour: string; size: number }
export interface XrOptions {
  /** Equatorial unit vectors, magnitudes and colours of every star to draw. */
  stars: { dir: Float32Array; mag: Float32Array; rgb: Uint32Array };
  named: XrStar[];
  lines: Float32Array;                        // pairs of equatorial unit vectors
  constellations: { name: string; dir: [number, number, number] }[];
  /** Rows of the matrix from equatorial to (north, east, up) at a moment. */
  toHorizon: (d: Date) => number[];
  bodies: (d: Date) => XrBody[];
  start: Date;
  place: string;
  onEnd: () => void;
}
export interface XrHandle { end: () => void; state: () => Record<string, unknown> }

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
  const font = (l: (typeof lines)[number]) => `${l.weight ?? 500} ${l.size}px 'Inter Variable', system-ui, sans-serif`;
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
  for (const [t, x, z] of [["N", 0, -1], ["E", 1, 0], ["S", 0, 1], ["W", -1, 0]] as [string, number, number][]) { const s = textSprite([{ text: t, size: 60, colour: "#7ddc9b", weight: 700 }], 2.4); s.position.set(x * 40, 2.6, z * 40); s.renderOrder = 6; scene.add(s); }
  // a small board in front with the place, the time and how it works
  let board: THREE.Sprite | null = null, boardText = "", time = o.start.getTime(), speed = 0, lastSet = 0;
  const setBoard = () => {
    const d = new Date(time), when = d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    if (when === boardText) return;
    boardText = when;
    if (board) { board.material.map?.dispose(); board.material.dispose(); board.removeFromParent(); }
    board = textSprite([{ text: `${o.place} · ${when}`, size: 38, colour: "#eaf2f7", weight: 600 }, { text: "Point at a star for its name", size: 28, colour: "#9fb4c1" }, { text: "Thumbstick left or right: move through time", size: 28, colour: "#9fb4c1" }, { text: "Trigger: constellation lines on or off", size: 28, colour: "#9fb4c1" }], 0.34, true);
    board.position.set(0, 0.75, -1.5); board.renderOrder = 8; scene.add(board);
  };
  const setSky = () => { sky.matrix.copy(skyMatrix(o.toHorizon(new Date(time)))); sky.matrixWorldNeedsUpdate = true; setBodies(new Date(time)); setBoard(); lastSet = time; };
  setSky();
  // pointing
  const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -6)]), new THREE.LineBasicMaterial({ color: 0xf2b33d, transparent: true, opacity: 0.45 }));
  const hands = [gl.xr.getController(0), gl.xr.getController(1)];
  hands.forEach((h) => { h.addEventListener("select", () => { lines.visible = !lines.visible; names.visible = lines.visible; }); scene.add(h); });
  hands[0].add(beam); const beam2 = beam.clone(); hands[1].add(beam2);
  let card: THREE.Sprite | null = null, shown = "", ended = false, frames = 0;
  const dir = new THREE.Vector3(), q = new THREE.Quaternion(), tmp = new THREE.Vector3();
  const setCard = (s: XrStar | null, at: THREE.Vector3 | null) => {
    const key = s?.name ?? "";
    if (key !== shown) {
      shown = key;
      if (card) { card.material.map?.dispose(); card.material.dispose(); card.removeFromParent(); card = null; }
      if (s) { card = textSprite([{ text: s.name, size: 46, colour: "#ffd257", weight: 600 }, ...s.note.split("\n").map((t) => ({ text: t, size: 30, colour: "#dfe9ef" }))], 5.2, true); card.center.set(-0.08, 0.5); card.renderOrder = 9; scene.add(card); }
    }
    if (card && at) card.position.copy(at).multiplyScalar(R * 0.8).add(dome.position);
  };
  let lastT = 0;
  gl.setAnimationLoop((t) => {
    frames++;
    const dt = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0;
    lastT = t;
    // thumbsticks move time: a gentle push is slow, a full push about half an hour a second
    let push = 0;
    for (const src of session.inputSources) { const a = src.gamepad?.axes; if (a) { const v = Math.abs(a[2] ?? 0) > Math.abs(a[0] ?? 0) ? a[2] : a[0] ?? 0; if (Math.abs(v) > 0.15) push = v; } }
    speed += (push * Math.abs(push) * 1800e3 - speed) * Math.min(1, dt * 7); // milliseconds of sky time per second
    if (Math.abs(speed) > 1000) { time += speed * dt; if (Math.abs(time - lastSet) > 20e3) setSky(); }
    // the hand that is pointing, else the head
    let has = false;
    for (const src of session.inputSources) if (src.targetRayMode === "tracked-pointer") has = true;
    beam.visible = beam2.visible = has;
    const from: THREE.Object3D = has ? hands[0] : gl.xr.getCamera();
    from.getWorldQuaternion(q); dir.set(0, 0, -1).applyQuaternion(q);
    const all: XrStar[] = [...bodies, ...o.named], m = sky.matrix;
    const list = all.map((s) => ({ v: tmp.set(...s.dir).applyMatrix4(m).clone(), mag: s.mag }));
    const i = nearestTo(dir, list);
    if (i >= 0 && list[i].v.y > 0) setCard(all[i], list[i].v); else setCard(null, null);
    gl.render(scene, camera);
  });
  const finish = () => {
    if (ended) return;
    ended = true;
    gl.setAnimationLoop(null);
    scene.traverse((x) => { const mm = x as THREE.Mesh; mm.geometry?.dispose?.(); const mt = mm.material as THREE.SpriteMaterial | undefined; mt?.map?.dispose?.(); mt?.dispose?.(); });
    gl.dispose();
    gl.forceContextLoss(); // hand the WebGL context back (see Stage.dispose)
    o.onEnd();
  };
  session.addEventListener("end", finish);
  await gl.xr.setSession(session as unknown as Parameters<typeof gl.xr.setSession>[0]);
  return { end: () => { void session.end().catch(finish); }, state: () => ({ frames, shown, lines: lines.visible, time, stars: n, ended }) };
}
