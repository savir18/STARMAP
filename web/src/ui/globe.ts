/** The halftone sky globe of the title page, and the same globe in letters on the start-up screen. */

/** One dot of the globe: screen offset from the centre (in radii), and size and brightness (0..1). */
export interface GlobeDot { x: number; y: number; v: number }

const TILT = 0.3, ROLL = -0.5, CR = Math.cos(ROLL), SR = Math.sin(ROLL), CT = Math.cos(TILT), ST = Math.sin(TILT);

/** Brightness of a celestial sphere seen from outside: the Milky Way's band, shaded towards the limb. Null off its edge. */
export function globeValue(x: number, y: number, spin: number): number | null {
  const r2 = x * x + y * y;
  if (r2 > 1) return null;
  const z = Math.sqrt(1 - r2), nx = x * CR - y * SR, ny = -(x * SR + y * CR), y1 = ny * CT - z * ST, z1 = ny * ST + z * CT;
  const lat = Math.asin(Math.max(-1, Math.min(1, y1))), lon = Math.atan2(nx, z1) + spin;
  const band = Math.exp(-((lat / 0.22) ** 2)) * (0.55 + 0.45 * Math.cos(lon));
  const grain = 0.5 + 0.5 * Math.sin(lon * 9.1 + lat * 13.7) * Math.cos(lon * 4.3 - lat * 7.9);
  return Math.min(1, band * (0.75 + 0.5 * grain) + 0.16) * (0.35 + 0.65 * z);
}

/** A grid of dots, `n` from the middle to the edge. `spin` turns the sphere (radians). */
export function globeDots(n: number, spin: number): GlobeDot[] {
  const dots: GlobeDot[] = [];
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const v = globeValue(i / n, j / n, spin); if (v !== null) dots.push({ x: i / n, y: j / n, v }); }
  return dots;
}
