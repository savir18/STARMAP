// Star charts as SVG, drawn from the same data as the live map. Used on the pages and on the pictures shown when a link is shared.
import { hex, type Facts, type Star } from "./facts";

const RAD = Math.PI / 180;
export interface ChartOptions {
  w: number; h: number; centre: [number, number];
  /** Degrees across the shorter side. */
  span: number;
  lit?: string; ring?: { at: [number, number]; label: string }; labels?: number; label: string;
  /** Where the middle of the chart falls, as a share of the width (the share pictures leave room for words). */
  at?: number; names?: boolean; faintest?: number;
}
/** Stereographic: shapes keep their form even in wide constellations. North up, east left, as on the sky. */
export function projector([ra0, dec0]: [number, number]): (ra: number, dec: number) => [number, number] | null {
  const s0 = Math.sin(dec0 * RAD), c0 = Math.cos(dec0 * RAD);
  return (ra, dec) => {
    const a = (ra - ra0) * RAD, s = Math.sin(dec * RAD), c = Math.cos(dec * RAD), cosc = s0 * s + c0 * c * Math.cos(a);
    if (cosc < -0.2) return null;
    const k = 2 / (1 + cosc);
    return [(-k * c * Math.sin(a)) / RAD, (-k * (c0 * s - s0 * c * Math.cos(a))) / RAD];
  };
}
/** The middle of a figure as it is drawn, and how wide and tall it is there, in degrees. */
export function extent(lines: [number, number][][], centre: [number, number]): { shift: [number, number]; w: number; h: number } {
  const p = projector(centre), pts = lines.flat().map(([r, d]) => p(r, d)).filter((q): q is [number, number] => !!q), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { shift: [(x0 + x1) / 2, (y0 + y1) / 2], w: x1 - x0, h: y1 - y0 };
}
export const escapeHtml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n1 = (v: number) => String(Math.round(v * 10) / 10);

export function chart(all: Facts[], stars: Star[], o: ChartOptions): string {
  const p = projector(o.centre), lit = all.find((f) => f.id === o.lit), ex = lit ? extent(lit.lines, o.centre) : { shift: [0, 0] as [number, number], w: 0, h: 0 };
  const scale = lit ? Math.min((o.h * 0.76) / Math.max(ex.h, 7), (o.w * (o.at ? 0.5 : 0.78)) / Math.max(ex.w, 7)) : o.h / o.span;
  const mx = o.w * (o.at ?? 0.5), my = o.h / 2, u = Math.min(o.w, o.h) / 700;
  const xy = (ra: number, dec: number): [number, number] | null => { const q = p(ra, dec); return q && [mx + (q[0] - ex.shift[0]) * scale, my + (q[1] - ex.shift[1]) * scale]; };
  const inside = ([x, y]: [number, number], pad = 0) => x > -pad && y > -pad && x < o.w + pad && y < o.h + pad;
  const path = (f: Facts): string => f.lines.map((l) => {
    const q = l.map(([r, d]) => xy(r, d)); if (q.some((v) => !v) || !q.some((v) => inside(v!, 60))) return "";
    return `M${q.map((v) => `${n1(v![0])} ${n1(v![1])}`).join("L")}`;
  }).join("");
  const dim = all.filter((f) => f.id !== o.lit).map(path).join("");
  const dots: string[] = [], named: { s: Star; x: number; y: number; r: number }[] = [], limit = o.faintest ?? (scale > 16 ? 6.5 : scale > 11 ? 5.6 : 5);
  for (const s of stars) {
    if (s.g > limit) break;
    const q = xy(s.ra, s.dec); if (!q || !inside(q, 4)) continue;
    const mine = !o.lit || s.con === o.lit, r = Math.max(0.7, (6.9 - s.g) * 0.95) * u;
    dots.push(`<circle cx="${n1(q[0])}" cy="${n1(q[1])}" r="${n1(r)}" fill="${hex(s.rgb)}"${mine ? "" : ' opacity=".5"'}/>`);
    if (s.name && mine) named.push({ s, x: q[0], y: q[1], r });
  }
  // names go beside their stars, wherever there is room; a name with no room is left out
  const size = 17 * u, boxes: [number, number, number, number][] = [], words: string[] = [];
  const put = (text: string, x: number, y: number, r: number, cls: string): void => {
    const tw = text.length * size * 0.56;
    for (const [dx, dy, anchor] of [[r + 7 * u, size * 0.34, "start"], [-r - 7 * u, size * 0.34, "end"], [0, -r - 8 * u, "middle"], [0, r + size + 3 * u, "middle"]] as [number, number, string][]) {
      const left = x + dx - (anchor === "end" ? tw : anchor === "middle" ? tw / 2 : 0), top = y + dy - size, box: [number, number, number, number] = [left, top, left + tw, top + size * 1.25];
      if (box[0] < 6 || box[2] > o.w - 6 || box[1] < 4 || box[3] > o.h - 4 || boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      boxes.push(box); words.push(`<text class="${cls}" x="${n1(x + dx)}" y="${n1(y + dy)}"${anchor === "start" ? "" : ` text-anchor="${anchor}"`}>${escapeHtml(text)}</text>`); return;
    }
  };
  let ring = "";
  if (o.ring) {
    const q = xy(...o.ring.at)!, r = 21 * u; boxes.push([q[0] - r, q[1] - r, q[0] + r, q[1] + r]);
    ring = `<circle class="ring" cx="${n1(q[0])}" cy="${n1(q[1])}" r="${n1(r)}"/><circle class="mark" cx="${n1(q[0])}" cy="${n1(q[1])}" r="${n1(2.6 * u)}"/>`;
    put(o.ring.label, q[0], q[1], r, "t gold");
  }
  if (o.names !== false) for (const { s, x, y, r } of named.slice(0, o.labels ?? 7)) if (s.name !== o.ring?.label) put(s.name, x, y, r, "t");
  if (!o.lit) for (const f of all) { // the names of the constellations round about
    const v = f.lines.flat().map(([r, d]) => xy(r, d)).filter((q): q is [number, number] => !!q), seen = v.filter((q) => inside(q));
    if (seen.length < 3 || seen.length < v.length * 0.4) continue;
    put(f.name, seen.reduce((a, q) => a + q[0], 0) / seen.length, seen.reduce((a, q) => a + q[1], 0) / seen.length, 0, "t con");
  }
  return `<svg class="chart" viewBox="0 0 ${o.w} ${o.h}" role="img" aria-label="${escapeHtml(o.label)}" style="--s:${n1(size)}px"><path class="dim" d="${dim}"/>${lit ? `<path class="lit" d="${path(lit)}"/>` : ""}<g>${dots.join("")}</g>${ring}${words.join("")}</svg>`;
}
