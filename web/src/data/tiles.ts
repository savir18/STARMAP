import { angSepDeg, radecToVec, type Vec3 } from "../astro/vec";

/** Same rule as pipeline/starmap_data/tiles.py: keep them in step. */
const SIZES: Record<number, number> = { 1: 15, 2: 7.5, 3: 3.75 };

export function tileId(level: number, raDeg: number, decDeg: number): string {
  const size = SIZES[level];
  const bands = Math.round(180 / size);
  const ra = ((raDeg % 360) + 360) % 360;
  const band = Math.min(bands - 1, Math.max(0, Math.floor((decDeg + 90) / size)));
  const centre = -90 + (band + 0.5) * size;
  const cells = Math.max(1, Math.floor((360 * Math.cos((centre * Math.PI) / 180)) / size + 0.5));
  const cell = Math.min(cells - 1, Math.floor((ra / 360) * cells));
  return `${band}-${cell}`;
}

export interface TileEntry { id: string; file: string; count: number; bytes: number; centre: [number, number]; radius: number; vec: Vec3; key: string; gmax: number; level: number }
export interface TileLevel { level: number; gmin: number; gmax: number; tiles: TileEntry[] }

/**
 * Which faint-star tiles to load for the current view, and which to drop
 * when too many stars are loaded (least recently in view first).
 */
export class TileSet {
  readonly levels: TileLevel[];
  readonly columns: { name: string; dtype: string }[];
  readonly release: string;
  readonly refEpoch: number;
  private loaded = new Map<string, { stars: number; lastWanted: number }>();
  private clock = 0;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  constructor(json: any, private budget = 1_500_000) {
    this.release = String(json?.release ?? "");
    this.refEpoch = Number(json?.ref_epoch);
    this.columns = Array.isArray(json?.columns) ? json.columns : [];
    this.levels = (Array.isArray(json?.levels) ? json.levels : []).map((l: TileLevel) => ({
      level: l.level, gmin: l.gmin, gmax: l.gmax,
      tiles: (l.tiles ?? []).map((t: TileEntry) => ({
        ...t, vec: radecToVec(t.centre[0], t.centre[1]), key: `${l.level}/${t.id}`, gmax: l.gmax, level: l.level,
      })),
    }));
  }

  /** Tiles of one level that overlap a view cone. */
  wanted(level: number, centre: Vec3, viewRadiusDeg: number): TileEntry[] {
    const lvl = this.levels.find((l) => l.level === level);
    if (!lvl) return [];
    return lvl.tiles.filter((t) => angSepDeg(t.vec, centre) <= viewRadiusDeg + t.radius);
  }

  isLoaded(key: string): boolean { return this.loaded.has(key); }
  markLoaded(key: string, stars: number): void { this.loaded.set(key, { stars, lastWanted: ++this.clock }); }
  touch(keys: string[]): void { const c = ++this.clock; for (const k of keys) { const e = this.loaded.get(k); if (e) e.lastWanted = c; } }
  loadedStars(): number { let n = 0; for (const e of this.loaded.values()) n += e.stars; return n; }

  /** Drop tiles until within budget, never ones in `keep`. Returns the dropped keys. */
  evict(keep: string[]): string[] {
    const keepSet = new Set(keep);
    const dropped: string[] = [];
    const order = [...this.loaded.entries()].filter(([k]) => !keepSet.has(k)).sort((a, b) => a[1].lastWanted - b[1].lastWanted);
    for (const [k] of order) {
      if (this.loadedStars() <= this.budget) break;
      this.loaded.delete(k);
      dropped.push(k);
    }
    return dropped;
  }
}
