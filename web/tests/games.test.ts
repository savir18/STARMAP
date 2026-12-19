import { describe, expect, it } from "vitest";
import { compareQuestion, constellationQuestion, dailyQuestions, daySeed, lightQuestion, Logbook, QuizRun, seeded, type Fig, type StarFacts } from "../src/ui/games";
import { EVENTS } from "../src/ui/learn";

const figs: Fig[] = ["Orion", "Ursa Major", "Cassiopeia", "Scorpius", "Leo", "Cygnus", "Lyra", "Taurus", "Gemini", "Crux"]
  .map((name, i) => ({ id: name.slice(0, 3), name, label: [i * 30, 10] as [number, number] }));
const stars: StarFacts[] = [
  { name: "Sirius", ly: 8.6, radius: 1.7, teff: 9900, mag: -1.4 },
  { name: "Vega", ly: 25, radius: 2.4, teff: 9600, mag: 0.0 },
  { name: "Arcturus", ly: 37, radius: 25, teff: 4300, mag: -0.1 },
  { name: "Betelgeuse", ly: 550, radius: 760, teff: 3600, mag: 0.5 },
  { name: "Rigel", ly: 860, radius: 79, teff: 12000, mag: 0.1 },
  { name: "Deneb", ly: 2600, radius: 200, teff: 8500, mag: 1.3 },
  { name: "Polaris", ly: 430, radius: 46, teff: 6000, mag: 2.0 },
  { name: "Altair", ly: 17, radius: 1.8, teff: 7700, mag: 0.8 },
];

describe("games", () => {
  it("gives the same questions to everyone on the same day, and new ones the next day", () => {
    const a = dailyQuestions(daySeed(new Date(2026, 11, 18)), figs, stars, EVENTS, 2026);
    const b = dailyQuestions(daySeed(new Date(2026, 11, 18)), figs, stars, EVENTS, 2026);
    const c = dailyQuestions(daySeed(new Date(2026, 11, 19)), figs, stars, EVENTS, 2026);
    expect(a.length).toBe(5);
    expect(a.map((q) => q.prompt)).toEqual(b.map((q) => q.prompt));
    expect(a.map((q) => q.prompt)).not.toEqual(c.map((q) => q.prompt));
  });
  it("asks which constellation it is, with the right name among four", () => {
    const q = constellationQuestion(figs, seeded(3))!;
    expect(q.choices.length).toBe(4);
    expect(new Set(q.choices).size).toBe(4);
    expect(q.choices[q.answer]).toBe(figs.find((f) => f.id === q.id)!.name);
  });
  it("only compares stars that differ clearly, and knows which wins", () => {
    for (let s = 1; s < 30; s++) {
      const q = compareQuestion(stars, "farther", seeded(s))!;
      const [a, b] = [q.a.ly!, q.b.ly!];
      expect(Math.max(a, b) / Math.min(a, b)).toBeGreaterThanOrEqual(1.3);
      expect(q.choices[q.answer]).toBe(a > b ? q.a.name : q.b.name);
    }
    const hot = compareQuestion(stars, "hotter", seeded(4))!;
    expect(hot.choices[hot.answer]).toBe(hot.a.teff! > hot.b.teff! ? hot.a.name : hot.b.name);
  });
  it("matches a star's light to what was happening on Earth when it set off", () => {
    const q = lightQuestion(stars, EVENTS, 2026, seeded(2))!;
    const left = 2026 - q.star.ly!;
    const right = EVENTS.find((e) => e[1] === q.choices[q.answer])!;
    // the right answer is the closest event to the departure year; every wrong one is much further off
    for (const c of q.choices) if (c !== q.choices[q.answer]) {
      const e = EVENTS.find((x) => x[1] === c)!;
      expect(Math.abs(e[0] - left)).toBeGreaterThan(Math.abs(right[0] - left) * 2);
    }
  });
  it("scores a run and writes a share line without giving the answers away", () => {
    const qs = dailyQuestions(daySeed(new Date(2026, 11, 18)), figs, stars, EVENTS, 2026);
    const run = new QuizRun(qs);
    qs.forEach((q, i) => { run.answer(i % 2 ? q.answer : (q.answer + 1) % q.choices.length); run.next(); });
    expect(run.done).toBe(true);
    expect(run.score).toBe(2);
    const share = run.shareText("18 Dec 2026");
    expect(share).toContain("2/5");
    expect(share).toMatch(/[✓✗]{5}/);
    for (const q of qs) expect(share).not.toContain(q.choices[q.answer]);
  });
  it("keeps a logbook of badges, each earned once", () => {
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const log = new Logbook(st);
    expect(log.unlock("first-tour")).toBe(true);
    expect(log.unlock("first-tour")).toBe(false);
    expect(new Logbook(st).has("first-tour")).toBe(true);
    expect(log.tally("objects", "m31")).toBe(1);
    expect(log.tally("objects", "m31")).toBe(1); // the same object twice counts once
    expect(log.tally("objects", "m42")).toBe(2);
  });
});

describe("explanations", () => {
  it("gives temperatures in Celsius, rounded", () => {
    const q = compareQuestion([{ name: "Hot", teff: 9900, mag: 0 }, { name: "Cool", teff: 3600, mag: 0 }], "hotter", seeded(1))!;
    expect(q.explain).toContain("about 9,600 °C");
    expect(q.explain).toContain("about 3,300 °C");
  });
});
