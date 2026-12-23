// What the 3D object viewer draws: glowing star spheres, point clouds, rings for scale, labels.
export type V3 = [number, number, number];

export interface Orbit { a: number; period: number; phase: number; incl?: number; ecc?: number }
export interface Sphere {
  pos: V3; r: number; teff: number;
  spin?: number;     // turns per second shown
  oblate?: number;   // 0 round, 0.2 = equator 20% wider
  spots?: number;    // 0..1 dark spots (cool stars)
  flare?: number;    // 0..1 flaring (red dwarfs)
  glow?: number;     // halo strength, default 1
  minPx?: number;    // never draw smaller than this many pixels (tiny companions)
  orbit?: Orbit;     // moves around `pos`
  label?: string;
  planet?: V3;       // a planet: this colour, lit by the scene's first star
  blackHole?: boolean;
  disc?: number;     // a black hole's disc of hot gas: brightness, default none
  pulse?: { amp: number; period: number }; // radius swells by ±amp (fraction) every period seconds
}
export interface Cloud {
  pos: Float32Array; col: Float32Array; size: Float32Array; spin?: number;
  /** set when `pos` or `col` changed and the viewer should upload them again (simulations) */
  dirty?: boolean;
}
export interface Ring { radius: number; rgb: V3; label?: string; tilt?: number }
export interface Beam { at: V3; length: number; turns: number; tilt: number }
/** A glowing, dusty volume drawn by ray-marching: nebulae and galaxies. */
export type VolumeKind = "emission" | "planetary" | "remnant" | "pillars" | "galaxy" | "bipolar";
export interface Volume {
  kind: VolumeKind;
  radius: number;          // scene units
  tilt?: number;           // degrees, about the x axis (galaxies: 0 = disc seen edge-on from the side)
  turn?: number;           // degrees, about the y axis
  brightness?: number;     // default 1
  /** galaxy: arms, winding, bulge size, dust; others: free tuning */
  p?: [number, number, number, number];
  /** galaxy: bar length, dust ring radius, ring strength, young-star blue */
  q?: [number, number, number, number];
  spin?: number;           // turns per minute
}
export interface Scene {
  spheres: Sphere[]; clouds: Cloud[]; rings: Ring[]; beams?: Beam[];
  volume?: Volume;
  dist: number;       // starting camera distance
  pitch?: number;     // degrees
  autoSpin?: number;  // camera turns per minute
  timeScale?: number; // simulation seconds per real second (orbits)
  labels?: { at: V3; text: string }[];
  note?: string;      // a line under the model, e.g. "Sizes to scale; orbit sped up"
  /** a simulation that plays over time: the viewer's controls call `seek`, which updates this scene in place */
  timeline?: Timeline;
  /** where the camera should drift to (scene units), e.g. as a simulation spreads out */
  camDist?: number;
}

export interface Timeline {
  /** seconds to play from start to end at normal speed */
  duration: number;
  /** set the scene to fraction t (0..1) of the way through; returns the time readout and a caption */
  seek(t: number): { time: string; caption: string };
}

/** Approximate colour of a blackbody of this temperature, 0..1 per channel (after Tanner Helland). */
export function teffToRgb(teff: number): V3 {
  const t = Math.max(1000, Math.min(40000, teff)) / 100;
  let r: number, g: number, b: number;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; }
  else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); }
  if (t >= 66) b = 255; else if (t <= 19) b = 0; else b = 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const c = (x: number) => Math.max(0, Math.min(255, x)) / 255;
  return [c(r), c(g), c(b)];
}

/** Position on an orbit after time t, by Kepler's equation; periastron is at +x when t = 0, phase = 0. */
export function orbitPos(o: Orbit, t: number): V3 {
  const e = Math.min(0.97, Math.max(0, o.ecc ?? 0));
  const M = o.phase * 2 * Math.PI + (2 * Math.PI * t) / o.period;
  let E = M;
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = o.a * (Math.cos(E) - e), z = o.a * Math.sqrt(1 - e * e) * Math.sin(E);
  const i = ((o.incl ?? 0) * Math.PI) / 180;
  return [x, z * Math.sin(i), z * Math.cos(i)];
}

export function sphereAt(s: Sphere, t: number): V3 {
  if (!s.orbit) return s.pos;
  const p = orbitPos(s.orbit, t);
  return [s.pos[0] + p[0], s.pos[1] + p[1], s.pos[2] + p[2]];
}
