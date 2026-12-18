import { DEG } from "../astro/vec";

/**
 * Grid of declination bands, each split into RA cells of roughly equal area.
 * Queries collect candidate cells, then test each star exactly.
 */
export class SkyIndex {
  private readonly bands: number;
  private readonly cellsPerBand: number[];
  private readonly bandStart: number[];
  private readonly cellStart: Int32Array;
  private readonly items: Int32Array;
  private readonly xyz: Float64Array;

  constructor(ra: Float64Array, dec: Float64Array, private readonly cellDeg = 1) {
    const n = ra.length;
    this.bands = Math.ceil(180 / cellDeg);
    this.cellsPerBand = [];
    this.bandStart = [];
    let total = 0;
    for (let b = 0; b < this.bands; b++) {
      const lo = -90 + b * cellDeg, hi = Math.min(90, lo + cellDeg);
      const widest = lo <= 0 && hi >= 0 ? 0 : Math.min(Math.abs(lo), Math.abs(hi));
      const cells = Math.max(1, Math.floor((360 * Math.cos(widest * DEG)) / cellDeg));
      this.cellsPerBand.push(cells);
      this.bandStart.push(total);
      total += cells;
    }
    this.xyz = new Float64Array(3 * n);
    const cellOf = new Int32Array(n);
    const counts = new Int32Array(total + 1);
    for (let i = 0; i < n; i++) {
      const a = ra[i] * DEG, d = dec[i] * DEG, c = Math.cos(d);
      this.xyz[3 * i] = c * Math.cos(a);
      this.xyz[3 * i + 1] = c * Math.sin(a);
      this.xyz[3 * i + 2] = Math.sin(d);
      cellOf[i] = this.cell(ra[i], dec[i]);
      counts[cellOf[i] + 1]++;
    }
    for (let k = 0; k < total; k++) counts[k + 1] += counts[k];
    this.cellStart = counts.slice();
    this.items = new Int32Array(n);
    const fill = counts.slice(0, total);
    for (let i = 0; i < n; i++) this.items[fill[cellOf[i]]++] = i;
  }

  private band(dec: number): number {
    return Math.min(this.bands - 1, Math.max(0, Math.floor((dec + 90) / this.cellDeg)));
  }

  private cell(ra: number, dec: number): number {
    const b = this.band(dec);
    const cells = this.cellsPerBand[b];
    const r = ((ra % 360) + 360) % 360;
    return this.bandStart[b] + Math.min(cells - 1, Math.floor((r / 360) * cells));
  }

  /** Indices of stars within radiusDeg of (raDeg, decDeg). */
  query(raDeg: number, decDeg: number, radiusDeg: number): number[] {
    const out: number[] = [];
    const a = raDeg * DEG, d = decDeg * DEG, c = Math.cos(d);
    const cx = c * Math.cos(a), cy = c * Math.sin(a), cz = Math.sin(d);
    const cosR = Math.cos(radiusDeg * DEG);
    const decLo = decDeg - radiusDeg, decHi = decDeg + radiusDeg;
    const nearPole = decHi >= 90 || decLo <= -90;
    const s = Math.sin(radiusDeg * DEG) / Math.cos(decDeg * DEG);
    const halfWidth = nearPole || s >= 1 ? 180 : Math.asin(s) / DEG;
    for (let b = this.band(Math.max(-90, decLo)); b <= this.band(Math.min(90, decHi)); b++) {
      const cells = this.cellsPerBand[b];
      const start = this.bandStart[b];
      const visit = (k: number) => {
        for (let p = this.cellStart[start + k]; p < this.cellStart[start + k + 1]; p++) {
          const i = this.items[p];
          const dotp = this.xyz[3 * i] * cx + this.xyz[3 * i + 1] * cy + this.xyz[3 * i + 2] * cz;
          if (dotp >= cosR - 1e-15) out.push(i);
        }
      };
      if (halfWidth >= 180) {
        for (let k = 0; k < cells; k++) visit(k);
        continue;
      }
      const w = 360 / cells;
      const k0 = Math.floor((raDeg - halfWidth) / w);
      const k1 = Math.floor((raDeg + halfWidth) / w);
      if (k1 - k0 + 1 >= cells) {
        for (let k = 0; k < cells; k++) visit(k);
      } else {
        for (let k = k0; k <= k1; k++) visit(((k % cells) + cells) % cells);
      }
    }
    return out;
  }

  /** Closest star within maxDeg that passes `accept`, or -1. */
  nearest(raDeg: number, decDeg: number, maxDeg: number, accept?: (i: number) => boolean): number {
    const a = raDeg * DEG, d = decDeg * DEG, c = Math.cos(d);
    const cx = c * Math.cos(a), cy = c * Math.sin(a), cz = Math.sin(d);
    let best = -1, bestDot = -2;
    for (const i of this.query(raDeg, decDeg, maxDeg)) {
      if (accept && !accept(i)) continue;
      const dotp = this.xyz[3 * i] * cx + this.xyz[3 * i + 1] * cy + this.xyz[3 * i + 2] * cz;
      if (dotp > bestDot) { bestDot = dotp; best = i; }
    }
    return best;
  }
}
