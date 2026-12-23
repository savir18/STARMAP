// "Play & learn": quick quiz games built from the real sky data. Pure logic; the app draws them.
import { TOURS } from "./tour";

export type Rand = () => number;

/** A small seeded random number generator (mulberry32), so a day's challenge is the same for everyone. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2026-12-18 → 20261218, from the visitor's own calendar date. */
export const daySeed = (d: Date): number => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

const pick = <T>(a: T[], r: Rand): T => a[Math.floor(r() * a.length)];
function shuffle<T>(a: T[], r: Rand): T[] {
  const p = [...a];
  for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  return p;
}

export interface Fig { id: string; name: string; label: [number, number] | null }
export interface StarFacts { name: string; ly?: number; radius?: number; teff?: number; mag: number; index?: number }

interface Base { prompt: string; choices: string[]; answer: number; explain: string }
export interface ConQ extends Base { kind: "con"; id: string; at: [number, number] }
export type CompareKind = "farther" | "bigger" | "hotter" | "brighter";
export interface CompareQ extends Base { kind: "compare"; what: CompareKind; a: StarFacts; b: StarFacts }
export interface LightQ extends Base { kind: "light"; star: StarFacts }
export type Question = ConQ | CompareQ | LightQ;

/** The constellations most people can learn to spot; the quiz sticks to these. */
const FAMILIAR = new Set(["Orion", "Ursa Major", "Ursa Minor", "Cassiopeia", "Scorpius", "Leo", "Cygnus", "Lyra", "Taurus", "Gemini",
  "Crux", "Sagittarius", "Canis Major", "Aquila", "Pegasus", "Perseus", "Auriga", "Bootes", "Boötes", "Virgo", "Andromeda", "Centaurus", "Draco", "Cepheus", "Aries", "Pisces", "Aquarius", "Capricornus", "Cancer", "Libra", "Hercules", "Corona Borealis"]);

export function constellationQuestion(figs: Fig[], r: Rand, skip: Set<string> = new Set()): ConQ | null {
  const pool = figs.filter((f) => f.label && (FAMILIAR.has(f.name) || figs.length <= 12));
  const fresh = pool.filter((f) => !skip.has(f.id));
  if (pool.length < 4 || !fresh.length) return null;
  const f = pick(fresh, r);
  const others = shuffle(pool.filter((x) => x.id !== f.id), r).slice(0, 3).map((x) => x.name);
  const choices = shuffle([f.name, ...others], r);
  return { kind: "con", id: f.id, at: f.label!, prompt: "Which constellation is this?", choices, answer: choices.indexOf(f.name),
    explain: `It's ${f.name}. Look for its shape again next time you're out.` };
}

const VALUE: Record<CompareKind, (s: StarFacts) => number | undefined> = {
  farther: (s) => s.ly, bigger: (s) => s.radius, hotter: (s) => s.teff, brighter: (s) => (Number.isFinite(s.mag) ? -s.mag : undefined),
};
const ASK: Record<CompareKind, string> = {
  farther: "Which star is farther away?", bigger: "Which star is bigger?", hotter: "Which star is hotter?", brighter: "Which looks brighter in our sky?",
};
const fmt = (n: number) => (n >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(n < 10 ? 1 : 0));
const SAY: Record<CompareKind, (s: StarFacts) => string> = {
  farther: (s) => `${s.name} is ${fmt(s.ly!)} light-years away`,
  bigger: (s) => `${s.name} is ${fmt(s.radius!)} times as wide as the Sun`,
  hotter: (s) => `${s.name}'s surface is about ${(Math.round((s.teff! - 273) / 100) * 100).toLocaleString("en-US")} °C`,
  brighter: (s) => `${s.name} shines at magnitude ${s.mag.toFixed(1)}`,
};

/** Two stars that clearly differ (by 30% or more; half a magnitude for brightness), and which one wins. */
export function compareQuestion(stars: StarFacts[], what: CompareKind, r: Rand): CompareQ | null {
  const ok = stars.filter((s) => { const v = VALUE[what](s); return v !== undefined && Number.isFinite(v) && (what === "brighter" || v > 0); });
  for (let tries = 0; tries < 60 && ok.length >= 2; tries++) {
    const a = pick(ok, r), b = pick(ok, r);
    if (a === b) continue;
    const va = VALUE[what](a)!, vb = VALUE[what](b)!;
    const clear = what === "brighter" ? Math.abs(va - vb) >= 0.5 : Math.max(va, vb) / Math.min(va, vb) >= 1.3;
    if (!clear) continue;
    const win = va > vb ? a : b, lose = win === a ? b : a;
    const tip = what === "brighter" ? " (Smaller magnitudes are brighter.)" : what === "hotter" ? " Hotter stars look bluer; cooler ones redder." : "";
    return { kind: "compare", what, a, b, prompt: ASK[what], choices: [a.name, b.name], answer: win === a ? 0 : 1,
      explain: `${SAY[what](win)}; ${SAY[what](lose)}.${tip}` };
  }
  return null;
}

/** The star's light left when one of these things happened on Earth: which? */
export function lightQuestion(stars: StarFacts[], events: [number, string][], nowYear: number, r: Rand): LightQ | null {
  const ok = shuffle(stars.filter((s) => s.ly && s.ly >= 8 && s.ly <= 5000), r);
  for (const s of ok) {
    const left = nowYear - s.ly!;
    const sorted = [...events].sort((x, y) => Math.abs(x[0] - left) - Math.abs(y[0] - left));
    const best = sorted[0], d0 = Math.abs(best[0] - left);
    if (d0 > Math.max(15, s.ly! * 0.15)) continue; // no event close enough
    const wrong = shuffle(sorted.filter((e) => Math.abs(e[0] - left) > Math.max(2 * d0, s.ly! * 0.35, 25)), r).slice(0, 2);
    if (wrong.length < 2) continue;
    const choices = shuffle([best[1], ...wrong.map((e) => e[1])], r);
    const yr = (y: number) => (y > 0 ? String(y) : `${(1 - y).toLocaleString("en-US")} BC`);
    return { kind: "light", star: s, prompt: `The light you see from ${s.name} tonight set off when…`, choices, answer: choices.indexOf(best[1]),
      explain: `${s.name} is about ${fmt(s.ly!)} light-years away, so its light left around ${yr(Math.round(left))}: about when ${best[1]} (${yr(best[0])}).` };
  }
  return null;
}

/** Five mixed questions for a day. */
export function dailyQuestions(seed: number, figs: Fig[], stars: StarFacts[], events: [number, string][], nowYear: number): Question[] {
  const r = seeded(seed);
  const used = new Set<string>();
  const con = () => { const q = constellationQuestion(figs, r, used); if (q) used.add(q.id); return q; };
  const kinds: CompareKind[] = shuffle(["farther", "bigger", "hotter", "brighter"], r);
  const plan: (() => Question | null)[] = [() => compareQuestion(stars, kinds[0], r), con, () => lightQuestion(stars, events, nowYear, r), () => compareQuestion(stars, kinds[1], r), con];
  const out: Question[] = [];
  for (const make of plan) { const q = make() ?? compareQuestion(stars, kinds[2], r); if (q) out.push(q); }
  return out;
}

/** A run through some questions: answers, score, and a spoiler-free line to share. */
export class QuizRun {
  i = 0;
  score = 0;
  marks: boolean[] = [];
  answered = false;
  constructor(readonly questions: Question[]) {}
  get q(): Question | null { return this.questions[this.i] ?? null; }
  get done(): boolean { return this.i >= this.questions.length; }
  answer(k: number): boolean | null {
    if (this.answered || !this.q) return null;
    this.answered = true;
    const right = k === this.q.answer;
    this.marks.push(right);
    if (right) this.score++;
    return right;
  }
  next(): void { if (!this.answered && this.q) this.marks.push(false); this.i++; this.answered = false; }
  shareText(dateLabel: string, url = "https://savir18.github.io/STARMAP/"): string {
    return `Starloom daily challenge · ${dateLabel}\n${this.marks.map((m) => (m ? "✓" : "✗")).join("")} ${this.score}/${this.questions.length}\n${url}`;
  }
}

// ---------------------------------------------------------------- logbook (badges)
/** `goal`: which tally counts towards it, and how many different things it takes. */
export interface Badge { id: string; name: string; how: string; group: "learn" | "play" | "explore" | "orbit" | "sky"; goal?: [string, number]; rare?: true }
export const BADGE_GROUPS: { id: Badge["group"]; name: string }[] = [
  { id: "learn", name: "Tours and lessons" }, { id: "play", name: "Games" }, { id: "explore", name: "Exploring" }, { id: "orbit", name: "Satellites and planets" }, { id: "sky", name: "Your sky" },
];
export const BADGES: Badge[] = [
  { id: "first-tour", name: "Tour guide", how: "Finish a guided tour", group: "learn" },
  { id: "grand-tour", name: "Grand tour", how: "Finish every guided tour", group: "learn", goal: ["tours", TOURS.length], rare: true },
  { id: "student", name: "First lesson", how: "Finish a Sky school lesson", group: "learn" },
  { id: "scholar", name: "Sky scholar", how: "Finish all four Sky school lessons", group: "learn" },
  { id: "daily", name: "Daily stargazer", how: "Finish a daily challenge", group: "play" },
  { id: "perfect", name: "Perfect night", how: "Get 5 out of 5 in a daily challenge", group: "play" },
  { id: "streak3", name: "Three in a row", how: "Finish the daily challenge three days running", group: "play" },
  { id: "streak7", name: "A week of stars", how: "Finish the daily challenge seven days running", group: "play", rare: true },
  { id: "regular", name: "Regular", how: "Finish 15 daily challenges", group: "play", goal: ["days", 15] },
  { id: "hunter", name: "Star hunter", how: "Find a star in Star hunt", group: "play" },
  { id: "eagle", name: "Eagle eyes", how: "Score 600 or more in Star hunt", group: "play" },
  { id: "con-ace", name: "Constellation ace", how: "Name 5 constellations in a row", group: "play" },
  { id: "light", name: "Time traveller", how: "Get 3 light time machine questions right", group: "play", goal: ["light", 3] },
  { id: "explorer", name: "Explorer", how: "Open 10 objects in 3D", group: "explore", goal: ["objects", 10] },
  { id: "witness", name: "Cosmic witness", how: "Watch both simulations to the end", group: "explore", goal: ["sims", 2] },
  { id: "depth", name: "Depth finder", how: "See a constellation from the side", group: "explore" },
  { id: "depth5", name: "Deep thinker", how: "See 5 constellations from the side", group: "explore", goal: ["depths", 5] },
  { id: "hologram", name: "Ghost in the glass", how: "Start hologram mode", group: "explore" },
  { id: "worlds", name: "Many birthdays", how: "Find your age on other worlds", group: "explore" },
  { id: "scale", name: "Cosmic zoom", how: "Zoom out to the edge of the universe", group: "explore" },
  { id: "deep-time", name: "Deep time", how: "Travel 100,000 years into the past or future", group: "explore" },
  { id: "reader", name: "Up to date", how: "Open the space news", group: "explore" },
  { id: "satellites", name: "Orbit watcher", how: "Open the satellites around Earth", group: "orbit" },
  { id: "orbits", name: "All the way up", how: "Look at all four kinds of orbit", group: "orbit", goal: ["orbits", 4] },
  { id: "station", name: "Station spotter", how: "Find the International Space Station", group: "orbit" },
  { id: "ride", name: "Ride along", how: "Fly behind a satellite", group: "orbit" },
  { id: "planets", name: "World hunter", how: "Visit another star's planets", group: "orbit" },
  { id: "systems10", name: "Planet collector", how: "Visit 10 planetary systems", group: "orbit", goal: ["systems", 10] },
  { id: "goldilocks", name: "Just right", how: "Find a planet with the right warmth for water", group: "orbit" },
  { id: "sizes", name: "Line-up", how: "Put a star's planets side by side", group: "orbit" },
  { id: "birthday", name: "Born under a star", how: "Find your birthday star", group: "sky" },
  { id: "meteor", name: "Shooting star", how: "Watch a meteor shower", group: "sky" },
  { id: "moon", name: "Moon watcher", how: "Look at the Moon's phases for a month", group: "sky" },
  { id: "listen", name: "Music of the stars", how: "Listen to a whole sweep of the sky", group: "sky" },
  { id: "maker", name: "Star maker", how: "Make and save your own constellation", group: "sky" },
  { id: "planner", name: "Sky planner", how: "Add a sky event to your calendar", group: "sky" },
  { id: "night", name: "Dark adapted", how: "Switch on the red night light", group: "sky" },
  { id: "sharer", name: "Postcard from space", how: "Share a picture card", group: "sky" },
  { id: "polyglot", name: "Many tongues", how: "Use Starloom in another language", group: "sky" },
  { id: "offline", name: "Off the grid", how: "Download Starloom for offline use", group: "sky" },
  { id: "vr", name: "Stargazer in VR", how: "Stand under the stars with a VR headset", group: "sky" },
  { id: "hidden", name: "Sharp eyes", how: "Find all three hidden stars on the entry page", group: "sky" },
  { id: "collector", name: "Treasure chest", how: "Earn 25 other badges", group: "sky", rare: true },
];
/** How many other badges the treasure chest takes. */
export const COLLECTOR = 25;
export interface BadgeState { got: boolean; done: number; goal: number }
export function badgeState(l: Logbook, id: string): BadgeState {
  const b = BADGES.find((x) => x.id === id)!, got = l.has(id);
  const goal = b.goal?.[1] ?? (id === "collector" ? COLLECTOR : 1);
  const done = id === "collector" ? BADGES.filter((x) => x.id !== id && l.has(x.id)).length : b.goal ? l.counted(b.goal[0]) : 0;
  return { got, done: got ? goal : Math.min(done, goal), goal };
}
/** The badge that is closest to being earned, once it has been started. */
export function nextBadge(l: Logbook): Badge | null {
  let best: Badge | null = null, top = 0;
  for (const b of BADGES) { const s = badgeState(l, b.id), part = s.goal > 1 && !s.got ? s.done / s.goal : 0; if (part > top) { top = part; best = b; } }
  return best;
}
/** The longest run of days in a row, from days written as 20261222. */
export function bestStreak(days: string[]): number {
  const n = [...new Set(days.filter((d) => /^\d{8}$/.test(d)).map((d) => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6)) / 86400e3))].sort((a, b) => a - b);
  let best = 0, run = 0;
  n.forEach((d, i) => { run = i && d === n[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
  return best;
}

type Store = Pick<Storage, "getItem" | "setItem">;
export class Logbook {
  private got: Set<string>;
  private tallies: Record<string, string[]>;
  constructor(private store: Store | null = safeStore()) {
    const read = (k: string) => { try { return JSON.parse(store?.getItem(k) ?? "null"); } catch { return null; } };
    // what was saved may come from an older version or be damaged: keep only what has the right shape
    const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []), t = read("starmap.tallies");
    this.got = new Set(texts(read("starmap.badges")));
    this.tallies = t && typeof t === "object" && !Array.isArray(t) ? Object.fromEntries(Object.entries(t).map(([k, v]) => [k, texts(v)])) : {};
  }
  /** Take on progress joined from another device. */
  adopt(badges: string[], tallies: Record<string, string[]>): void { this.got = new Set(badges); this.tallies = { ...tallies }; }
  has(id: string): boolean { return this.got.has(id); }
  /** Earn a badge; true the first time. */
  unlock(id: string): boolean {
    if (this.got.has(id)) return false;
    this.got.add(id);
    this.save();
    return true;
  }
  /** Count distinct things (objects opened, simulations finished…); returns how many so far. */
  tally(key: string, item: string): number {
    const list = (this.tallies[key] ??= []);
    if (!list.includes(item)) { list.push(item); this.save(); }
    return list.length;
  }
  items(key: string): string[] { return this.tallies[key] ?? []; }
  counted(key: string): number { return this.items(key).length; }
  /** Count something towards a badge with a goal; true when that has just completed it. */
  toward(id: string, item: string): boolean {
    const goal = BADGES.find((b) => b.id === id)?.goal;
    return !!goal && !this.has(id) && this.tally(goal[0], item) >= goal[1];
  }
  get count(): number { return this.got.size; }
  private save(): void {
    try { this.store?.setItem("starmap.badges", JSON.stringify([...this.got])); this.store?.setItem("starmap.tallies", JSON.stringify(this.tallies)); } catch { /* private mode */ }
  }
}
function safeStore(): Store | null { try { return globalThis.localStorage ?? null; } catch { return null; } }
