// Learning helpers: plain-language explanations for every fact, "when did this light leave",
// and a star-types chart (a Hertzsprung-Russell diagram).
import { pixelRatio } from "../render/quality";
import type { NearStars } from "../render/space";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const GLOSSARY: Record<string, { title: string; text: string }> = {
  magnitude: { title: "Magnitude", text: "How bright a star looks from Earth. Smaller numbers are brighter, and the scale runs backwards: Sirius is −1.5, the faintest stars you can see on a dark night are about 6. Each step of 1 is about 2.5 times fainter." },
  absmag: { title: "Absolute magnitude", text: "How bright the star would look if it sat 10 parsecs (32.6 light-years) away. It lets you compare stars' true power, not just how close they are. The Sun's is about 4.8." },
  lum: { title: "Luminosity", text: "How much light the star gives out compared with the Sun. Some stars are thousands of times more powerful; most are much weaker." },
  colour: { title: "Colour and temperature", text: "A star's colour tells you its surface temperature: blue-white stars are hottest (over 10,000 K), yellow ones like the Sun about 5,800 K, and red ones under 3,500 K. Gaia measures colour as BP−RP: blue light minus red light." },
  distance: { title: "Distance", text: "A light-year is how far light travels in a year: about 9.5 trillion km. A parsec is 3.26 light-years. Gaia measures distance by parallax, the tiny shift in a star's position as Earth goes round the Sun." },
  altaz: { title: "Altitude and azimuth", text: "Where to look from where you are. Altitude is the angle above the horizon (90° is straight up). Azimuth is the compass direction: 0° north, 90° east, 180° south, 270° west." },
  radec: { title: "Right ascension and declination", text: "The sky's own latitude and longitude. Declination is degrees north or south of the celestial equator; right ascension is measured eastward in hours. Unlike altitude, they don't change through the night." },
  pm: { title: "Proper motion", text: "How fast the star drifts across the sky as it moves through space, in milliarcseconds per year. It's tiny, but over thousands of years it slowly reshapes the constellations. Try the Time button." },
  rv: { title: "Radial velocity", text: "How fast the star is moving towards us (negative) or away from us (positive), measured from shifts in the lines of its spectrum." },
  hip: { title: "Hipparcos", text: "ESA's first star-mapping satellite (1989–1993). It catalogued 118,000 stars and still supplies the very brightest ones, which are too bright for Gaia to measure well." },
  gaia: { title: "Gaia", text: "ESA's star-mapping satellite (2013–2025). It measured the positions, distances, motions and colours of nearly two billion stars. This map uses its fourth data release, DR4." },
  galactic: { title: "Galactic position", text: "Where the star sits relative to the Sun, in parsecs: x points to the centre of the Milky Way, y in the direction we orbit, z out of the galaxy's disc." },
  mass: { title: "Mass", text: "How much matter the star holds, compared with the Sun. Mass decides almost everything about a star: how hot it burns, how long it lives and how it dies." },
  age: { title: "Age", text: "Gaia estimates ages by comparing a star's temperature and brightness with computer models of how stars change over time. The Sun is 4.6 billion years old." },
  stage: { title: "Life stage", text: "Where the star is in its life. Most stars spend 90% of their lives on the main sequence, then swell into giants when the hydrogen in their core runs out." },
  vari: { title: "Variable star", text: "A star whose brightness changes. Gaia measured each star about 70 times over 5.5 years, enough to catch pulsing stars, eclipsing pairs and spotted stars." },
  bh: { title: "Black hole", text: "What is left when a very heavy star collapses: so dense that not even light escapes. Gaia finds 'dormant' black holes by the wobble they give a companion star." },
  exo: { title: "Exoplanet", text: "A planet orbiting another star. Gaia finds them by the tiny wobble a planet gives its star (astrometry) or by the dip in light as the planet crosses in front (transit)." },
  phase: { title: "Phase", text: "How much of the lit half of the Moon or a planet faces us. It changes as they move around their orbits." },
};

const RULES: [RegExp, string][] = [
  [/^absolute magnitude/i, "absmag"], [/^(magnitude|brightness from earth)/i, "magnitude"],
  [/^luminosity/i, "lum"], [/^colour/i, "colour"], [/^distance/i, "distance"],
  [/^(altitude|azimuth)/i, "altaz"], [/^(ra|dec) /i, "radec"], [/^proper motion/i, "pm"],
  [/^radial velocity/i, "rv"], [/^hipparcos/i, "hip"], [/^gaia/i, "gaia"],
  [/^position \(galactic\)/i, "galactic"], [/^phase/i, "phase"],
  [/^mass/i, "mass"], [/^age/i, "age"], [/^life stage/i, "stage"], [/^variable/i, "vari"],
  [/^black hole/i, "bh"], [/^planet|^found by/i, "exo"], [/^(temperature|size|luminosity) \(gaia\)/i, "lum"],
];

export function termFor(label: string): string | null {
  for (const [re, key] of RULES) if (re.test(label)) return key;
  return null;
}

/** Fact rows as a list whose labels open a short explanation when tapped. Values are HTML. */
export function dlHtml(rows: [string, string][]): string {
  const seen = new Set<string>();
  return `<dl>${rows.map(([k, v]) => {
    const key = termFor(k);
    if (!key || !GLOSSARY[key]) return `<dt>${esc(k)}</dt><dd>${v}</dd>`;
    const first = !seen.has(key);
    seen.add(key);
    const g = GLOSSARY[key];
    return `<dt><button class="term" data-term="${key}" aria-expanded="false" title="What is this?">${esc(k)}</button></dt><dd>${v}</dd>` +
      (first ? `<dd class="explain" data-for="${key}" hidden><b>${esc(g.title)}.</b> ${esc(g.text)}</dd>` : "");
  }).join("")}</dl>`;
}

// ---------------------------------------------------------------- light travel
export const EVENTS: [number, string][] = [
  [2015, "New Horizons flew past Pluto"], [1990, "the Hubble Space Telescope was launched"],
  [1977, "the Voyager probes set off"], [1969, "people first walked on the Moon"],
  [1957, "Sputnik, the first satellite, was launched"], [1947, "India became independent"],
  [1915, "Einstein published general relativity"], [1903, "the Wright brothers made the first powered flight"],
  [1876, "the telephone was patented"], [1846, "Neptune was discovered"], [1781, "Uranus was discovered"],
  [1687, "Newton published his laws of motion and gravity"], [1653, "the Taj Mahal was completed"],
  [1610, "Galileo first turned a telescope to the sky"], [1543, "Copernicus put the Sun at the centre"],
  [1492, "Columbus crossed the Atlantic"], [1440, "Gutenberg built his printing press"],
  [1206, "Genghis Khan founded the Mongol Empire"], [1054, "a supernova made the Crab Nebula"],
  [499, "Aryabhata wrote the Aryabhatiya"], [150, "Ptolemy wrote the Almagest"],
  [117, "the Roman Empire was at its largest"], [-250, "Ashoka ruled the Maurya Empire"],
  [-2560, "the Great Pyramid of Giza was built"], [-3000, "the first stage of Stonehenge was built"],
];

const yearText = (y: number) => (y > 0 ? String(y) : `${(1 - y).toLocaleString("en")} BC`);

/** When the light we see now left a star `ly` light-years away, with a moment in history if one fits. */
export function lightTravel(ly: number, nowYear: number): { year: number; ago: number; text: string } | null {
  if (!(ly > 0) || !Number.isFinite(ly)) return null;
  const year = Math.round(nowYear - ly);
  const ago = nowYear - year;
  if (ago > 6000) {
    const n = Math.round(ago / (ago > 100000 ? 10000 : 1000)) * (ago > 100000 ? 10000 : 1000);
    const when = ago > 12000 ? ", before people had started farming" : ", before writing was invented";
    return { year, ago, text: `The light you see left it about ${n.toLocaleString("en")} years ago${when}.` };
  }
  const agoText = ago < 1.5 ? "about a year ago" : `${ago.toLocaleString("en")} years ago`;
  let text = `The light you see left it in ${yearText(year)}, ${agoText}.`;
  const tol = Math.max(2, ago * 0.1);
  let best: [number, string] | null = null;
  for (const e of EVENTS) if (Math.abs(e[0] - year) <= tol && (!best || Math.abs(e[0] - year) < Math.abs(best[0] - year))) best = e;
  if (best) text += ` That's ${best[0] === year ? "the year" : "around when"} ${best[1]}${best[0] === year ? "" : ` (${yearText(best[0])})`}.`;
  return { year, ago, text };
}

// ---------------------------------------------------------------- star-types chart
const X0 = -0.5, X1 = 4.0, Y0 = -8, Y1 = 17;
const PAD = { l: 26, r: 8, t: 8, b: 20 };

export function hrPoint(bpRp: number, absMag: number, w: number, h: number): { x: number; y: number } | null {
  if (!Number.isFinite(bpRp) || !Number.isFinite(absMag)) return null;
  const fx = (Math.max(X0, Math.min(X1, bpRp)) - X0) / (X1 - X0);
  const fy = (Math.max(Y0, Math.min(Y1, absMag)) - Y0) / (Y1 - Y0);
  return { x: PAD.l + fx * (w - PAD.l - PAD.r), y: PAD.t + fy * (h - PAD.t - PAD.b) };
}

export function hrHtml(): string {
  return `<figure class="hr"><canvas aria-label="Star-types chart: brightness against colour"></canvas>
<figcaption>Where this star fits: each dot is a star within 160 light-years. <button class="term" data-term="hrd" aria-expanded="false">How to read this</button></figcaption>
<p class="explain" data-for="hrd" hidden>This is a Hertzsprung–Russell diagram. Left is hot and blue, right is cool and red; up is more powerful. Most stars, like the Sun, sit on the diagonal band, the <b>main sequence</b>, where they spend most of their lives burning hydrogen. Swollen, ageing <b>giants</b> sit top-right, and the small hot cores left behind by dead stars, <b>white dwarfs</b>, sit bottom-left.</p></figure>`;
}

/** Draws the chart; `mark` is the selected star (colour index, absolute magnitude). */
export function drawHR(canvas: HTMLCanvasElement, near: NearStars | null, mark: { bpRp: number; absMag: number } | null, red: boolean): void {
  const w = canvas.clientWidth || 300, h = canvas.clientHeight || 170;
  const dpr = pixelRatio();
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const ink = red ? "rgba(255,90,90," : "rgba(200,210,240,";
  ctx.strokeStyle = ink + "0.18)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(PAD.l, PAD.t); ctx.lineTo(PAD.l, h - PAD.b); ctx.lineTo(w - PAD.r, h - PAD.b); ctx.stroke();
  ctx.fillStyle = ink + "0.55)"; ctx.font = "10px Inter, system-ui, sans-serif";
  ctx.fillText("hot", PAD.l + 2, h - 6); ctx.textAlign = "right"; ctx.fillText("cool", w - PAD.r, h - 6);
  ctx.save(); ctx.translate(11, h / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillText("brighter →", 0, 0); ctx.restore();
  if (near) {
    for (let i = 0; i < near.count; i++) {
      const p = hrPoint(near.bpRp[i], near.absmag[i], w, h);
      if (!p) continue;
      const c = near.rgb[i];
      ctx.fillStyle = red ? "rgba(255,80,80,0.35)" : `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},0.35)`;
      ctx.fillRect(p.x - 0.7, p.y - 0.7, 1.4, 1.4);
    }
  }
  ctx.textAlign = "left"; ctx.fillStyle = ink + "0.7)";
  const lab = (t: string, b: number, m: number) => { const p = hrPoint(b, m, w, h)!; ctx.fillText(t, p.x, p.y); };
  lab("main sequence", 2.0, 6.2); lab("giants", 2.0, -1.0); lab("white dwarfs", -0.3, 15.6);
  const sun = hrPoint(0.82, 4.67, w, h)!;
  ctx.strokeStyle = red ? "#ff6b6b" : "#ffd98a"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 3.2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = red ? "#ff6b6b" : "#ffd98a"; ctx.fillText("Sun", sun.x + 6, sun.y + 3);
  if (mark) {
    const p = hrPoint(mark.bpRp, mark.absMag, w, h);
    if (p) {
      ctx.strokeStyle = red ? "#ff5a5a" : "#9fbaff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
}
