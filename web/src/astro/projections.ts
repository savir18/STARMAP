import { DEG, type Vec3 } from "./vec";

const SQRT2 = Math.SQRT2;

/** Solve 2θ + sin 2θ = π sin φ by Newton's method. */
function mollweideTheta(latRad: number): number {
  if (Math.abs(Math.abs(latRad) - Math.PI / 2) < 1e-12) return Math.sign(latRad) * Math.PI / 2;
  const target = Math.PI * Math.sin(latRad);
  let t = latRad;
  for (let i = 0; i < 50; i++) {
    const f = 2 * t + Math.sin(2 * t) - target;
    const df = 2 + 2 * Math.cos(2 * t);
    if (df < 1e-15) break;
    const step = f / df;
    t -= step;
    if (Math.abs(step) < 1e-15) break;
  }
  return t;
}

/** Equal-area Mollweide. lon in [-180, 180], centred on 0. */
export function mollweide(lonDeg: number, latDeg: number): { x: number; y: number } {
  const t = mollweideTheta(latDeg * DEG);
  return { x: (2 * SQRT2 / Math.PI) * lonDeg * DEG * Math.cos(t), y: SQRT2 * Math.sin(t) };
}

export function mollweideInverse(x: number, y: number): { lon: number; lat: number } | null {
  if ((x * x) / 8 + (y * y) / 2 > 1 + 1e-12) return null;
  const t = Math.asin(Math.max(-1, Math.min(1, y / SQRT2)));
  const lat = Math.asin(Math.max(-1, Math.min(1, (2 * t + Math.sin(2 * t)) / Math.PI)));
  const c = Math.cos(t);
  const lon = c < 1e-12 ? 0 : (Math.PI * x) / (2 * SQRT2 * c);
  return { lon: lon / DEG, lat: lat / DEG };
}

/** Stereographic projection from -z onto the plane tangent at +z. */
export function stereographic(v: Vec3): { x: number; y: number } | null {
  const d = 1 + v[2];
  if (d < 1e-9) return null;
  return { x: v[0] / d, y: v[1] / d };
}

export function stereographicInverse(x: number, y: number): Vec3 {
  const r2 = x * x + y * y;
  return [(2 * x) / (1 + r2), (2 * y) / (1 + r2), (1 - r2) / (1 + r2)];
}
