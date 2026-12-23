/** A small animated picture of what kind of object this is: stars by type and size, planets, deep-sky objects. */
import { pixelRatio } from "../render/quality";

export type StarKind = "main sequence" | "giant" | "supergiant" | "white dwarf" | "star";
const M_SUN_G = 4.67;

/** Rough bolometric correction from temperature (for a sizes-are-approximate picture). */
function bolometricCorrection(teff: number): number {
  const x = Math.log10(teff) - 3.76;
  return -0.19 - 4.0 * x * x - (teff < 4000 ? 2.5 * (Math.log10(4000) - Math.log10(teff)) * 4 : 0);
}

/** Radius in Suns from absolute magnitude and temperature (Stefan–Boltzmann). Rough. */
export function radiusSun(absMag: number | null, teff: number | null): number | null {
  if (absMag === null || teff === null || !Number.isFinite(absMag) || !Number.isFinite(teff)) return null;
  const lum = Math.pow(10, (M_SUN_G - (absMag + bolometricCorrection(teff) - bolometricCorrection(5772))) / 2.5);
  return Math.sqrt(lum) / Math.pow(teff / 5772, 2);
}

const COLOUR_WORD = (teff: number | null, cls: string | null): string => {
  if (teff === null) return cls ? ({ O: "Blue", B: "Blue-white", A: "White", F: "Yellow-white", G: "Yellow", K: "Orange", M: "Red" } as Record<string, string>)[cls] ?? "" : "";
  if (teff >= 10500) return "Blue-white";
  if (teff >= 7300) return "White";
  if (teff >= 6000) return "Yellow-white";
  if (teff >= 5300) return "Yellow";
  if (teff >= 3900) return "Orange";
  return "Red";
};

export function describeStar(f: { absMag: number | null; teff: number | null; cls: string | null }):
  { kind: StarKind; label: string; radius: number | null } {
  const word = COLOUR_WORD(f.teff, f.cls);
  if (f.absMag === null || f.teff === null) return { kind: "star", label: word ? `${word} star` : "Star", radius: null };
  let kind: StarKind = "main sequence";
  if (f.absMag <= -3) kind = "supergiant";
  else if ((f.absMag <= 1.5 && f.teff < 6500) || f.absMag <= -1) kind = "giant";
  else if (f.absMag >= 9.5 && f.teff >= 5000) kind = "white dwarf";
  const label = kind === "main sequence"
    ? `${word} main-sequence star${word === "Yellow" ? ", like the Sun" : ""}`
    : `${word} ${kind}`;
  return { kind, label, radius: radiusSun(f.absMag, f.teff) };
}

// ---------------------------------------------------------------- drawing

export type Depiction =
  | { type: "star"; rgb: number; kind: StarKind; radius: number | null }
  | { type: "planet"; name: string; phase: number }
  | { type: "dso"; kind: string };

const reduceMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Draws `d` into the canvas and keeps it moving until the returned stop function is called. */
export function animate(canvas: HTMLCanvasElement, d: Depiction): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const dpr = pixelRatio();
  const w = canvas.clientWidth || 280, h = canvas.clientHeight || 140;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const seed = [...Array(60)].map((_, i) => ({ a: (i * 137.5) % 360, r: ((i * 53) % 97) / 97, s: ((i * 31) % 17) / 17 }));
  let raf = 0, stopped = false;
  const t0 = performance.now();
  const frame = () => {
    if (stopped) return;
    const t = (performance.now() - t0) / 1000;
    ctx.clearRect(0, 0, w, h);
    if (d.type === "star") drawStar(ctx, w, h, d, t, seed);
    else if (d.type === "planet") drawPlanet(ctx, w, h, d, t);
    else drawDso(ctx, w, h, d.kind, t, seed);
    if (!reduceMotion()) raf = requestAnimationFrame(frame);
  };
  frame();
  return () => { stopped = true; cancelAnimationFrame(raf); };
}

const rgbOf = (n: number) => [(n >> 16) & 255, (n >> 8) & 255, n & 255];

function drawStar(ctx: CanvasRenderingContext2D, w: number, h: number, d: Extract<Depiction, { type: "star" }>, t: number,
                  seed: { a: number; r: number; s: number }[]): void {
  const [r, g, b] = rgbOf(d.rgb);
  const cx = w * 0.42, cy = h / 2;
  // size on screen grows with the real radius, compressed so dwarfs and supergiants both fit
  const rad = d.kind === "white dwarf" ? 5 : Math.max(12, Math.min(h * 0.42, 16 + 14 * Math.log10(Math.max(d.radius ?? 1, 0.1) + 1) * 2));
  const pulse = d.kind === "supergiant" || d.kind === "giant" ? 1 + 0.025 * Math.sin(t * 0.9) : 1;
  const R = rad * pulse;
  const glow = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.6);
  glow.addColorStop(0, `rgba(${r},${g},${b},0.45)`);
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  const body = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.1, cx, cy, R);
  body.addColorStop(0, `rgb(${Math.min(255, r + 60)},${Math.min(255, g + 60)},${Math.min(255, b + 60)})`);
  body.addColorStop(0.75, `rgb(${r},${g},${b})`);
  body.addColorStop(1, `rgb(${r * 0.55 | 0},${g * 0.55 | 0},${b * 0.55 | 0})`);   // limb darkening
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.fill();
  if (d.kind !== "white dwarf") {
    // Surface: cool giants show a few huge slow convection cells; other stars a fine shimmer.
    const cool = r > b + 40;
    const cells = d.kind === "supergiant" || (d.kind === "giant" && cool) ? 10 : 36;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.clip();
    ctx.globalCompositeOperation = cool ? "multiply" : "lighter";
    for (const s of seed.slice(0, cells)) {
      const ang = ((s.a + t * (4 + s.s * 6)) * Math.PI) / 180;
      const px = cx + Math.cos(ang) * s.r * R * 0.9, py = cy + Math.sin(ang * 0.7 + s.s) * s.r * R * 0.9;
      const size = (cells === 10 ? R * 0.45 : R * 0.16) * (0.6 + s.s * 0.8);
      const a = 0.08 + 0.06 * Math.sin(t * 1.3 + s.a);
      const g2 = ctx.createRadialGradient(px, py, 0, px, py, size);
      g2.addColorStop(0, cool ? `rgba(${r * 0.6 | 0},${g * 0.45 | 0},${b * 0.4 | 0},${a * 3})` : `rgba(255,255,255,${a})`);
      g2.addColorStop(1, cool ? "rgba(255,255,255,0)" : "rgba(255,255,255,0)");
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(px, py, size, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
  }
  // the Sun to scale, when the star is much bigger or smaller
  if (d.radius !== null) {
    const sunR = Math.max(1.2, R / Math.max(d.radius, 0.01));
    const sx = w * 0.82, sy = h / 2;
    ctx.fillStyle = "#ffd36a";
    ctx.beginPath(); ctx.arc(sx, sy, Math.min(sunR, h * 0.3), 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = "rgba(230,234,245,.75)";
    ctx.font = "11px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(sunR > h * 0.3 ? "Sun (bigger)" : "Sun to scale", sx, Math.min(h - 6, sy + Math.min(sunR, h * 0.3) + 14));
    ctx.textAlign = "start";
  }
}

const PLANET_STYLE: Record<string, { base: string; bands?: string[]; ring?: boolean }> = {
  Mercury: { base: "#a9a19a" }, Venus: { base: "#e8d9a8" }, Mars: { base: "#c1663e", bands: ["#a9532f"] },
  Jupiter: { base: "#d9b98f", bands: ["#b98c62", "#e8d2ad", "#a8724b"] }, Saturn: { base: "#e3cf98", bands: ["#cdb57a"], ring: true },
  Uranus: { base: "#9fd8e3" }, Neptune: { base: "#4f74d9", bands: ["#3f63c4"] }, Moon: { base: "#cfcac0" }, Sun: { base: "#ffcf5a" },
};

function drawPlanet(ctx: CanvasRenderingContext2D, w: number, h: number, d: Extract<Depiction, { type: "planet" }>, t: number): void {
  const st = PLANET_STYLE[d.name] ?? { base: "#ccc" };
  const cx = w / 2, cy = h / 2, R = h * 0.34;
  if (d.name === "Sun") {
    const g = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 2.2);
    g.addColorStop(0, "rgba(255,200,80,.6)"); g.addColorStop(1, "rgba(255,200,80,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  if (st.ring) {
    ctx.strokeStyle = "rgba(230,215,170,.75)"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.9, R * 0.45, -0.25, Math.PI, 2 * Math.PI); ctx.stroke();
  }
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.clip();
  ctx.fillStyle = st.base; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  (st.bands ?? []).forEach((c, k) => {
    ctx.fillStyle = c;
    const y = cy - R + ((k * 0.27 + 0.18 + 0.02 * Math.sin(t * 0.5 + k)) % 1) * 2 * R;
    ctx.fillRect(cx - R, y, 2 * R, R * 0.16);
  });
  if (d.name === "Jupiter") {       // the Great Red Spot drifting across
    const x = cx - R + (((t * 0.06) % 1) * 2.6 - 0.3) * R;
    ctx.fillStyle = "#b5533c"; ctx.beginPath(); ctx.ellipse(x, cy + R * 0.32, R * 0.18, R * 0.1, 0, 0, 2 * Math.PI); ctx.fill();
  }
  const shade = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.2, cx, cy, R * 1.05);
  shade.addColorStop(0, "rgba(255,255,255,.15)"); shade.addColorStop(1, "rgba(0,0,0,.55)");
  ctx.fillStyle = shade; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  if (d.name !== "Sun" && d.phase < 0.98) {   // the unlit part, as seen from Earth
    ctx.fillStyle = "rgba(5,7,13,.85)";
    ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI / 2, 1.5 * Math.PI);
    ctx.ellipse(cx, cy, R * Math.abs(1 - 2 * d.phase), R, 0, 1.5 * Math.PI, Math.PI / 2, d.phase > 0.5);
    ctx.fill();
  }
  ctx.restore();
  if (st.ring) {
    ctx.strokeStyle = "rgba(230,215,170,.85)"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.9, R * 0.45, -0.25, 0, Math.PI); ctx.stroke();
  }
}

function drawDso(ctx: CanvasRenderingContext2D, w: number, h: number, kind: string, t: number, seed: { a: number; r: number; s: number }[]): void {
  const cx = w / 2, cy = h / 2;
  if (kind === "galaxy") {
    for (let i = 0; i < 600; i++) {
      const arm = i % 2, r = (i / 600) * h * 0.45;
      const ang = r * 0.06 + arm * Math.PI + t * 0.15 + (seed[i % 60].s - 0.5) * 0.5;
      const x = cx + Math.cos(ang) * r * 1.8, y = cy + Math.sin(ang) * r * 0.55;
      ctx.fillStyle = `rgba(${200 + (i % 50)},${200 + (i % 40)},255,${0.5 - r / (h * 1.2)})`;
      ctx.fillRect(x, y, 1.4, 1.4);
    }
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, h * 0.18);
    core.addColorStop(0, "rgba(255,240,210,.9)"); core.addColorStop(1, "rgba(255,240,210,0)");
    ctx.fillStyle = core; ctx.fillRect(0, 0, w, h);
  } else if (kind.includes("nebula") || kind.includes("remnant")) {
    for (const s of seed) {
      const ang = (s.a * Math.PI) / 180 + t * 0.05 * (s.s - 0.5);
      const x = cx + Math.cos(ang) * s.r * w * 0.35, y = cy + Math.sin(ang) * s.r * h * 0.35;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 18 + s.s * 26);
      const hue = kind.includes("planetary") ? "120,220,200" : s.s > 0.5 ? "255,110,150" : "120,170,255";
      g.addColorStop(0, `rgba(${hue},.22)`); g.addColorStop(1, `rgba(${hue},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  } else {   // clusters
    const globular = kind === "globular cluster";
    for (let i = 0; i < (globular ? 500 : 60); i++) {
      const s = seed[i % 60];
      const r = globular ? Math.pow(((i * 7919) % 1000) / 1000, 2) * h * 0.42 : s.r * h * 0.45;
      const ang = ((i * 137.5) % 360) * Math.PI / 180;
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + i);
      ctx.fillStyle = globular ? `rgba(255,${220 + (i % 30)},${180 + (i % 40)},${tw})` : `rgba(${190 + (i % 60)},210,255,${tw})`;
      const size = globular ? 1.2 : 1.5 + s.s * 2.5;
      ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * r * (globular ? 1 : 1.6), cy + Math.sin(ang) * r, size, 0, 2 * Math.PI); ctx.fill();
    }
  }
}
