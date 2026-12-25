// The scale of the universe: one continuous zoom from Earth to the edge of what we can see.
// Everything is drawn at its real size and distance (in metres) on a flat chart centred on Earth;
// the view's width runs on a log scale from 3 × 10^7 m to 10^27 m.

const LY = 9.4607e15, AU = 1.496e11;

export interface ScaleThing {
  name: string;
  /** Distance from Earth and direction on the chart (degrees), so things don't sit on top of each other. */
  dist: number; angle: number;
  /** Real radius in metres (drawn as a disc when big enough, else as a dot). */
  radius: number;
  colour: string;
  kind?: "orbit" | "disc" | "galaxy" | "cloud" | "edge";
  /** Only drawn when the view is this wide or wider / narrower (metres), to keep each step readable. */
  minView?: number; maxView?: number;
  /** For orbits: centred on this other thing (by name). */
  around?: string;
}

const P = (name: string, au: number, angle: number, radius: number, colour: string): ScaleThing[] => [
  { name: `${name} orbit`, dist: AU, angle: 180, radius: au * AU, colour, kind: "orbit", around: "Sun", maxView: au * AU * 60 },
  { name, dist: au * AU, angle, radius, colour, around: "Sun", minView: 1e9, maxView: au * AU * 30, kind: "disc" },
];

export const THINGS: ScaleThing[] = [
  { name: "Earth", dist: 0, angle: 0, radius: 6.371e6, colour: "#4f9de0", kind: "disc", maxView: 1e14 },
  { name: "Moon", dist: 3.844e8, angle: 40, radius: 1.737e6, colour: "#cfcfcf", kind: "disc", maxView: 2e11 },
  { name: "Moon orbit", dist: 0, angle: 0, radius: 3.844e8, colour: "#7a8796", kind: "orbit", maxView: 3e10 },
  { name: "Sun", dist: AU, angle: 180, radius: 6.957e8, colour: "#ffcf5a", kind: "disc", maxView: 3e17 },
  { name: "Earth orbit", dist: AU, angle: 180, radius: AU, colour: "#4f9de0", kind: "orbit", minView: 3e9, maxView: 1e14 },
  ...P("Mercury", 0.387, 60, 2.44e6, "#b9a68f"), ...P("Venus", 0.723, 300, 6.05e6, "#e8cf9a"),
  ...P("Mars", 1.524, 120, 3.39e6, "#e07a4f"), ...P("Jupiter", 5.2, 250, 6.99e7, "#d9b38c"),
  ...P("Saturn", 9.54, 30, 5.82e7, "#e6d08a"), ...P("Uranus", 19.2, 160, 2.54e7, "#9fe0e8"), ...P("Neptune", 30.1, 330, 2.46e7, "#5a7fe0"),
  { name: "Voyager 1", dist: 170 * AU, angle: 75, radius: 2, colour: "#ffffff", minView: 2e13, maxView: 3e15 },
  { name: "Oort cloud", dist: AU, angle: 180, radius: 50000 * AU, colour: "#8aa7c8", kind: "cloud", around: "Sun", minView: 2e15, maxView: 3e17 },
  { name: "Proxima Centauri", dist: 4.24 * LY, angle: 220, radius: 1.07e8, colour: "#ff8a5c", minView: 3e16, maxView: 3e18 },
  { name: "Sirius", dist: 8.6 * LY, angle: 110, radius: 1.19e9, colour: "#cfe3ff", minView: 6e16, maxView: 5e18 },
  { name: "Vega", dist: 25 * LY, angle: 20, radius: 1.65e9, colour: "#dfe9ff", minView: 2e17, maxView: 2e19 },
  { name: "Betelgeuse", dist: 550 * LY, angle: 290, radius: 5.3e11, colour: "#ff9a5c", minView: 3e18, maxView: 3e20 },
  { name: "Milky Way", dist: 26000 * LY, angle: 200, radius: 50000 * LY, colour: "#c8d8ff", kind: "galaxy", minView: 1e20, maxView: 3e23 },
  { name: "Large Magellanic Cloud", dist: 160000 * LY, angle: 250, radius: 16000 * LY, colour: "#c8d8ff", kind: "galaxy", minView: 1e21, maxView: 1e23 },
  { name: "Andromeda Galaxy", dist: 2.5e6 * LY, angle: 40, radius: 76000 * LY, colour: "#e8d8ff", kind: "galaxy", minView: 5e21, maxView: 5e24 },
  { name: "Virgo Cluster", dist: 54e6 * LY, angle: 330, radius: 3e6 * LY, colour: "#ffe8c8", kind: "cloud", minView: 3e23, maxView: 5e25 },
  { name: "Observable universe", dist: 0, angle: 0, radius: 46.5e9 * LY, colour: "#9ec5ff", kind: "edge", minView: 3e25 },
];

export interface Stop { view: number; title: string; text: string; centre: string }
/** The guided zoom: each stop sets the view width (metres) and says something about that scale. */
export const STOPS: Stop[] = [
  { view: 3e7, centre: "Earth", title: "Earth", text: "Our planet: 12,742 kilometres across. Every person who ever lived is on that blue dot." },
  { view: 1.2e9, centre: "Earth", title: "Earth and the Moon", text: "The Moon is 384,400 kilometres away, about 30 Earths. Its light takes 1.3 seconds to reach us." },
  { view: 4e11, centre: "Sun", title: "The inner planets", text: "The Sun is 150 million kilometres from Earth. Sunlight takes 8 minutes and 20 seconds to get here." },
  { view: 1.1e13, centre: "Sun", title: "The Solar System", text: "Neptune is 30 times farther from the Sun than Earth. Light takes four hours to cross out to it." },
  { view: 6e13, centre: "Sun", title: "Voyager 1", text: "Launched in 1977, the farthest human-made object is about 170 times Earth's distance from the Sun, and still talking to us." },
  { view: 2e16, centre: "Sun", title: "The Oort cloud", text: "A vast, faint shell of icy bodies, the home of long-period comets, reaching a good part of the way to the next star." },
  { view: 1.2e17, centre: "Sun", title: "Our nearest stars", text: "Proxima Centauri is 4.2 light-years away. At Voyager's speed it would take about 75,000 years to get there." },
  { view: 1.5e19, centre: "Sun", title: "The stars we see", text: "Almost every star you can see at night is within a few thousand light-years. Betelgeuse is about 550." },
  { view: 1.4e21, centre: "Milky Way", title: "The Milky Way", text: "Our galaxy is about 100,000 light-years across, with hundreds of billions of stars. The Sun is 26,000 light-years from the centre." },
  { view: 6e22, centre: "Milky Way", title: "The Local Group", text: "Andromeda, 2.5 million light-years away, is the nearest big galaxy, and it's heading our way." },
  { view: 1.5e24, centre: "Milky Way", title: "The Virgo Cluster", text: "Thousands of galaxies gather 54 million light-years away. We sit at the edge of this great crowd." },
  { view: 1.2e27, centre: "Earth", title: "The observable universe", text: "Light from the edge has travelled for 13.8 billion years. Because space has stretched since, that edge is now 46 billion light-years away." },
];

export const MIN_VIEW = 3e7, MAX_VIEW = 1.2e27;
/** Slider position (0..1) <-> view width in metres, on a log scale. */
export const viewAt = (t: number) => MIN_VIEW * Math.pow(MAX_VIEW / MIN_VIEW, Math.min(1, Math.max(0, t)));
export const tAt = (view: number) => Math.log(view / MIN_VIEW) / Math.log(MAX_VIEW / MIN_VIEW);

/** A size in plain words: kilometres, AU, light-years, or billions of light-years. */
export function describeLength(m: number): string {
  const n = (x: number) => (x >= 100 ? Math.round(x).toLocaleString("en-GB") : x >= 10 ? x.toFixed(0) : x.toFixed(1));
  if (m < 1e9) return `${n(m / 1000)} km`;
  if (m < 0.5 * LY) {
    const au = m / AU;
    return au < 0.1 ? `${n(m / 1e9)} million km` : `${n(au)} × Earth–Sun distance`;
  }
  const ly = m / LY;
  if (ly < 1e6) return `${n(ly)} light-year${ly >= 1.5 || ly < 1 ? "s" : ""}`;
  if (ly < 1e9) return `${n(ly / 1e6)} million light-years`;
  return `${n(ly / 1e9)} billion light-years`;
}

export function positionOf(name: string): [number, number] {
  const t = THINGS.find((x) => x.name === name);
  if (!t) return [0, 0];
  const base = t.around ? positionOf(t.around) : [0, 0];
  const a = (t.angle * Math.PI) / 180;
  return [base[0] + Math.cos(a) * t.dist, base[1] + Math.sin(a) * t.dist];
}

/** Where to centre the view for a given width: glides from Earth to the Sun to the galaxy as you zoom out. */
export function centreFor(view: number): [number, number] {
  const sun = positionOf("Sun"), gal = positionOf("Milky Way");
  const lerp = (a: [number, number], b: [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const smooth = (x: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (Math.log10(x) - a) / (b - a))); return k * k * (3 - 2 * k); };
  const toSun = smooth(view, 10, 11.6), toGal = smooth(view, 20.3, 21.1), back = smooth(view, 25, 26.5);
  const c = lerp(lerp([0, 0], sun, toSun), gal, toGal);
  return lerp(c, [0, 0], back);
}

/** Real pictures for the two places everyone looks for; until they arrive (or offline) plain discs are drawn. */
const pictures: Record<string, HTMLImageElement> = {};
export function loadScalePictures(): void {
  for (const [name, src] of [["Earth", "earth"], ["Milky Way", "galaxy-top"]]) if (!pictures[name]) { const i = new Image(); i.src = `./sky/${src}.webp`; pictures[name] = i; }
}
const picture = (name: string): HTMLImageElement | null => { const i = pictures[name]; return i?.complete && i.naturalWidth ? i : null; };

/** Draws the chart for a view width onto a 2D canvas (CSS pixels). */
/** `barY` is where the scale bar sits (from the top); by default near the bottom. */
export function drawScale(ctx: CanvasRenderingContext2D, w: number, h: number, view: number, now: number, barY = h - 30): void {
  const mpp = view / Math.min(w, h); // metres per pixel
  const [cx, cy] = centreFor(view);
  const sx = (x: number) => w / 2 + (x - cx) / mpp, sy = (y: number) => h / 2 - (y - cy) / mpp;
  ctx.fillStyle = "#03050a";
  ctx.fillRect(0, 0, w, h);
  // a faint starfield that drifts slowly, for depth
  for (let i = 0; i < 160; i++) {
    const x = ((i * 9973) % 1000) / 1000 * w, y = ((i * 7919) % 1000) / 1000 * h;
    ctx.fillStyle = `rgba(255,255,255,${0.15 + ((i * 31) % 10) / 40})`;
    ctx.fillRect((x + now * 0.004 * ((i % 3) + 1)) % w, y, 1, 1);
  }
  ctx.save();
  ctx.font = "500 12px 'DM Mono', monospace";
  ctx.textAlign = "center";
  for (const t of THINGS) {
    if ((t.minView && view < t.minView) || (t.maxView && view > t.maxView)) continue;
    const fade = Math.min(1, t.minView ? Math.log10(view / t.minView) * 2 + 0.2 : 1, t.maxView ? Math.log10(t.maxView / view) * 2 + 0.2 : 1);
    if (fade <= 0) continue;
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));
    const centred = t.kind === "orbit" || (t.kind === "cloud" && !!t.around);
    const [px, py] = centred ? positionOf(t.around ?? t.name) : t.kind === "edge" ? [0, 0] : positionOf(t.name);
    const x = sx(px), y = sy(py), r = t.radius / mpp;
    if (t.kind === "orbit") {
      if (r < 3) continue;
      ctx.strokeStyle = t.colour; ctx.lineWidth = 1; ctx.globalAlpha *= 0.45;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      continue;
    }
    if (t.kind === "cloud") {
      const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, Math.max(2, r));
      g.addColorStop(0, "rgba(140,170,210,0)"); g.addColorStop(0.7, `${t.colour}33`); g.addColorStop(1, "rgba(140,170,210,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, Math.max(2, r), 0, Math.PI * 2); ctx.fill();
    } else if (t.kind === "galaxy" && r > 14 && picture(t.name)) {
      const k = r * 1.12;
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.drawImage(picture(t.name)!, x - k, y - k, 2 * k, 2 * k); ctx.restore();
      if (r > 30) { const [sx0, sy0] = positionOf("Sun"); ctx.fillStyle = "#ffcf5a"; ctx.beginPath(); ctx.arc(sx(sx0), sy(sy0), 3, 0, Math.PI * 2); ctx.fill(); ctx.fillText("You are here", sx(sx0), sy(sy0) + 18); ctx.fillStyle = t.colour; }
    } else if (t.kind === "galaxy") {
      const rr = Math.max(3, r);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t.name === "Andromeda Galaxy" ? -0.6 : 0.3); ctx.scale(1, t.name === "Milky Way" ? 1 : 0.45);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
      g.addColorStop(0, "rgba(255,240,215,.95)"); g.addColorStop(0.15, "rgba(230,215,255,.5)"); g.addColorStop(1, "rgba(150,170,255,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.fill();
      if (rr > 40) { // spiral arms
        ctx.strokeStyle = "rgba(200,215,255,.22)"; ctx.lineWidth = rr * 0.06;
        for (let arm = 0; arm < 2; arm++) { ctx.beginPath(); for (let k = 0; k < 60; k++) { const a = arm * Math.PI + k * 0.11, rad = rr * (0.12 + k / 70); const px2 = Math.cos(a) * rad, py2 = Math.sin(a) * rad; if (k) ctx.lineTo(px2, py2); else ctx.moveTo(px2, py2); } ctx.stroke(); }
      }
      ctx.restore();
      if (t.name === "Milky Way" && rr > 30) { const [sx0, sy0] = positionOf("Sun"); ctx.fillStyle = "#ffcf5a"; ctx.beginPath(); ctx.arc(sx(sx0), sy(sy0), 3, 0, Math.PI * 2); ctx.fill(); ctx.fillText("You are here", sx(sx0), sy(sy0) + 18); ctx.fillStyle = t.colour; }
    } else if (t.kind === "edge") {
      ctx.strokeStyle = t.colour; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 400; i++) { // the cosmic web: galaxy clusters everywhere
        const a = i * 2.399963, d = Math.sqrt((i + 0.5) / 400) * r;
        ctx.fillStyle = `rgba(200,215,255,${0.15 + (i % 7) / 20})`; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5, 1.5);
      }
    } else {
      const rr = Math.max(2.2, r), pic = r > 5 ? picture(t.name) : null;
      if (pic) ctx.drawImage(pic, x - rr / 0.94, y - rr / 0.94, 2 * rr / 0.94, 2 * rr / 0.94); // the ball fills 94% of its picture; the rest is air
      else {
        if (r > 6 && t.name === "Sun") { const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, "#fff6dc"); g.addColorStop(0.7, t.colour); g.addColorStop(1, "#f08a2c"); ctx.fillStyle = g; }
        else if (r > 6) { const g = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.4, rr * 0.1, x - rr * 0.1, y - rr * 0.1, rr * 1.15); g.addColorStop(0, t.colour); g.addColorStop(0.55, t.colour); g.addColorStop(1, "#05070c"); ctx.fillStyle = g; }
        else ctx.fillStyle = t.colour;
        ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (x > -50 && x < w + 50 && y > -50 && y < h + 50 && !(t.kind === "edge" && r > w)) {
      ctx.fillStyle = t.colour;
      const ly2 = t.kind === "galaxy" || t.kind === "cloud" ? y - Math.max(8, Math.min(r, h / 3)) - 8 : y + Math.max(2.2, Math.min(r, h / 3)) + 16;
      ctx.fillText(t.name.toUpperCase(), x, Math.max(16, Math.min(h - 8, ly2)));
    }
  }
  ctx.restore();
  // scale bar: a round length that fits a quarter of the screen
  const target = (Math.min(w, h) / 4) * mpp, p10 = Math.pow(10, Math.floor(Math.log10(target)));
  const len = [5, 2, 1].map((k) => k * p10).find((x) => x <= target) ?? p10;
  const px = len / mpp;
  ctx.strokeStyle = "#dfe8f0"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.moveTo(24, barY); ctx.lineTo(24 + px, barY); ctx.moveTo(24, barY - 5); ctx.lineTo(24, barY + 5); ctx.moveTo(24 + px, barY - 5); ctx.lineTo(24 + px, barY + 5); ctx.stroke();
  ctx.fillStyle = "#dfe8f0"; ctx.font = "400 12px 'DM Mono', monospace"; ctx.textAlign = "left";
  ctx.fillText(describeLength(len), 24, barY - 10);
  ctx.globalAlpha = 1;
}
