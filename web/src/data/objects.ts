// Famous stars, star systems, clusters, nebulae and galaxies, each with a 3D scene and facts.
// Sizes and temperatures are published values, rounded; scenes say where they are not to scale.
import type { Cloud, Ring, Scene, Sphere, V3 } from "../render/scene";

const AU = 215; // solar radii per astronomical unit

export type ObjectKind = "star" | "system" | "cluster" | "nebula" | "galaxy";
export interface Famous {
  id: string;
  name: string;
  kind: ObjectKind;
  tagline: string;
  text: string;
  facts: [string, string][];
  hip?: number[];   // any of these Hipparcos stars opens this object
  dso?: string;     // Messier id
  body?: string;    // a solar-system body, e.g. "Sun"
  sky?: [number, number];
  scene: (data?: ClusterData) => Scene;
}
export interface ClusterData { stars: { x: number; y: number; z: number; g: number; bp_rp: number }[] }

// ---------------------------------------------------------------- random numbers that repeat
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());

class CloudBuilder {
  pos: number[] = []; col: number[] = []; size: number[] = [];
  add(p: V3, c: V3, s: number): void { this.pos.push(...p); this.col.push(...c); this.size.push(s); }
  build(spin = 0): Cloud { return { pos: new Float32Array(this.pos), col: new Float32Array(this.col), size: new Float32Array(this.size), spin }; }
}

// ---------------------------------------------------------------- stars
const RINGS_AU: [number, string][] = [[0.39, "Mercury's orbit"], [1, "Earth's orbit"], [1.52, "Mars's orbit"], [5.2, "Jupiter's orbit"]];

/** One star, with the Sun beside it for scale, or planet orbits if it is huge. */
export function starScene(teff: number, radius: number, extra: Partial<Sphere> = {}): Scene {
  const r = Math.max(0.005, radius);
  const star: Sphere = { pos: [0, 0, 0], r, teff, spin: 0.015, spots: teff < 4200 ? 0.45 : teff < 6200 ? 0.2 : 0, ...extra };
  if (r < 0.05) { // white dwarfs and the like: compare with the Sun's size instead
    return { spheres: [{ ...star, minPx: 6 }], clouds: [], rings: [], dist: 0.12, note: "A white dwarf: about the size of Earth, with a Sun's worth of mass." };
  }
  if (r < 30) {
    const gap = r + 1 + Math.max(1, r * 0.5);
    const sun: Sphere = { pos: [gap, 0, 0], r: 1, teff: 5772, spin: 0.01, spots: 0.1, glow: 0.7, label: "Sun, for scale" };
    return { spheres: [{ ...star, pos: [-(gap - r) * 0.15, 0, 0] }, sun], clouds: [], rings: [], dist: Math.max(6, (gap + r) * 2.6), note: "Sizes to scale." };
  }
  const rings: Ring[] = RINGS_AU.filter(([a]) => a * AU > r * 0.08 && a * AU < r * 6)
    .map(([a, label]) => ({ radius: a * AU, rgb: [0.6, 0.75, 1] as V3, label: a * AU < r ? `${label} (inside the star)` : label }));
  const far = Math.max(r, ...rings.map((g) => g.radius));
  return { spheres: [star], clouds: [], rings, dist: far * 3.1, pitch: 22, note: rings.length ? "To scale: if it sat where the Sun is, these are the planets' orbits." : "" };
}

// ---------------------------------------------------------------- deep-sky generators
export function spiralGalaxy(seed: number, opts: { arms: number; n: number; tilt: number; bar?: number; hue?: V3; sunAt?: number }): Cloud[] {
  const r = rng(seed), stars = new CloudBuilder(), dust = new CloudBuilder();
  const tilt = (opts.tilt * Math.PI) / 180;
  const place = (x: number, y: number, z: number): V3 => [x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)];
  for (let i = 0; i < opts.n; i++) {
    const inBulge = r() < 0.22;
    if (inBulge) {
      const rad = Math.abs(gauss(r)) * 1.3, th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1);
      let x = rad * Math.sin(ph) * Math.cos(th), z = rad * Math.sin(ph) * Math.sin(th);
      const y = rad * Math.cos(ph) * 0.55;
      if (opts.bar) { x *= 1 + opts.bar; z *= 0.6; }
      stars.add(place(x, y, z), [0.7, 0.58, 0.4], 0.07 + r() * 0.05);
      continue;
    }
    const arm = Math.floor(r() * opts.arms);
    const rad = 1.2 + Math.pow(r(), 0.8) * 10;
    const theta = arm * ((2 * Math.PI) / opts.arms) + Math.log(rad) * 2.4 + gauss(r) * 0.28 * (1 + 3 / rad);
    const x = rad * Math.cos(theta), z = rad * Math.sin(theta), y = gauss(r) * 0.12;
    const young = r() < 0.35;
    const c: V3 = young ? (opts.hue ?? [0.6, 0.75, 1]) : [1, 0.92, 0.8];
    stars.add(place(x, y, z), c.map((v) => v * 0.55) as V3, young ? 0.08 + r() * 0.06 : 0.05 + r() * 0.03);
    if (r() < 0.025) dust.add(place(x * 1.01, y, z * 1.01), [0.35, 0.08, 0.14], 0.22); // pink star-forming regions
  }
  const out = [stars.build(0.004), dust.build(0.004)];
  if (opts.sunAt) {
    const s = new CloudBuilder();
    s.add(place(opts.sunAt, 0, 0), [1, 0.9, 0.4], 0.35);
    out.push(s.build(0.004));
  }
  return out;
}

export function globularCluster(seed: number, n: number): Cloud {
  const r = rng(seed), c = new CloudBuilder();
  for (let i = 0; i < n; i++) {
    const u = Math.max(1e-4, r());
    const rad = 1 / Math.sqrt(Math.pow(u, -2 / 3) - 1) * 0.6; // Plummer sphere
    if (rad > 8) continue;
    const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1);
    const giant = r() < 0.04;
    c.add([rad * Math.sin(ph) * Math.cos(th), rad * Math.cos(ph), rad * Math.sin(ph) * Math.sin(th)],
      giant ? [1, 0.7, 0.45] : r() < 0.1 ? [0.75, 0.85, 1] : [1, 0.93, 0.8], giant ? 0.12 : 0.05 + r() * 0.03);
  }
  return c.build(0.01);
}

function background(seed: number, n: number, radius: number): Cloud {
  const r = rng(seed), c = new CloudBuilder();
  for (let i = 0; i < n; i++) {
    const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1);
    c.add([radius * Math.sin(ph) * Math.cos(th), radius * Math.cos(ph), radius * Math.sin(ph) * Math.sin(th)], [0.75, 0.8, 0.95], radius * 0.006);
  }
  return c.build();
}

function orionNebula(): Scene {
  const r = rng(42), gas = new CloudBuilder();
  for (let i = 0; i < 26000; i++) {
    // a bowl opening towards us, lit from inside by the Trapezium
    const th = r() * Math.PI * 2, rad = Math.pow(r(), 0.6) * 6;
    const depth = -0.12 * rad * rad + gauss(r) * 0.35;
    const x = rad * Math.cos(th) * (1 + 0.3 * Math.sin(3 * th)), y = rad * Math.sin(th) * 0.8;
    const near = Math.exp(-rad / 2.2);
    const c: V3 = r() < near * 0.7 ? [0.35, 0.95, 0.85] : r() < 0.25 ? [0.45, 0.25, 0.2] : [1, 0.35, 0.5];
    gas.add([x, y, depth], c.map((v) => v * (0.012 + 0.03 * near)) as V3, 0.25 + r() * 0.25);
  }
  const trap: Sphere[] = [[0, 0.3, 0.5], [0.25, -0.1, 0.45], [-0.2, -0.15, 0.55], [0.1, 0.05, 0.75]]
    .map((p, k) => ({ pos: p as V3, r: 0.045, teff: [39000, 30000, 33000, 20000][k], glow: 1.6, minPx: 2, label: k === 0 ? "Trapezium" : undefined }));
  return { spheres: trap, clouds: [background(7, 900, 40), gas.build(0.002)], rings: [], dist: 16, pitch: 10, autoSpin: 0.6,
    note: "Artist's model: a glowing hollow in a dark cloud, carved by the hot young Trapezium stars." };
}

function ringNebula(): Scene {
  const r = rng(57), shell = new CloudBuilder();
  for (let i = 0; i < 22000; i++) {
    const th = r() * Math.PI * 2, y = gauss(r) * 0.55;
    const rad = 1 + gauss(r) * 0.12 + 0.25 * Math.abs(y);
    const outer = Math.min(1, Math.max(0, (rad - 0.85) / 0.4));
    const c: V3 = [0.25 + 0.75 * outer, 0.85 - 0.55 * outer, 0.8 - 0.55 * outer];
    shell.add([rad * Math.cos(th), y, rad * Math.sin(th)], c.map((v) => v * 0.35) as V3, 0.07 + r() * 0.05);
  }
  const wd: Sphere = { pos: [0, 0, 0], r: 0.01, teff: 120000, glow: 1.5, minPx: 3, label: "white dwarf" };
  return { spheres: [wd], clouds: [background(8, 500, 30), shell.build(0.003)], rings: [], dist: 5, pitch: 55, autoSpin: 0.7,
    note: "A barrel-shaped shell of gas thrown off by a dying Sun-like star. We see it end-on, so it looks like a ring." };
}

function crabNebula(): Scene {
  const r = rng(1054), fil = new CloudBuilder(), haze = new CloudBuilder();
  for (let f = 0; f < 260; f++) {
    let p: V3 = [gauss(r) * 0.3, gauss(r) * 0.3, gauss(r) * 0.3];
    const dir = [gauss(r), gauss(r) * 0.7, gauss(r)];
    for (let k = 0; k < 60; k++) {
      p = [p[0] + dir[0] * 0.03 + gauss(r) * 0.02, p[1] + dir[1] * 0.03 + gauss(r) * 0.02, p[2] + dir[2] * 0.03 + gauss(r) * 0.02];
      if (Math.hypot(p[0] / 1.6, p[1], p[2]) > 1.1) break;
      fil.add([p[0] * 1.6, p[1], p[2]], r() < 0.5 ? [0.5, 0.18, 0.08] : [0.45, 0.32, 0.1], 0.06);
    }
  }
  for (let i = 0; i < 9000; i++) {
    const p: V3 = [gauss(r) * 0.55, gauss(r) * 0.38, gauss(r) * 0.4];
    haze.add([p[0] * 1.6, p[1], p[2]], [0.06, 0.1, 0.2], 0.12);
  }
  const pulsar: Sphere = { pos: [0, 0, 0], r: 0.006, teff: 30000, glow: 1.3, minPx: 3, label: "pulsar" };
  return { spheres: [pulsar], clouds: [background(9, 500, 30), haze.build(0.002), fil.build(0.002)], rings: [],
    beams: [{ at: [0, 0, 0], length: 1.4, turns: 0.5, tilt: 35 }], dist: 6, pitch: 15, autoSpin: 0.6,
    note: "The pulsar really spins 30 times a second; here it is slowed down." };
}

function clusterFromData(d: ClusterData | undefined, seed: number): Scene {
  const c = new CloudBuilder(), r = rng(seed), haze = new CloudBuilder();
  const stars = d?.stars.length ? d.stars : Array.from({ length: 900 }, () => ({ x: gauss(r) * 2.5, y: gauss(r) * 2.5, z: gauss(r) * 2.5, g: 6 + r() * 9, bp_rp: 0.2 + r() * 2.5 }));
  for (const s of stars) {
    const t = s.bp_rp < 0 ? 25000 : s.bp_rp < 0.3 ? 10000 : s.bp_rp < 0.8 ? 6500 : s.bp_rp < 1.4 ? 4800 : 3500;
    const k = Math.max(0.03, 0.5 - (s.g - 3) * 0.035);
    const col = t > 9000 ? [0.65, 0.78, 1] : t > 6000 ? [1, 0.97, 0.9] : t > 4500 ? [1, 0.82, 0.6] : [1, 0.6, 0.45];
    c.add([s.x, s.y, s.z], col as V3, k);
    if (s.g < 5) for (let i = 0; i < 60; i++) haze.add([s.x + gauss(r) * 0.6, s.y + gauss(r) * 0.6, s.z + gauss(r) * 0.6], [0.03, 0.05, 0.12], 0.6);
  }
  return { spheres: [], clouds: [background(seed + 1, 700, 60), haze.build(0.003), c.build(0.003)], rings: [], dist: 14, pitch: 12, autoSpin: 0.8,
    note: d?.stars.length ? `${stars.length} member stars placed in 3D from Gaia DR4 positions and distances (distances along our line of sight are less certain).` : "Illustration." };
}

// ---------------------------------------------------------------- black holes and planets
/** A star and a dark companion orbiting their shared centre; separation `a` in scene units. */
export function blackHoleBinary(o: { teff: number; rStar: number; mStar: number; mBh: number; ecc: number; a: number; name?: string }): Scene {
  const M = o.mStar + o.mBh;
  const period = 14;
  return {
    spheres: [
      { pos: [0, 0, 0], r: o.rStar, teff: o.teff, spots: 0.25, orbit: { a: (o.a * o.mBh) / M, period, phase: 0, ecc: o.ecc, incl: 25 }, label: "star" },
      { pos: [0, 0, 0], r: Math.max(0.35, o.rStar * 0.5), teff: 0, blackHole: true, glow: 1.2, minPx: 5,
        orbit: { a: (o.a * o.mStar) / M, period, phase: 0.5, ecc: o.ecc, incl: 25 }, label: o.name ?? "black hole" },
    ],
    clouds: [background(91, 600, o.a * 6)], rings: [], dist: o.a * 3.2, pitch: 22, autoSpin: 0.5,
    note: "The black hole is drawn far bigger than it is: its edge (event horizon) is only a few hundred km across. It gives off no light; Gaia found it from the star's wobble. Orbit sped up; distances shrunk.",
  };
}

/** A host star with one planet; seen edge-on for a transiting planet. */
export function planetSystem(o: { teff: number; transit: boolean; name: string }): Scene {
  return {
    spheres: [
      { pos: [0, 0, 0], r: 1, teff: o.teff, spots: 0.2 },
      { pos: [0, 0, 0], r: 0.18, teff: 0, planet: [0.55, 0.62, 0.8], minPx: 3, orbit: { a: 5, period: 9, phase: 0.1, incl: o.transit ? 2 : 35 }, label: o.name },
    ],
    clouds: [background(17, 500, 40)], rings: [{ radius: 5, rgb: [0.5, 0.6, 0.9], tilt: o.transit ? 2 : 35 }],
    dist: 15, pitch: o.transit ? 3 : 25, autoSpin: 0.4,
    note: o.transit
      ? "Illustration. Found by the transit method: the planet passes in front of its star and dims it slightly."
      : "Illustration. Found by astrometry: Gaia saw the star wobble as the planet pulls on it.",
  };
}

function trappist1(): Scene {
  const P = [1.51, 2.42, 4.05, 6.1, 9.21, 12.35, 18.77], A = [0.0115, 0.0158, 0.0223, 0.0293, 0.0385, 0.0469, 0.0619];
  const R = [1.12, 1.1, 0.79, 0.92, 1.05, 1.13, 0.76]; // Earth radii
  const col: V3[] = [[0.75, 0.6, 0.5], [0.7, 0.6, 0.55], [0.6, 0.65, 0.75], [0.45, 0.6, 0.85], [0.5, 0.65, 0.8], [0.6, 0.7, 0.85], [0.7, 0.75, 0.85]];
  const planets: Sphere[] = P.map((p, k) => ({ pos: [0, 0, 0], r: R[k] * 0.0092, teff: 0, planet: col[k], minPx: 3.5,
    orbit: { a: A[k] * AU, period: p * 1.2, phase: k * 0.37 }, label: "bcdefgh"[k] }));
  return {
    spheres: [{ pos: [0, 0, 0], r: 0.119, teff: 2566, spots: 0.4, flare: 0.5, label: "TRAPPIST-1" }, ...planets],
    clouds: [background(1, 500, 60)],
    rings: A.map((a, k) => ({ radius: a * AU, rgb: (k >= 3 && k <= 5 ? [0.45, 0.95, 0.6] : [0.5, 0.6, 0.9]) as V3 })),
    dist: 40, pitch: 35, autoSpin: 0.3,
    note: "Orbits to scale (green: the habitable zone, where water could be liquid). Planets drawn bigger than scale; a year here lasts 1.5 to 19 days.",
  };
}

function sagittariusA(): Scene {
  // S2 orbits the Milky Way's central black hole every 16 years, coming within 120 AU of it
  const stars: Sphere[] = [
    { pos: [0, 0, 0], r: 6, teff: 22000, glow: 1.2, minPx: 3, orbit: { a: 60, period: 16, phase: 0.5, ecc: 0.88, incl: 40 }, label: "S2" },
    { pos: [0, 0, 0], r: 6, teff: 20000, glow: 1.2, minPx: 3, orbit: { a: 85, period: 22, phase: 0.2, ecc: 0.6, incl: -60 }, label: "S29" },
    { pos: [0, 0, 0], r: 6, teff: 21000, glow: 1.2, minPx: 3, orbit: { a: 110, period: 30, phase: 0.7, ecc: 0.4, incl: 75 } },
  ];
  const r = rng(7), disk = new CloudBuilder();
  for (let i = 0; i < 9000; i++) {
    const rad = 7 + Math.pow(r(), 2) * 14, th = r() * Math.PI * 2;
    disk.add([rad * Math.cos(th), gauss(r) * 0.4, rad * Math.sin(th)], [0.9, 0.45, 0.15].map((v) => v * 0.12 * (21 - rad) / 14) as V3, 0.9);
  }
  return {
    spheres: [{ pos: [0, 0, 0], r: 5, teff: 0, blackHole: true, glow: 1.4, minPx: 6, label: "Sagittarius A*" }, ...stars],
    clouds: [background(3, 900, 900), disk.build(0.08)], rings: [], dist: 330, pitch: 25, autoSpin: 0.4,
    note: "Illustration. Stars race round a black hole of 4 million Suns; tracking them earned the 2020 Nobel Prize. One year here is one second.",
  };
}

function bipolar(seed: number, n: number, colour: V3, size: number): Cloud {
  const r = rng(seed), c = new CloudBuilder();
  for (let i = 0; i < n; i++) {
    const side = r() < 0.5 ? -1 : 1, t = Math.pow(r(), 0.7);
    const rad = Math.sin(Math.PI * t) * 0.9 * (0.85 + 0.15 * r());
    const th = r() * Math.PI * 2;
    c.add([rad * Math.cos(th), side * (t * 2.2), rad * Math.sin(th)], colour.map((v) => v * (0.02 + 0.04 * r())) as V3, size);
  }
  return c.build(0.003);
}

function pillars(): Scene {
  const r = rng(16), gas = new CloudBuilder(), glow = new CloudBuilder();
  const cols: [number, number, number][] = [[-1.6, 3.2, 0.55], [0.2, 2.2, 0.45], [1.6, 1.4, 0.35]];
  for (const [x0, h, w] of cols) {
    for (let i = 0; i < 6000; i++) {
      const y = -2 + r() * h, rr = w * (1 - (y + 2) / (h * 1.6)) * Math.sqrt(r());
      const th = r() * Math.PI * 2, tip = y > -2 + h * 0.85;
      gas.add([x0 + rr * Math.cos(th), y, rr * Math.sin(th)], tip ? [0.022, 0.014, 0.007] : [0.011, 0.006, 0.004], 0.18);
    }
  }
  for (let i = 0; i < 16000; i++) glow.add([gauss(r) * 3, gauss(r) * 2.4 + 0.5, gauss(r) * 1.5 - 1.5], r() < 0.5 ? [0.004, 0.012, 0.01] : [0.01, 0.004, 0.006], 0.45);
  return { spheres: [], clouds: [background(16, 700, 50), glow.build(), gas.build()], rings: [], dist: 11, pitch: 5, autoSpin: 0.4,
    note: "Illustration of the 'Pillars of Creation': columns of cold gas and dust, 4 to 5 light-years tall, being worn away by nearby hot stars while new stars form inside." };
}

function sombrero(): Scene {
  const clouds = spiralGalaxy(104, { arms: 2, n: 32000, tilt: 2 }); // disc nearly level: seen edge-on
  const r = rng(104), halo = new CloudBuilder();
  for (let i = 0; i < 14000; i++) {
    const rad = Math.abs(gauss(r)) * 2.4, th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1);
    halo.add([rad * Math.sin(ph) * Math.cos(th), rad * Math.cos(ph) * 0.75, rad * Math.sin(ph) * Math.sin(th)], [0.5, 0.42, 0.3], 0.1);
  }
  return { spheres: [], clouds: [...clouds, halo.build(0.004)], rings: [], dist: 30, pitch: 4, autoSpin: 0.3,
    note: "Illustration: nearly edge-on, with a huge glowing bulge and a dusty rim." };
}

function whirlpool(): Scene {
  const main = spiralGalaxy(51, { arms: 2, n: 40000, tilt: 20 });
  const r = rng(5195), comp = new CloudBuilder();
  for (let i = 0; i < 6000; i++) comp.add([9 + gauss(r) * 1.1, -2 + gauss(r) * 0.7, 6 + gauss(r) * 1.1], [0.6, 0.5, 0.38], 0.08);
  return { spheres: [], clouds: [...main, comp.build()], rings: [], dist: 36, pitch: 35, autoSpin: 0.3,
    labels: [{ at: [9, -2, 6], text: "NGC 5195" }], note: "Illustration: a spiral galaxy pulled into shape by a smaller galaxy passing by." };
}

function magellanic(): Scene {
  const r = rng(50), c = new CloudBuilder(), neb = new CloudBuilder();
  for (let i = 0; i < 26000; i++) {
    const bar = r() < 0.4;
    const x = bar ? gauss(r) * 3.5 : gauss(r) * 5.5, z = bar ? gauss(r) * 0.9 : gauss(r) * 4.5 + (r() < 0.3 ? 3 : 0);
    c.add([x, gauss(r) * 0.5, z], r() < 0.3 ? [0.38, 0.45, 0.6] : [0.55, 0.5, 0.42], 0.07 + r() * 0.04);
  }
  for (let i = 0; i < 2500; i++) neb.add([4.5 + gauss(r) * 0.6, gauss(r) * 0.4, 3 + gauss(r) * 0.6], [0.3, 0.06, 0.12], 0.35);
  return { spheres: [], clouds: [background(50, 600, 60), c.build(0.003), neb.build(0.003)], rings: [], dist: 30, pitch: 40, autoSpin: 0.3,
    labels: [{ at: [4.5, 0, 3], text: "Tarantula Nebula" }], note: "Illustration: a small galaxy orbiting ours, with a central bar and the huge Tarantula star nursery." };
}

// ---------------------------------------------------------------- the catalogue
const system = (spheres: Sphere[], dist: number, note: string, extra: Partial<Scene> = {}): Scene =>
  ({ spheres, clouds: [background(3, 500, dist * 6)], rings: [], dist, note, ...extra });

export const FAMOUS: Famous[] = [
  { id: "sun", name: "The Sun", kind: "star", body: "Sun", tagline: "Our own star",
    text: "A middle-aged yellow dwarf, 4.6 billion years old. Every second it turns 4 million tonnes of matter into energy. Dark sunspots come and go on an 11-year cycle.",
    facts: [["Temperature", "5,772 K"], ["Radius", "696,000 km"], ["Age", "4.6 billion years"]],
    scene: () => ({ ...starScene(5772, 1, { spots: 0.2 }), spheres: [{ pos: [0, 0, 0], r: 1, teff: 5772, spin: 0.02, spots: 0.2 }], dist: 4.2, note: "Sunspots are cooler, darker patches; the surface boils with granules." }) },
  { id: "betelgeuse", name: "Betelgeuse", kind: "star", hip: [27989], sky: [88.79, 7.41], tagline: "A red supergiant near its end",
    text: "Orion's red shoulder is so big that, in place of the Sun, it would swallow Mercury, Venus, Earth and Mars. Its surface has a few giant boiling cells instead of millions of small ones. It will explode as a supernova within about 100,000 years.",
    facts: [["Temperature", "about 3,600 K"], ["Radius", "about 760 Suns"], ["Distance", "about 550 light-years"], ["Mass", "about 17 Suns"]],
    scene: () => starScene(3600, 764, { spots: 0.6, oblate: 0.04, spin: 0.006 }) },
  { id: "antares", name: "Antares", kind: "star", hip: [80763], sky: [247.35, -26.43], tagline: "The red heart of Scorpius",
    text: "Another red supergiant, about 680 times wider than the Sun. Its name means 'rival of Mars' for its colour.",
    facts: [["Temperature", "about 3,660 K"], ["Radius", "about 680 Suns"], ["Distance", "about 550 light-years"]],
    scene: () => starScene(3660, 680, { spots: 0.55, spin: 0.006 }) },
  { id: "rigel", name: "Rigel", kind: "star", hip: [24436], sky: [78.63, -8.2], tagline: "A blue supergiant",
    text: "Orion's bright foot: hot, blue and about 120,000 times as luminous as the Sun.",
    facts: [["Temperature", "about 12,100 K"], ["Radius", "about 79 Suns"], ["Distance", "about 860 light-years"]],
    scene: () => starScene(12100, 79, { glow: 1.4 }) },
  { id: "vega", name: "Vega", kind: "star", hip: [91262], sky: [279.23, 38.78], tagline: "A star that spins so fast it bulges",
    text: "Vega turns once every 16 hours, so fast that its equator bulges out and is cooler and dimmer than its poles. We happen to look at it almost pole-on.",
    facts: [["Temperature", "9,600 K (poles hotter)"], ["Radius", "2.4 to 2.8 Suns"], ["Distance", "25 light-years"]],
    scene: () => starScene(9600, 2.6, { oblate: 0.17, spin: 0.25 }) },
  { id: "polaris", name: "Polaris", kind: "star", hip: [11767], sky: [37.95, 89.26], tagline: "The North Star",
    text: "A yellow supergiant that pulses gently every 4 days. Earth's axis points almost straight at it, so it barely moves in the sky.",
    facts: [["Temperature", "about 6,000 K"], ["Radius", "about 46 Suns"], ["Distance", "about 430 light-years"]],
    scene: () => starScene(6000, 46) },
  { id: "arcturus", name: "Arcturus", kind: "star", hip: [69673], sky: [213.92, 19.18], tagline: "An orange giant",
    text: "An old star that has used up the hydrogen in its core and swollen to 25 times the Sun's width. The Sun will look like this in about 5 billion years.",
    facts: [["Temperature", "about 4,290 K"], ["Radius", "about 25 Suns"], ["Distance", "37 light-years"]],
    scene: () => starScene(4290, 25.4) },
  { id: "aldebaran", name: "Aldebaran", kind: "star", hip: [21421], sky: [68.98, 16.51], tagline: "The eye of Taurus",
    text: "An orange giant 45 times wider than the Sun, 65 light-years away. It looks like part of the Hyades cluster but is in front of it.",
    facts: [["Temperature", "about 3,900 K"], ["Radius", "about 45 Suns"]],
    scene: () => starScene(3900, 45) },
  { id: "proxima", name: "Proxima Centauri", kind: "star", hip: [70890], sky: [217.43, -62.68], tagline: "The nearest star, and it flares",
    text: "A small red dwarf 4.2 light-years away, the Sun's nearest neighbour. It throws out sudden flares that can brighten it many times. It has at least one planet in its habitable zone.",
    facts: [["Temperature", "about 3,040 K"], ["Radius", "0.15 Suns"], ["Distance", "4.2 light-years"]],
    scene: () => starScene(3040, 0.154, { flare: 0.9, spots: 0.45 }) },
  { id: "alphacen", name: "Alpha Centauri A and B", kind: "system", hip: [71683, 71681], sky: [219.9, -60.83], tagline: "Two Suns orbiting each other",
    text: "Two stars much like the Sun circle each other every 80 years. A third, Proxima, orbits far out. From a planet here you would see two suns in the sky.",
    facts: [["A", "5,790 K, 1.22 Suns wide"], ["B", "5,260 K, 0.86 Suns wide"], ["Orbit", "80 years, 11 to 35 AU apart"]],
    scene: () => system([
      { pos: [0, 0, 0], r: 1.22, teff: 5790, orbit: { a: 3.4, period: 20, phase: 0, incl: 12 }, label: "A" },
      { pos: [0, 0, 0], r: 0.86, teff: 5260, orbit: { a: 4.8, period: 20, phase: 0.5, incl: 12 }, label: "B" }], 26,
      "Star sizes to scale; the distance between them is shrunk about 800 times and the 80-year orbit sped up.") },
  { id: "sirius", name: "Sirius A and B", kind: "system", hip: [32349], sky: [101.29, -16.72], tagline: "The brightest star, with a dead companion",
    text: "Sirius A is a hot white star twice the Sun's mass. Sirius B, the tiny dot, is a white dwarf: the leftover core of a star, the size of Earth but as heavy as the Sun.",
    facts: [["A", "9,940 K, 1.7 Suns wide"], ["B", "25,000 K, as small as Earth"], ["Orbit", "50 years"], ["Distance", "8.6 light-years"]],
    scene: () => system([
      { pos: [0, 0, 0], r: 1.71, teff: 9940, orbit: { a: 1.2, period: 16, phase: 0, incl: 20 }, label: "Sirius A" },
      { pos: [0, 0, 0], r: 0.0084, teff: 25000, minPx: 2.5, glow: 1.4, orbit: { a: 4.4, period: 16, phase: 0.5, incl: 20 }, label: "Sirius B" }], 18,
      "Sizes to scale (B really is that small); their distance apart is shrunk and the orbit sped up.") },
  { id: "algol", name: "Algol", kind: "system", hip: [14576], sky: [47.04, 40.96], tagline: "The demon star that winks",
    text: "Two stars so close they nearly touch. Every 2 days and 21 hours the dim orange star passes in front of the bright blue one, and Algol fades by a third for about 10 hours. You can see it from your garden.",
    facts: [["Bright star", "12,500 K, 2.7 Suns wide"], ["Dim star", "4,500 K, 3.5 Suns wide"], ["Orbit", "2.87 days, 14 Suns apart"]],
    scene: () => system([
      { pos: [0, 0, 0], r: 2.73, teff: 12500, orbit: { a: 2.8, period: 10, phase: 0, incl: 8 }, label: "Algol A" },
      { pos: [0, 0, 0], r: 3.48, teff: 4500, spots: 0.3, glow: 0.7, orbit: { a: 11.2, period: 10, phase: 0.5, incl: 8 }, label: "Algol B" }], 42,
      "Everything to scale. Watch from the side and the dim star eclipses the bright one.", { pitch: 4 }) },
  { id: "albireo", name: "Albireo", kind: "system", hip: [95947, 95951], sky: [292.68, 27.96], tagline: "A gold and blue pair",
    text: "Through a small telescope the head of Cygnus splits into a gold star and a blue one, one of the prettiest sights in the sky. Whether they truly orbit each other is still debated.",
    facts: [["Gold", "orange giant, about 4,400 K, 69 Suns wide"], ["Blue", "hot star, about 13,200 K, 2.6 Suns wide"]],
    scene: () => system([
      { pos: [-80, 0, 0], r: 69, teff: 4400, spots: 0.3, label: "Albireo A" },
      { pos: [60, 0, 0], r: 2.6, teff: 13200, glow: 1.5, minPx: 4, label: "Albireo B" }], 380,
      "Sizes to scale; the real gap is about 4,000 times larger.") },
  { id: "pleiades", name: "The Pleiades", kind: "cluster", dso: "M45", sky: [56.75, 24.12], tagline: "A young open cluster, in 3D from Gaia",
    text: "About a thousand stars born together roughly 100 million years ago, 440 light-years away. The blue haze is dust they are passing through, lit up by the hottest stars.",
    facts: [["Age", "about 100 million years"], ["Distance", "about 440 light-years"], ["Size", "about 40 light-years across"]],
    scene: (d) => clusterFromData(d, 45) },
  { id: "m13", name: "Great Hercules Cluster", kind: "cluster", dso: "M13", sky: [250.42, 36.46], tagline: "A ball of 300,000 ancient stars",
    text: "A globular cluster: hundreds of thousands of very old stars packed into a ball 145 light-years wide, orbiting the Milky Way. In 1974 a radio message was sent towards it.",
    facts: [["Age", "about 12 billion years"], ["Distance", "about 22,000 light-years"], ["Stars", "about 300,000"]],
    scene: () => ({ spheres: [], clouds: [background(13, 600, 60), globularCluster(13, 26000)], rings: [], dist: 14, autoSpin: 0.6, note: "Illustration with the right shape: dense in the middle, thinning out." }) },
  { id: "m42", name: "Orion Nebula", kind: "nebula", dso: "M42", sky: [83.82, -5.39], tagline: "A stellar nursery",
    text: "The nearest big star-forming region, 1,350 light-years away, visible as a fuzzy patch in Orion's sword. Thousands of new stars are forming in it.",
    facts: [["Distance", "about 1,350 light-years"], ["Size", "about 24 light-years"], ["Age of its stars", "under 1 million years"]],
    scene: orionNebula },
  { id: "m57", name: "Ring Nebula", kind: "nebula", dso: "M57", sky: [283.4, 33.03], tagline: "A dying star's last breath",
    text: "About 4,000 years ago a Sun-like star puffed off its outer layers. The hot white dwarf left behind lights them up. The Sun will end this way.",
    facts: [["Distance", "about 2,600 light-years"], ["Size", "about 1 light-year"]],
    scene: ringNebula },
  { id: "m1", name: "Crab Nebula", kind: "nebula", dso: "M1", sky: [83.63, 22.01], tagline: "Remains of the 1054 supernova",
    text: "Chinese astronomers saw a new star here in 1054, bright enough to see by day. The wreckage is still expanding at 1,500 km/s, and a neutron star spins at its heart.",
    facts: [["Distance", "about 6,500 light-years"], ["Size", "about 11 light-years"], ["Pulsar", "30 turns a second"]],
    scene: crabNebula },
  { id: "m31", name: "Andromeda Galaxy", kind: "galaxy", dso: "M31", sky: [10.68, 41.27], tagline: "Our big neighbour galaxy",
    text: "A spiral galaxy of about a trillion stars, 2.5 million light-years away. It is coming towards us and will merge with the Milky Way in about 4.5 billion years.",
    facts: [["Distance", "2.5 million light-years"], ["Width", "about 220,000 light-years"], ["Stars", "about 1 trillion"]],
    scene: () => ({ spheres: [], clouds: spiralGalaxy(31, { arms: 2, n: 45000, tilt: 5 }), rings: [], dist: 30, pitch: 8, autoSpin: 0.4, note: "Illustration, tilted as we see it from Earth." }) },
  { id: "milkyway", name: "The Milky Way", kind: "galaxy", tagline: "Our home galaxy",
    text: "A barred spiral of 100 to 400 billion stars, about 100,000 light-years wide. The Sun is about halfway out, in a minor arm, and takes 230 million years to go round once. Every star on this map is in it.",
    facts: [["Width", "about 100,000 light-years"], ["Stars", "100 to 400 billion"], ["Sun's orbit", "230 million years"]],
    scene: () => ({ spheres: [], clouds: spiralGalaxy(1, { arms: 4, n: 50000, tilt: 0, bar: 1.2, sunAt: 6.9 }), rings: [], dist: 30, pitch: 50, autoSpin: 0.4,
      labels: [{ at: [6.9, 0, 0], text: "Sun (you are here)" }], note: "Illustration. All the stars in this map are within a few thousand light-years of the Sun." }) },
  { id: "mira", name: "Mira", kind: "star", hip: [10826], sky: [34.84, -2.98], tagline: "The wonderful star that breathes",
    text: "A red giant that swells and shrinks every 11 months, brightening a hundredfold: from naked-eye bright to invisible and back. As it moves it sheds a tail of gas 13 light-years long.",
    facts: [["Temperature", "about 2,900 K"], ["Radius", "330 to 400 Suns"], ["Cycle", "332 days"], ["Distance", "about 300 light-years"]],
    scene: () => starScene(2900, 360, { spots: 0.5, pulse: { amp: 0.1, period: 6 }, spin: 0.004 }) },
  { id: "etacar", name: "Eta Carinae", kind: "star", sky: [161.27, -59.68], tagline: "A giant about to blow",
    text: "One of the most massive and luminous stars known, around 100 Suns of mass in a close pair. In the 1840s it erupted, briefly becoming the second-brightest star, and threw off the two-lobed Homunculus cloud around it.",
    facts: [["Mass", "about 100 Suns (main star)"], ["Luminosity", "about 5 million Suns"], ["Distance", "about 7,500 light-years"]],
    scene: () => ({ spheres: [{ pos: [0, 0, 0], r: 0.09, teff: 36000, glow: 2, minPx: 4, label: "Eta Carinae" }],
      clouds: [background(130, 700, 40), bipolar(130, 22000, [0.6, 0.35, 0.22], 0.12)], rings: [], dist: 8, pitch: 10, autoSpin: 0.5,
      note: "Illustration of the Homunculus: two lobes of gas and dust thrown off in the Great Eruption of the 1840s." }) },
  { id: "gaiabh3", name: "Gaia BH3", kind: "system", sky: [294.83, 14.93], tagline: "A black hole found by Gaia",
    text: "In 2024 Gaia caught an old star wobbling around something unseen: a dormant black hole of over 30 Suns, the heaviest known from a star in our galaxy, under 2,000 light-years away. It gives off no light; only its pull gives it away.",
    facts: [["Black hole mass", "about 31 Suns (Gaia DR4)"], ["Companion", "an old giant star, 0.8 Suns"], ["Orbit", "about 12 years, very stretched"], ["Distance", "about 1,950 light-years"]],
    scene: () => blackHoleBinary({ teff: 5200, rStar: 5, mStar: 0.81, mBh: 31.1, ecc: 0.74, a: 60, name: "Gaia BH3" }) },
  { id: "sgra", name: "Sagittarius A*", kind: "system", sky: [266.42, -29.01], tagline: "The black hole at the heart of the Milky Way",
    text: "26,000 light-years away, at the centre of our galaxy, sits a black hole of 4 million Suns. Astronomers proved it is there by following stars whipping round it; in 2022 the Event Horizon Telescope photographed its shadow.",
    facts: [["Mass", "4.3 million Suns"], ["Distance", "26,000 light-years"], ["Star S2's orbit", "16 years, within 120 AU of it"]],
    scene: sagittariusA },
  { id: "trappist1", name: "TRAPPIST-1", kind: "system", sky: [346.62, -5.04], tagline: "Seven Earth-sized worlds",
    text: "A cool red dwarf 40 light-years away with seven rocky planets packed closer to it than Mercury is to the Sun. Three are in the zone where liquid water could exist.",
    facts: [["Star", "2,570 K, 12% of the Sun's width"], ["Planets", "7, all about Earth's size"], ["Distance", "40 light-years"]],
    scene: trappist1 },
  { id: "hyades", name: "The Hyades", kind: "cluster", sky: [66.75, 15.87], tagline: "The nearest star cluster, in 3D from Gaia",
    text: "The V-shaped face of Taurus is a real cluster, about 150 light-years away and 625 million years old. Gaia's distances are good enough here to see its true 3D shape, including a halo of stars drifting away.",
    facts: [["Distance", "about 150 light-years"], ["Age", "about 625 million years"], ["Members", "several hundred"]],
    scene: (d) => clusterFromData(d, 66) },
  { id: "omegacen", name: "Omega Centauri", kind: "cluster", sky: [201.7, -47.48], tagline: "The biggest globular cluster",
    text: "About 10 million stars in a ball 150 light-years wide. It may be the leftover core of a small galaxy the Milky Way swallowed, and seems to hold a middleweight black hole.",
    facts: [["Stars", "about 10 million"], ["Distance", "about 17,000 light-years"], ["Age", "about 12 billion years"]],
    scene: () => ({ spheres: [], clouds: [background(5139, 600, 60), globularCluster(5139, 42000)], rings: [], dist: 16, autoSpin: 0.5, note: "Illustration." }) },
  { id: "m16", name: "Eagle Nebula", kind: "nebula", dso: "M16", sky: [274.7, -13.78], tagline: "The Pillars of Creation",
    text: "A star-forming cloud 6,500 light-years away, made famous by Hubble's picture of three dark pillars of gas where new stars are being born.",
    facts: [["Distance", "about 6,500 light-years"], ["Pillar height", "4 to 5 light-years"]],
    scene: pillars },
  { id: "m51", name: "Whirlpool Galaxy", kind: "galaxy", dso: "M51", sky: [202.47, 47.2], tagline: "A spiral with a companion",
    text: "A face-on spiral 31 million light-years away. A smaller galaxy, NGC 5195, is passing by and its pull has sharpened the spiral arms.",
    facts: [["Distance", "about 31 million light-years"], ["Width", "about 76,000 light-years"]],
    scene: whirlpool },
  { id: "m104", name: "Sombrero Galaxy", kind: "galaxy", dso: "M104", sky: [190.0, -11.62], tagline: "A galaxy like a hat",
    text: "Seen almost edge-on, with a bright bulge and a dark lane of dust, 31 million light-years away. It has a black hole of about a billion Suns.",
    facts: [["Distance", "about 31 million light-years"], ["Width", "about 50,000 light-years"]],
    scene: sombrero },
  { id: "lmc", name: "Large Magellanic Cloud", kind: "galaxy", sky: [80.89, -69.76], tagline: "Our satellite galaxy",
    text: "A small galaxy orbiting the Milky Way, 160,000 light-years away, easy to see from the southern hemisphere. Its Tarantula Nebula is the most active star nursery near us.",
    facts: [["Distance", "about 160,000 light-years"], ["Stars", "about 30 billion"]],
    scene: magellanic },
];

export const findByHip = (hip: number) => FAMOUS.find((f) => f.hip?.includes(hip));
export const findByDso = (id: string) => FAMOUS.find((f) => f.dso === id);
export const findByBody = (name: string) => FAMOUS.find((f) => f.body === name);

/** A scene for any deep-sky object, by kind, when it is not one of the famous ones. */
export function dsoScene(kind: string, seed: number): Scene {
  if (/globular/.test(kind)) return { spheres: [], clouds: [background(seed, 500, 60), globularCluster(seed, 16000)], rings: [], dist: 14, note: "Illustration of a globular cluster." };
  if (/galaxy/.test(kind)) return { spheres: [], clouds: spiralGalaxy(seed, { arms: 2, n: 30000, tilt: 40 + (seed % 40) }), rings: [], dist: 30, pitch: 15, note: "Illustration of a galaxy." };
  if (/planetary/.test(kind)) return ringNebula();
  if (/supernova/.test(kind)) return crabNebula();
  if (/nebula/.test(kind)) return orionNebula();
  return clusterFromData(undefined, seed);
}
