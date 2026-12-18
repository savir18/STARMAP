import { DEG } from "../astro/vec";

/** Smooth start and stop (cubic). */
export const easeInOut = (t: number): number =>
  t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export interface Centre { lon: number; lat: number }

const toVec = (c: Centre): [number, number, number] => {
  const lo = c.lon * DEG, la = c.lat * DEG;
  return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
};
const toCentre = (v: [number, number, number]): Centre => {
  const lon = Math.atan2(v[1], v[0]) / DEG;
  return { lon: (lon + 360) % 360, lat: Math.asin(Math.max(-1, Math.min(1, v[2]))) / DEG };
};

/** Camera glide from one view centre (and field of view) to another, along a great circle. */
export class Slew {
  private a: [number, number, number];
  private b: [number, number, number];
  private omega: number;

  constructor(from: Centre, private to: Centre, private fov0: number, private fov1: number,
              private ms: number, private t0: number) {
    this.a = toVec(from);
    this.b = toVec(to);
    const dot = this.a[0] * this.b[0] + this.a[1] * this.b[1] + this.a[2] * this.b[2];
    this.omega = Math.acos(Math.max(-1, Math.min(1, dot)));
  }

  at(now: number): { centre: Centre; fov: number; done: boolean } {
    const raw = this.ms <= 0 ? 1 : (now - this.t0) / this.ms;
    if (raw >= 1) return { centre: { ...this.to, lon: ((this.to.lon % 360) + 360) % 360 }, fov: this.fov1, done: true };
    const t = easeInOut(raw);
    let v: [number, number, number];
    if (this.omega < 1e-6) v = this.b;
    else {
      const s = Math.sin(this.omega);
      const ka = Math.sin((1 - t) * this.omega) / s, kb = Math.sin(t * this.omega) / s;
      v = [ka * this.a[0] + kb * this.b[0], ka * this.a[1] + kb * this.b[1], ka * this.a[2] + kb * this.b[2]];
    }
    // zoom out a little on long moves, so the eye can follow where it is going
    const lift = Math.min(1.6, 1 + this.omega / Math.PI);
    const fov = Math.exp(Math.log(this.fov0) + (Math.log(this.fov1) - Math.log(this.fov0)) * t) * (1 + (lift - 1) * Math.sin(Math.PI * t));
    return { centre: toCentre(v), fov, done: false };
  }
}

/** Keeps a drag moving after release and lets it coast to a stop. Units are pixels and ms. */
export class Glide {
  private vx = 0;
  private vy = 0;
  private lastT = 0;
  active = false;

  track(dx: number, dy: number, t: number): void {
    const dt = Math.max(1, t - this.lastT);
    if (this.lastT && dt < 100) {
      const k = 0.6; // smooth the speed estimate
      this.vx = k * (dx / dt) + (1 - k) * this.vx;
      this.vy = k * (dy / dt) + (1 - k) * this.vy;
    } else { this.vx = dx / 16; this.vy = dy / 16; }
    this.lastT = t;
    this.active = false;
  }

  release(t: number): void {
    const speed = Math.hypot(this.vx, this.vy);
    this.active = t - this.lastT < 80 && speed > 0.05;
    if (!this.active) this.stop();
  }

  stop(): void { this.vx = 0; this.vy = 0; this.active = false; this.lastT = 0; }

  step(dt: number): { dx: number; dy: number } {
    if (!this.active) return { dx: 0, dy: 0 };
    const out = { dx: this.vx * dt, dy: this.vy * dt };
    const decay = Math.exp(-dt / 260);
    this.vx *= decay; this.vy *= decay;
    if (Math.hypot(this.vx, this.vy) < 0.01) this.stop();
    return out;
  }
}

/** True when the visitor asked their system for less motion. */
export const prefersReducedMotion = (): boolean => {
  try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
};
