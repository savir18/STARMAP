/** Smooth random fields for the moving backgrounds: value noise, layers of it, noise bent by itself, and flow made from it. */

const hash = (x: number, y: number): number => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Value noise, 0..1. */
export function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1);
  return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b;
}
/** Four layers of noise, each finer and fainter, 0..1. */
export function fbm(x: number, y: number): number {
  let s = 0, a = 0.5;
  for (let k = 0; k < 4; k++) { s += a * noise(x, y); x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= 0.5; }
  return s / 0.9375;
}
/** Domain warping: noise read at a place that other noise has moved. It makes the folds and streamers of a nebula. */
export function warped(x: number, y: number): { v: number; q: number } {
  const qx = fbm(x, y), qy = fbm(x + 5.2, y + 1.3);
  const rx = fbm(x + 3 * qx + 1.7, y + 3 * qy + 9.2), ry = fbm(x + 3 * qx + 8.3, y + 3 * qy + 2.8);
  return { v: fbm(x + 3 * rx, y + 3 * ry), q: Math.hypot(qx, qy) / Math.SQRT2 };
}
/** Curl noise: the direction of a flow that swirls but never piles up or thins out (its divergence is nought). */
export function curl(x: number, y: number, t: number): [number, number] {
  const e = 0.01, f = (a: number, b: number) => noise(a + t, b - t * 0.6) + 0.5 * noise(a * 2.1 - t, b * 2.1 + 7.7);
  return [(f(x, y + e) - f(x, y - e)) / (2 * e), -(f(x + e, y) - f(x - e, y)) / (2 * e)];
}
