import type { Catalog } from "../data/catalog";
import type { NameEntry } from "../data/search";
import type { SolarBody } from "../astro/planets";
import type { DeepSky } from "../data/dso";
import { LabelPlacer, type Rect } from "./labels";

const MONO = "'DM Mono', ui-monospace, monospace";
const STAR_FONT = `12px ${MONO}`;
const CONST_FONT = `500 10px ${MONO}`;
const starLabelText = (s: OverlayState) => s.selectedLabel;
import { mat3MulVec, mat3Transpose, EQ_TO_GAL, type Mat3 } from "../astro/galactic";
import { propagate } from "../astro/motion";
import { DEG, angSepDeg, normalize, radecToVec, type Vec3 } from "../astro/vec";
import type { Camera } from "./camera";

export interface ConstellationFigure {
  id: string;
  name: string;
  label: [number, number] | null;
  lines: [number, number][][];
  /** Catalogue index of the star at each vertex (-1 if none), so lines follow time travel. */
  stars?: number[][];
}

export interface OverlayState {
  cat: Catalog | null;
  names: NameEntry[];
  constellations: ConstellationFigure[];
  years: number;
  /** The selected star: in the base catalogue or in a sky tile. */
  selectedRef: { cat: Catalog; i: number } | null;
  limitMag: number;
  showGrid: boolean;
  showLines: boolean;
  showNames: boolean;
  showConstNames: boolean;
  /** a constellation to pick out (the quiz): its lines drawn bold in amber, the rest faint */
  focusConst?: string | null;
  red: boolean;
  bodies: SolarBody[];
  selectedBody: string;
  /** Screen areas covered by controls; labels avoid them. */
  avoid: Rect[];
  /** Base-catalogue stars matched by "Find stars", circled on the sky. */
  highlights: number[];
  /** Label for the selected star. */
  selectedLabel: string;
  dso: DeepSky[];
  showDso: boolean;
  selectedDso: string;
  /** Black holes and planets found by Gaia. */
  marks?: { kind: "bh" | "planet"; key: string; label: string; ra: number; dec: number }[];
  selectedMark?: string;
}

const PLANET_COLOURS: Record<string, string> = {
  Mercury: "#c9b8a6", Venus: "#fff2c8", Mars: "#ff8a5c", Jupiter: "#f3dcb0", Saturn: "#e8d08a",
  Uranus: "#a8e3ef", Neptune: "#7fa6ff",
};

type Pt = { x: number; y: number } | null;

const EPS = 23.4392911 * DEG;

export class Overlay {
  private ctx: CanvasRenderingContext2D;
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }

  private colour(kind: "grid" | "line" | "ecl" | "gal" | "label" | "const" | "horizon" | "sel" | "sun"): string {
    if (this.redMode) {
      return { grid: "rgba(150,0,0,.35)", line: "rgba(200,30,30,.55)", ecl: "rgba(170,20,20,.5)",
        gal: "rgba(140,0,0,.45)", label: "rgba(230,60,60,.85)", const: "rgba(190,40,40,.6)",
        horizon: "rgba(220,40,40,.9)", sel: "rgba(255,60,60,1)", sun: "rgba(255,80,80,1)" }[kind];
    }
    return { grid: "rgba(63,208,224,.13)", line: "rgba(63,208,224,.4)", ecl: "rgba(242,179,61,.42)",
      gal: "rgba(150,140,255,.3)", label: "rgba(216,227,234,.92)", const: "rgba(143,165,179,.8)",
      horizon: "rgba(140,220,170,.9)", sel: "rgba(242,179,61,1)", sun: "rgba(242,190,90,1)" }[kind];
  }
  private redMode = false;
  /** Bigger labels for a projector (1 = normal). */
  labelScale = 1;
  private big(font: string): string { return this.labelScale === 1 ? font : font.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${(Number(n) * this.labelScale).toFixed(1)}px`); }

  draw(cam: Camera, s: OverlayState): void {
    const ctx = this.ctx, dpr = this.canvas.width / Math.max(1, cam.width);
    this.redMode = s.red;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cam.width, cam.height);
    const m = cam.matrix();
    // labels hide below the ground, except in phone VR where the whole sky is shown
    const zenith = cam.mode === "horizon" && !cam.perspective ? mat3MulVec(mat3Transpose(cam.base()), [0, 0, 1]) : null;
    const proj = (v: Vec3): Pt => cam.project(v, m);
    // Labels skip anything below the horizon; lines are hidden by the ground instead.
    const projLabel = (v: Vec3): Pt => (zenith && v[0] * zenith[0] + v[1] * zenith[1] + v[2] * zenith[2] < 0 ? null : proj(v));

    if (cam.mode === "map") this.mapOutline(cam);
    if (s.showGrid) this.grid(cam, proj);
    if (s.showGrid) {
      this.circle(proj, cam, (t) => [Math.cos(t), Math.cos(EPS) * Math.sin(t), Math.sin(EPS) * Math.sin(t)], this.colour("ecl"), [6, 4]);
      const g2e = mat3Transpose(EQ_TO_GAL);
      this.circle(proj, cam, (t) => mat3MulVec(g2e, [Math.cos(t), Math.sin(t), 0]), this.colour("gal"), [2, 4]);
    }
    const area = cam.width * cam.height;
    const labels = new LabelPlacer(cam.width, cam.height, (t, font) => { ctx.font = this.big(font ?? STAR_FONT); return ctx.measureText(t).width; },
      s.avoid, Math.max(8, Math.round(area / 16000 / this.labelScale ** 2)), 14 * this.labelScale);
    if (s.showLines && s.cat) this.constellationLines(cam, proj, s);
    if (s.showConstNames && cam.effectiveFieldDeg() < 200) this.constellationNames(cam, projLabel, s, labels);
    if (s.showDso) this.deepSky(cam, projLabel, s, labels);
    if (s.marks?.length) this.gaiaMarks(cam, projLabel, s, labels);
    this.solarSystem(cam, proj, projLabel, s, labels);
    if (cam.mode === "horizon") this.horizon(cam, proj);
    if (s.showNames && s.cat) this.starLabels(cam, projLabel, s, labels);
    if (s.highlights.length && s.cat) {
      ctx.strokeStyle = this.redMode ? "rgba(255,90,90,.7)" : "rgba(255,211,106,.7)";
      ctx.lineWidth = 1;
      for (const i of s.highlights) {
        const p = projLabel(this.starPos(i, s));
        if (!p || p.x < -8 || p.y < -8 || p.x > cam.width + 8 || p.y > cam.height + 8) continue;
        ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, 2 * Math.PI); ctx.stroke();
      }
      for (const i of s.highlights.slice(0, 40)) {
        const n = s.names.find((e) => e.index === i);
        const p = projLabel(this.starPos(i, s));
        if (n?.name && p) labels.add({ text: n.name, x: p.x, y: p.y, priority: 5 + s.cat.g[i], font: STAR_FONT, colour: "rgba(255,211,106,.95)" });
      }
    }
    if (s.selectedRef) {
      this.selection(proj, s);
      const p = proj(this.posOf(s.selectedRef.cat, s.selectedRef.i, s.years));
      if (p) labels.add({ text: starLabelText(s), x: p.x, y: p.y, priority: -1, offset: 13, font: `500 12px ${MONO}`, colour: this.colour("sel") });
    }
    for (const l of labels.layout()) {
      ctx.font = this.big(l.font ?? STAR_FONT);
      ctx.fillStyle = l.colour ?? this.colour("label");
      ctx.fillText(l.text, l.x + 1, l.y + 11 * this.labelScale);
    }
  }

  private stroke(points: Pt[], cam: Camera, colour: string, dash: number[] = [], width = 1): void {
    const ctx = this.ctx, jump = Math.min(cam.width, cam.height) * 0.4;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    let prev: Pt = null;
    for (const p of points) {
      if (p && prev && Math.hypot(p.x - prev.x, p.y - prev.y) < jump) ctx.lineTo(p.x, p.y);
      else if (p) ctx.moveTo(p.x, p.y);
      prev = p;
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private circle(proj: (v: Vec3) => Pt, cam: Camera, f: (t: number) => Vec3, colour: string, dash: number[] = [], width = 1) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 360; i += 1) pts.push(proj(f(i * DEG)));
    this.stroke(pts, cam, colour, dash, width);
  }

  private mapOutline(cam: Camera): void {
    const ctx = this.ctx, k = cam.scale();
    ctx.strokeStyle = this.colour("grid");
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cam.width / 2, cam.height / 2 + cam.mapOffsetY * k, 2 * Math.SQRT2 * k, Math.SQRT2 * k, 0, 0, 2 * Math.PI);
    ctx.stroke();
  }

  private grid(cam: Camera, proj: (v: Vec3) => Pt): void {
    const toSky = mat3Transpose(cam.base());
    const colour = this.colour("grid");
    const lonStep = cam.mode === "map" ? 30 : cam.fieldDeg() < 30 ? 5 : 15;
    const latStep = cam.mode === "map" ? 30 : cam.fieldDeg() < 30 ? 5 : 15;
    for (let lon = 0; lon < 360; lon += lonStep) {
      const pts: Pt[] = [];
      for (let lat = -90; lat <= 90; lat += 1) pts.push(proj(mat3MulVec(toSky, radecToVec(lon, lat))));
      this.stroke(pts, cam, colour);
    }
    for (let lat = -90 + latStep; lat < 90; lat += latStep) {
      if (cam.mode === "horizon" && lat === 0) continue;
      const pts: Pt[] = [];
      for (let lon = 0; lon <= 360; lon += 1) pts.push(proj(mat3MulVec(toSky, radecToVec(lon, lat))));
      this.stroke(pts, cam, colour);
    }
  }

  private posOf(c: Catalog, i: number, years: number): Vec3 {
    if (!years) return radecToVec(c.ra[i], c.dec[i]);
    const p = propagate(c.ra[i], c.dec[i], c.pmra[i], c.pmdec[i], NaN, NaN, years);
    return radecToVec(p.ra, p.dec);
  }

  private starPos(i: number, s: OverlayState): Vec3 {
    const c = s.cat!;
    if (!s.years) return radecToVec(c.ra[i], c.dec[i]);
    const p = propagate(c.ra[i], c.dec[i], c.pmra[i], c.pmdec[i], NaN, NaN, s.years);
    return radecToVec(p.ra, p.dec);
  }

  private constellationLines(cam: Camera, proj: (v: Vec3) => Pt, s: OverlayState): void {
    const colour = this.colour("line");
    const focus = s.focusConst ?? null;
    for (const f of s.constellations) {
      const mine = focus !== null && f.id === focus;
      const col = focus === null ? colour : mine ? (s.red ? "rgba(255,90,90,1)" : "rgba(242,179,61,.95)") : (s.red ? "rgba(255,80,80,.12)" : "rgba(63,208,224,.13)");
      f.lines.forEach((seg, si) => {
        const verts: Vec3[] = seg.map(([ra, dec], vi) => {
          const idx = f.stars?.[si]?.[vi] ?? -1;
          return idx >= 0 ? this.starPos(idx, s) : radecToVec(ra, dec);
        });
        for (let i = 0; i + 1 < verts.length; i++) {
          const a = verts[i], b = verts[i + 1];
          const steps = Math.max(2, Math.ceil(angSepDeg(a, b)));
          const pts: Pt[] = [];
          for (let k = 0; k <= steps; k++) {
            const t = k / steps;
            pts.push(proj(normalize([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])));
          }
          // shorten the ends so lines don't run through the star discs
          this.stroke(pts, cam, col, [], mine ? 2.2 : 0.9);
        }
      });
    }
  }

  private constellationNames(cam: Camera, proj: (v: Vec3) => Pt, s: OverlayState, labels: LabelPlacer): void {
    for (const f of s.constellations) {
      if (!f.label) continue;
      const p = proj(radecToVec(f.label[0], f.label[1]));
      if (!p || p.x < 0 || p.y < 0 || p.x > cam.width || p.y > cam.height) continue;
      labels.add({ text: f.name.toUpperCase(), x: p.x, y: p.y + 6, priority: 300, offset: 0,
        font: CONST_FONT, colour: this.colour("const") });
    }
  }

  private horizon(cam: Camera, proj: (v: Vec3) => Pt): void {
    const ctx = this.ctx;
    const toSky = mat3Transpose(cam.base());
    if (cam.perspective) { this.horizonLine(cam, proj, toSky); return; }
    const pts: { x: number; y: number }[] = [];
    for (let az = 0; az <= 360; az += 1) {
      const p = proj(mat3MulVec(toSky, radecToVec(-az, 0)));
      if (p) pts.push(p);
    }
    const nadir = proj(mat3MulVec(toSky, [0, 0, -1]));
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    const inside = nadir ? pointInPolygon(nadir, pts) : false;
    if (!inside) ctx.rect(0, 0, cam.width, cam.height);
    ctx.fillStyle = this.redMode ? "rgba(25,0,0,.92)" : "rgba(14,20,18,.92)";
    ctx.fill("evenodd");
    this.stroke(pts, cam, this.colour("horizon"), [], 1.5);
    ctx.font = "600 14px 'Inter', system-ui, sans-serif";
    ctx.fillStyle = this.colour("horizon");
    ctx.textAlign = "center";
    for (const [label, az] of [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SW", 225], ["W", 270], ["NW", 315]] as const) {
      const p = proj(mat3MulVec(toSky, radecToVec(-az, 0)));
      if (p && p.x > -20 && p.x < cam.width + 20 && p.y > -20 && p.y < cam.height + 20) {
        ctx.font = label.length === 1 ? "700 15px 'Inter', system-ui, sans-serif" : "500 11px 'Inter', system-ui, sans-serif";
        ctx.fillText(label, p.x, p.y + 18);
      }
    }
    ctx.textAlign = "start";
  }

  /** Phone VR: the horizon as a line with compass points, no ground fill (the whole sky stays visible). */
  private horizonLine(cam: Camera, proj: (v: Vec3) => Pt, toSky: Mat3): void {
    const ctx = this.ctx;
    ctx.strokeStyle = this.colour("horizon");
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let pen = false;
    for (let az = 0; az <= 360; az += 1) {
      const p = proj(mat3MulVec(toSky, radecToVec(-az, 0)));
      if (!p) { pen = false; continue; }
      if (pen) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      pen = true;
    }
    ctx.stroke();
    ctx.fillStyle = this.colour("horizon");
    ctx.textAlign = "center";
    for (const [label, az] of [["N", 0], ["NE", 45], ["E", 90], ["SE", 135], ["S", 180], ["SW", 225], ["W", 270], ["NW", 315]] as const) {
      const p = proj(mat3MulVec(toSky, radecToVec(-az, 0)));
      if (p && p.x > -20 && p.x < cam.width + 20 && p.y > -20 && p.y < cam.height + 20) {
        ctx.font = label.length === 1 ? "700 16px 'Inter', system-ui, sans-serif" : "500 12px 'Inter', system-ui, sans-serif";
        ctx.fillText(label, p.x, p.y + 18);
      }
    }
    ctx.textAlign = "start";
  }

  private solarSystem(cam: Camera, proj: (v: Vec3) => Pt, projLabel: (v: Vec3) => Pt, s: OverlayState, labels: LabelPlacer): void {
    const ctx = this.ctx;
    const sun = s.bodies.find((b) => b.name === "Sun");
    const wide = cam.effectiveFieldDeg() > 60;
    for (const b of [...s.bodies].reverse()) {
      // Uranus and Neptune are invisible to the eye: only show them when zoomed in or selected.
      if (wide && b.mag > 5.5 && b.name !== s.selectedBody) continue;
      const v = radecToVec(b.ra, b.dec);
      const p = proj(v);
      if (!p || p.x < -30 || p.y < -30 || p.x > cam.width + 30 || p.y > cam.height + 30) continue;
      const visible = projLabel(v) !== null;
      ctx.globalAlpha = visible ? 1 : 0.25;
      if (b.name === "Sun") {
        ctx.fillStyle = this.colour("sun");
        ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, 2 * Math.PI); ctx.fill();
      } else if (b.name === "Moon") {
        const sp = sun ? proj(radecToVec(sun.ra, sun.dec)) : null;
        const angle = sp ? Math.atan2(sp.y - p.y, sp.x - p.x) : 0;
        this.moon(p, 8, b.phase, angle);
      } else {
        const r = Math.max(2, Math.min(5, 3.5 - 0.6 * b.mag));
        ctx.fillStyle = this.redMode ? "rgba(255,80,80,1)" : PLANET_COLOURS[b.name] ?? "#fff";
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 2 * Math.PI); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (visible) {
        const big = b.name === "Sun" || b.name === "Moon";
        labels.add({ text: b.name, x: p.x, y: p.y, priority: big ? 0 : 10 + b.mag, offset: big ? 11 : 7,
          font: `500 12px ${MONO}`, colour: this.colour("sun") });
      }
      if (b.name === s.selectedBody) {
        ctx.strokeStyle = this.colour("sel");
        ctx.lineWidth = 1.5;
        targetBrackets(ctx, p.x, p.y, 14);
      }
    }
  }

  private deepSky(cam: Camera, projLabel: (v: Vec3) => Pt, s: OverlayState, labels: LabelPlacer): void {
    const ctx = this.ctx;
    const colour = this.redMode ? "rgba(220,60,60,.75)" : "rgba(120,220,190,.7)";
    const f = cam.effectiveFieldDeg();
    // Zoomed out, show only the showpieces; zoom in to see them all.
    const magLimit = f > 120 ? 5 : f > 60 ? 7 : 99;
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.1;
    for (const d of s.dso) {
      if ((d.mag ?? 99) > magLimit && d.id !== s.selectedDso) continue;
      const p = projLabel(radecToVec(d.ra, d.dec));
      if (!p || p.x < -10 || p.y < -10 || p.x > cam.width + 10 || p.y > cam.height + 10) continue;
      ctx.beginPath();
      if (d.kind === "galaxy") ctx.ellipse(p.x, p.y, 5, 2.5, -0.5, 0, 2 * Math.PI);
      else if (d.kind.includes("nebula") || d.kind.includes("remnant")) ctx.rect(p.x - 3.5, p.y - 3.5, 7, 7);
      else if (d.kind === "globular cluster") { ctx.arc(p.x, p.y, 4, 0, 2 * Math.PI); ctx.moveTo(p.x - 4, p.y); ctx.lineTo(p.x + 4, p.y); ctx.moveTo(p.x, p.y - 4); ctx.lineTo(p.x, p.y + 4); }
      else { ctx.setLineDash([2, 2]); ctx.arc(p.x, p.y, 4.5, 0, 2 * Math.PI); }
      ctx.stroke();
      ctx.setLineDash([]);
      const text = f > 60 && d.name !== d.id ? d.name : d.id;
      labels.add({ text, x: p.x, y: p.y, priority: 200 + (d.mag ?? 10), font: `10px ${MONO}`, colour });
      if (d.id === s.selectedDso) {
        ctx.strokeStyle = this.colour("sel");
        targetBrackets(ctx, p.x, p.y, 13);
        ctx.strokeStyle = colour;
      }
    }
  }

  private gaiaMarks(cam: Camera, projLabel: (v: Vec3) => Pt, s: OverlayState, labels: LabelPlacer): void {
    const ctx = this.ctx;
    const f = cam.effectiveFieldDeg();
    const bhCol = this.redMode ? "rgba(255,110,90,.9)" : "rgba(255,190,110,.9)";
    const plCol = this.redMode ? "rgba(220,70,70,.75)" : "rgba(150,200,255,.75)";
    for (const m of s.marks!) {
      const p = projLabel(radecToVec(m.ra, m.dec));
      if (!p || p.x < -10 || p.y < -10 || p.x > cam.width + 10 || p.y > cam.height + 10) continue;
      const sel = m.key === s.selectedMark;
      if (m.kind === "bh") {
        ctx.fillStyle = "#000"; ctx.strokeStyle = bhCol; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
        if (f < 120 || sel) labels.add({ text: m.label, x: p.x, y: p.y, priority: 150, font: `10px ${MONO}`, colour: bhCol });
      } else {
        ctx.strokeStyle = plCol; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, f < 30 ? 3 : 2, 0, 2 * Math.PI); ctx.stroke();
        if (f < 20 || sel) labels.add({ text: m.label, x: p.x, y: p.y, priority: 260, font: `10px ${MONO}`, colour: plCol });
      }
      if (sel) { ctx.strokeStyle = this.colour("sel"); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, 2 * Math.PI); ctx.stroke(); }
    }
  }

  /** Moon with its lit fraction; `angle` points towards the Sun on screen. */
  private moon(p: { x: number; y: number }, r: number, lit: number, angle: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.fillStyle = this.redMode ? "rgba(60,0,0,1)" : "#2a2f3a";
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI); ctx.fill();
    const light = this.redMode ? "rgba(255,90,90,1)" : "#f4f1e6";
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.fill();
    const w = r * Math.abs(1 - 2 * lit);
    ctx.fillStyle = lit > 0.5 ? light : this.redMode ? "rgba(60,0,0,1)" : "#2a2f3a";
    ctx.beginPath(); ctx.ellipse(0, 0, Math.max(w, 0.01), r, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
  }

  private starLabels(cam: Camera, proj: (v: Vec3) => Pt, s: OverlayState, labels: LabelPlacer): void {
    const c = s.cat!;
    const f = cam.effectiveFieldDeg();
    const cutoff = Math.min(s.limitMag - 1.5, f > 250 ? 0.5 : f > 120 ? 1.3 : f > 60 ? 2.3 : f > 25 ? 3.5 : 5);
    for (const n of s.names) {
      if (!n.name || c.g[n.index] > cutoff) continue;
      const p = proj(this.starPos(n.index, s));
      if (!p || p.x < 0 || p.y < 0 || p.x > cam.width || p.y > cam.height) continue;
      labels.add({ text: n.name, x: p.x, y: p.y, priority: 50 + c.g[n.index], font: STAR_FONT, colour: this.colour("label") });
    }
  }

  private selection(proj: (v: Vec3) => Pt, s: OverlayState): void {
    const p = proj(this.posOf(s.selectedRef!.cat, s.selectedRef!.i, s.years));
    if (!p) return;
    const ctx = this.ctx;
    ctx.strokeStyle = this.colour("sel");
    ctx.lineWidth = 1.5;
    targetBrackets(ctx, p.x, p.y, 12);
  }
}

/** Four corner brackets around a point: the console's "target locked" mark. */
export function targetBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const a = r * 0.55;
  ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.moveTo(x + sx * r, y + sy * (r - a));
    ctx.lineTo(x + sx * r, y + sy * r);
    ctx.lineTo(x + sx * (r - a), y + sy * r);
  }
  ctx.stroke();
}

function pointInPolygon(p: { x: number; y: number }, poly: { x: number; y: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export type { Mat3 };
