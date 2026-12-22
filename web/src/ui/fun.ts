// Birthday stars, home-made constellations and meteor showers: the logic, kept apart from the page.

const YEAR_MS = 365.25 * 86400e3;

export interface DistStar { name: string; ly: number; mag: number; index: number }
export interface BirthdayStar extends DistStar { leftOn: Date; before: boolean }

/**
 * Stars whose light set off around the day you were born: the ones whose distance in light-years is
 * closest to your age. `before` means the light left a little before your birthday.
 */
export function birthdayStars(stars: DistStar[], birth: Date, now: Date, n = 3): BirthdayStar[] {
  const age = (now.getTime() - birth.getTime()) / YEAR_MS;
  if (!(age > 0.5)) return [];
  return stars
    .filter((s) => s.ly > 0 && Math.abs(s.ly - age) < Math.max(3, age * 0.25))
    .map((s) => ({ s, score: Math.abs(s.ly - age) + Math.max(0, s.mag - 2) * 0.35 })) // a bright star a bit further off beats a faint exact one
    .sort((a, b) => a.score - b.score)
    .slice(0, n)
    .map(({ s }) => ({ ...s, leftOn: new Date(now.getTime() - s.ly * YEAR_MS), before: s.ly > age }));
}

// ---------------------------------------------------------------- your own constellation

export interface MyFigure { name: string; lines: [number, number][][] }

/** Compact, URL-safe text for a figure: name, then segments of "ra,dec" points (0.01 degree). */
export function encodeFigure(f: MyFigure): string {
  const segs = f.lines.filter((s) => s.length > 1).map((s) => s.map(([ra, dec]) => `${ra.toFixed(2)},${dec.toFixed(2)}`).join(";"));
  return `${encodeURIComponent(f.name.slice(0, 40))}~${segs.join("|")}`;
}

export function decodeFigure(text: string): MyFigure | null {
  const i = text.indexOf("~");
  if (i < 0) return null;
  let name: string;
  try { name = decodeURIComponent(text.slice(0, i)).slice(0, 40); } catch { return null; }
  const lines: [number, number][][] = [];
  for (const seg of text.slice(i + 1).split("|")) {
    const pts: [number, number][] = [];
    for (const p of seg.split(";")) {
      const [ra, dec] = p.split(",").map(Number);
      if (Number.isFinite(ra) && Number.isFinite(dec) && ra >= 0 && ra < 360.01 && Math.abs(dec) <= 90) pts.push([ra, dec]);
    }
    if (pts.length > 1) lines.push(pts.slice(0, 40));
    if (lines.length >= 20) break;
  }
  return lines.length ? { name: name || "My constellation", lines } : null;
}

// ---------------------------------------------------------------- meteor showers

export interface Shower {
  id: string; name: string; month: number; day: number; ra: number; dec: number; zhr: number; speed: number;
  parent: string; note: string;
}

/**
 * The major annual showers (International Meteor Organization calendar): peak date (it can shift a
 * day from year to year), radiant, rate at best (ZHR), meteor speed in km/s, and the parent body.
 */
export const SHOWERS: Shower[] = [
  { id: "qua", name: "Quadrantids", month: 1, day: 3, ra: 230, dec: 49, zhr: 110, speed: 41, parent: "asteroid 2003 EH1", note: "A short, sharp peak of only a few hours, best seen from the north." },
  { id: "lyr", name: "Lyrids", month: 4, day: 22, ra: 271, dec: 34, zhr: 18, speed: 49, parent: "comet Thatcher (C/1861 G1)", note: "One of the oldest showers on record: the Chinese saw it in 687 BC." },
  { id: "eta", name: "Eta Aquariids", month: 5, day: 6, ra: 338, dec: -1, zhr: 50, speed: 66, parent: "Halley's Comet", note: "Dust from Halley's Comet, fast meteors best before dawn, especially from the south." },
  { id: "sda", name: "Southern Delta Aquariids", month: 7, day: 30, ra: 340, dec: -16, zhr: 25, speed: 41, parent: "comet 96P/Machholz", note: "A steady trickle through late July, good from India and the south." },
  { id: "per", name: "Perseids", month: 8, day: 12, ra: 48, dec: 58, zhr: 100, speed: 59, parent: "comet Swift–Tuttle", note: "The summer favourite: bright, fast meteors, often leaving glowing trails." },
  { id: "dra", name: "Draconids", month: 10, day: 8, ra: 262, dec: 54, zhr: 10, speed: 20, parent: "comet Giacobini–Zinner", note: "Slow meteors, best in the evening; usually quiet, but it has stormed before." },
  { id: "ori", name: "Orionids", month: 10, day: 21, ra: 95, dec: 16, zhr: 20, speed: 66, parent: "Halley's Comet", note: "Halley's dust again, this time coming from beside Orion's club." },
  { id: "leo", name: "Leonids", month: 11, day: 17, ra: 152, dec: 22, zhr: 15, speed: 71, parent: "comet Tempel–Tuttle", note: "The fastest meteors; in 1833 and 1966 they came as storms of thousands an hour." },
  { id: "gem", name: "Geminids", month: 12, day: 14, ra: 112, dec: 33, zhr: 150, speed: 35, parent: "asteroid 3200 Phaethon", note: "The year's richest shower, and unusual: its parent is a rocky asteroid, not a comet." },
  { id: "urs", name: "Ursids", month: 12, day: 22, ra: 217, dec: 76, zhr: 10, speed: 33, parent: "comet Tuttle (8P)", note: "A modest shower right at the winter solstice, from near the Little Dipper." },
];

/** Each shower's next peak night from `now` (a peak still under way today counts), soonest first. */
export function upcomingShowers(now: Date): { shower: Shower; peak: Date; days: number }[] {
  const out = SHOWERS.map((s) => {
    let peak = new Date(now.getFullYear(), s.month - 1, s.day);
    if (peak.getTime() < now.getTime() - 86400e3) peak = new Date(now.getFullYear() + 1, s.month - 1, s.day);
    return { shower: s, peak, days: Math.round((peak.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400e3) };
  });
  return out.sort((a, b) => a.peak.getTime() - b.peak.getTime());
}

/** A pretend meteor for the animation: it starts near the radiant and runs away from it. */
export interface Streak { a: number; r0: number; len: number; born: number; life: number; bright: number }
export function spawnStreak(now: number, rnd: () => number = Math.random): Streak {
  return { a: rnd() * Math.PI * 2, r0: 0.08 + rnd() * 0.5, len: 0.08 + rnd() * 0.18, born: now, life: 350 + rnd() * 650, bright: 0.5 + rnd() * 0.5 };
}
