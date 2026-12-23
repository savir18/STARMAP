/**
 * A simplified ("restricted") simulation of the Milky Way and Andromeda meeting: each galaxy is a heavy,
 * softened core carrying a disc of test stars that feel both cores but not each other. Dynamical friction
 * between the cores lets them merge. Toomre & Toomre (1972) used this method for the first galaxy-collision
 * models; it gets tidal tails and bridges right, though not the details a full N-body run would.
 *
 * Units: 1 length unit = 10 kpc, G = 1, 1 mass unit = 10¹² Suns, so 1 velocity unit ≈ 656 km/s and
 * 1 time unit ≈ 0.0149 billion years.
 */

const GYR_PER_UNIT = 0.0149;
const KMS = 1 / 656;

/** Tuned so the first close pass comes after about 4 billion years and the cores merge within 10, in line with van der Marel et al. (2012). */
export const MASS_MW = 1.15;
export const MASS_M31 = 1.45;
const SOFT_CORE = 1.6;     // softening between the cores (their haloes are big)
const SOFT_STAR = 0.9;     // softening a star feels from a core
const FRICTION = 0.035;     // dynamical friction strength between the cores

/** A seeded random number generator, so every run looks the same. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export class GalaxyCollision {
  readonly frames = 201;          // 0 … 10 billion years in 0.05 Gyr steps
  readonly n: number;
  readonly owner: Uint8Array;     // 0 = Milky Way, 1 = Andromeda
  readonly colour: Float32Array;
  readonly size: Float32Array;
  /** Core positions (x,y,z of the Milky Way, then of Andromeda) at the frame last asked for. */
  core = new Float64Array(6);

  private snaps: Float32Array[] = [];
  private coreSnaps: Float64Array[] = [];
  private x: Float64Array; private v: Float64Array;
  private cx = new Float64Array(6); private cv = new Float64Array(6);
  private readonly dt = 0.1;
  private readonly stepsPerFrame: number;

  constructor(n = 3000, seed = 7) {
    this.n = n;
    this.x = new Float64Array(3 * n); this.v = new Float64Array(3 * n);
    this.owner = new Uint8Array(n); this.colour = new Float32Array(3 * n); this.size = new Float32Array(n);
    this.stepsPerFrame = Math.round(0.05 / GYR_PER_UNIT / this.dt);
    const r = rng(seed);
    // the two cores in their centre-of-mass frame: 780 kpc apart, closing at 110 km/s, a little sideways motion
    const M = MASS_MW + MASS_M31, d = 78, vr = 110 * KMS, vt = 50 * KMS;
    const f1 = MASS_M31 / M, f2 = MASS_MW / M;
    this.cx.set([-d * f1, 0, 0, d * f2, 0, 0]);
    this.cv.set([vr * f1, -vt * f1, 0, -vr * f2, vt * f2, 0]);
    const nMw = Math.round(n * MASS_MW / M);
    for (let i = 0; i < n; i++) {
      const g = i < nMw ? 0 : 1;
      this.owner[i] = g;
      const mass = g ? MASS_M31 : MASS_MW;
      const bulge = r() < 0.18;
      // exponential disc (scale 3.5 kpc, cut at 20 kpc) plus a small round bulge
      let rad: number;
      do { rad = -0.35 * Math.log(1 - r() * 0.999) * (g ? 1.15 : 1); } while (rad > 2.0);
      if (bulge) rad *= 0.25;
      const a = r() * Math.PI * 2;
      let px = rad * Math.cos(a), py = rad * Math.sin(a), pz = bulge ? (r() - 0.5) * 0.25 : (r() - 0.5) * 0.04;
      const vc = Math.sqrt((mass * rad * rad) / Math.pow(rad * rad + SOFT_STAR * SOFT_STAR, 1.5));
      let vx = -vc * Math.sin(a), vy = vc * Math.cos(a), vz = 0;
      if (bulge) { vx *= 0.4; vy *= 0.4; }
      // tilt each disc differently: the Milky Way 30°, Andromeda 77° about different axes, spinning opposite ways
      const tilt = g ? 1.34 : 0.52, s = Math.sin(tilt), c = Math.cos(tilt), spin = g ? -1 : 1;
      vx *= spin; vy *= spin;
      if (g === 0) { [py, pz] = [py * c - pz * s, py * s + pz * c]; [vy, vz] = [vy * c - vz * s, vy * s + vz * c]; }
      else { [px, pz] = [px * c - pz * s, px * s + pz * c]; [vx, vz] = [vx * c - vz * s, vx * s + vz * c]; }
      const o = g * 3;
      this.x.set([this.cx[o] + px, this.cx[o + 1] + py, this.cx[o + 2] + pz], 3 * i);
      this.v.set([this.cv[o] + vx, this.cv[o + 1] + vy, this.cv[o + 2] + vz], 3 * i);
      // colours: the Milky Way a cool blue-white, Andromeda warmer; bulges yellow
      const col = bulge ? [1, 0.85, 0.6] : g ? [1, 0.78, 0.62] : [0.65, 0.8, 1];
      // most are drawn as points; a fifth as wide, faint puffs that add up to the glow of the stars too many to draw
      const puff = !bulge && r() < 0.2, k = (0.5 + 0.5 * r()) * (puff ? 0.03 : bulge ? 0.045 : 0.3) * Math.min(1, Math.pow(3200 / n, 0.35));
      this.colour.set([col[0] * k, col[1] * k, col[2] * k], 3 * i);
      this.size[i] = puff ? 0.42 : bulge ? 0.12 : 0.035 + r() * 0.04;
    }
    this.store();
  }

  gyr(frame: number): number { return frame * 0.05; }

  /** Star positions at a frame (0 … frames-1), simulating forward as far as needed; sets `core`. */
  frame(f: number): Float32Array {
    f = Math.max(0, Math.min(this.frames - 1, Math.round(f)));
    while (this.snaps.length <= f) { for (let k = 0; k < this.stepsPerFrame; k++) this.step(); this.store(); }
    this.core.set(this.coreSnaps[f]);
    return this.snaps[f];
  }

  /** How far ahead the simulation has run (frames). */
  get computed(): number { return this.snaps.length; }

  /** Median distance of a galaxy's stars from its core at the frame last asked for (scene units). */
  discRadius(g: 0 | 1): number {
    const p = this.snaps[this.lastFrame()] ?? this.snaps[0];
    const o = g * 3, ds: number[] = [];
    for (let i = 0; i < this.n; i++) if (this.owner[i] === g) ds.push(Math.hypot(p[3 * i] - this.core[o], p[3 * i + 1] - this.core[o + 1], p[3 * i + 2] - this.core[o + 2]));
    ds.sort((a, b) => a - b);
    return ds[ds.length >> 1];
  }

  private lastFrame(): number {
    for (let f = this.coreSnaps.length - 1; f >= 0; f--) if (this.coreSnaps[f].every((v, i) => v === this.core[i])) return f;
    return 0;
  }

  private store(): void {
    const p = new Float32Array(3 * this.n);
    for (let i = 0; i < 3 * this.n; i++) p[i] = this.x[i];
    this.snaps.push(p);
    this.coreSnaps.push(Float64Array.from(this.cx));
  }

  /** One kick-drift-kick leapfrog step. */
  private step(): void {
    const h = this.dt / 2;
    this.kick(h); this.drift(this.dt); this.kick(h);
  }

  private kick(h: number): void {
    const cx = this.cx, cv = this.cv;
    // cores: softened gravity between them, plus friction on their relative motion when they overlap
    const dx = cx[3] - cx[0], dy = cx[4] - cx[1], dz = cx[5] - cx[2];
    const r2 = dx * dx + dy * dy + dz * dz, inv = 1 / Math.pow(r2 + SOFT_CORE * SOFT_CORE, 1.5);
    const fr = FRICTION * Math.exp(-Math.sqrt(r2) / 4);
    const rvx = cv[3] - cv[0], rvy = cv[4] - cv[1], rvz = cv[5] - cv[2];
    const M = MASS_MW + MASS_M31;
    cv[0] += h * (MASS_M31 * dx * inv + fr * rvx * MASS_M31 / M); cv[1] += h * (MASS_M31 * dy * inv + fr * rvy * MASS_M31 / M); cv[2] += h * (MASS_M31 * dz * inv + fr * rvz * MASS_M31 / M);
    cv[3] -= h * (MASS_MW * dx * inv + fr * rvx * MASS_MW / M); cv[4] -= h * (MASS_MW * dy * inv + fr * rvy * MASS_MW / M); cv[5] -= h * (MASS_MW * dz * inv + fr * rvz * MASS_MW / M);
    // stars feel both cores
    const x = this.x, v = this.v, e2 = SOFT_STAR * SOFT_STAR;
    for (let i = 0; i < this.n; i++) {
      const j = 3 * i;
      let ax = 0, ay = 0, az = 0;
      for (let g = 0; g < 2; g++) {
        const o = 3 * g, m = g ? MASS_M31 : MASS_MW;
        const ex = cx[o] - x[j], ey = cx[o + 1] - x[j + 1], ez = cx[o + 2] - x[j + 2];
        const q = ex * ex + ey * ey + ez * ez + e2, k = m / (q * Math.sqrt(q));
        ax += ex * k; ay += ey * k; az += ez * k;
      }
      v[j] += h * ax; v[j + 1] += h * ay; v[j + 2] += h * az;
    }
  }

  private drift(dt: number): void {
    for (let i = 0; i < 6; i++) this.cx[i] += dt * this.cv[i];
    const x = this.x, v = this.v;
    for (let i = 0; i < 3 * this.n; i++) x[i] += dt * v[i];
  }
}
