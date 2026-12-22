export interface LabelRequest {
  text: string;
  x: number;           // anchor (the object), screen px
  y: number;
  priority: number;    // lower = more important
  font?: string;
  colour?: string;
  offset?: number;     // gap between the object and its label
}
export interface PlacedLabel extends LabelRequest { x: number; y: number; w: number; h: number; anchorX: number; anchorY: number }
export interface Rect { x: number; y: number; w: number; h: number }

const H = 14;

/**
 * Collects labels from every layer, then places them by priority so that none
 * overlap each other or the on-screen controls, trying four sides of each object.
 */
export class LabelPlacer {
  private reqs: LabelRequest[] = [];
  constructor(private width: number, private height: number, private measure: (text: string, font?: string) => number,
              private avoid: Rect[] = [], private budget = Infinity, private lineH = H) {}

  add(r: LabelRequest): void { this.reqs.push(r); }

  layout(): PlacedLabel[] {
    const placed: PlacedLabel[] = [];
    const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    const sorted = [...this.reqs].sort((a, b) => a.priority - b.priority);
    // the objects themselves: a label must not cover another object's dot
    const dots: (Rect & { owner: LabelRequest })[] = sorted.map((r) => ({ x: r.x - 4, y: r.y - 4, w: 8, h: 8, owner: r }));
    for (const r of sorted) {
      if (placed.length >= this.budget) break;
      // two objects almost on top of each other: label only the more important one
      if (placed.some((p) => Math.hypot(p.anchorX - r.x, p.anchorY - r.y) < 8)) continue;
      const w = this.measure(r.text, r.font) + 2, g = r.offset ?? 6;
      const H = this.lineH;
      const tries: [number, number][] = [
        [r.x + g, r.y - H + 2], [r.x - g - w, r.y - H + 2], [r.x + g, r.y + 4], [r.x - w / 2, r.y + g + 2],
      ];
      for (const [x0, y0] of tries) {
        const x = Math.min(Math.max(x0, 2), this.width - w - 2);
        const y = Math.min(Math.max(y0, 2), this.height - H - 2);
        const box = { x, y, w, h: H };
        if (this.avoid.some((a) => hit(box, a)) || placed.some((p) => hit(box, p))) continue;
        if (dots.some((d) => d.owner !== r && hit(box, d))) continue;
        placed.push({ ...r, ...box, anchorX: r.x, anchorY: r.y });
        break;
      }
    }
    return placed;
  }
}
