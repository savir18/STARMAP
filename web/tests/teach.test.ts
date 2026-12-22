import { describe, expect, it } from "vitest";
import { LESSON_PLANS, worksheetHtml } from "../src/ui/teach";
import { LESSONS, TOURS } from "../src/ui/tour";
import type { Question } from "../src/ui/games";

const GAMES = new Set(["daily", "hunt", "con", "compare", "light", "birthday", "meteors", "scale", "point", "calendar", "maker"]);

describe("teacher lesson plans", () => {
  it("has several plans, each with goals, timings and steps", () => {
    expect(LESSON_PLANS.length).toBeGreaterThanOrEqual(5);
    for (const p of LESSON_PLANS) {
      expect(p.goals.length).toBeGreaterThan(0);
      expect(p.steps.length).toBeGreaterThanOrEqual(3);
      expect(p.steps.reduce((a, s) => a + s.minutes, 0)).toBe(p.minutes);
      expect(p.questions.length).toBeGreaterThanOrEqual(4);
    }
    expect(new Set(LESSON_PLANS.map((p) => p.id)).size).toBe(LESSON_PLANS.length);
  });
  it("only points at lessons, tours and games that exist", () => {
    const tours = new Set([...LESSONS, ...TOURS].map((t) => t.id));
    for (const p of LESSON_PLANS) for (const s of p.steps) {
      if (!s.open) continue;
      if (s.open.kind === "game") expect(GAMES.has(s.open.id), s.open.id).toBe(true);
      else expect(tours.has(s.open.id), s.open.id).toBe(true);
    }
  });
});

describe("worksheets", () => {
  const plan = LESSON_PLANS[0];
  const extra: Question[] = [{ kind: "compare", what: "farther", a: { name: "Sirius", mag: -1.4, ly: 8.6 }, b: { name: "Rigel", mag: 0.1, ly: 860 },
    prompt: "Which star is farther away?", choices: ["Sirius", "Rigel"], answer: 1, explain: "Rigel is about 860 light-years away." }];
  const html = worksheetHtml(plan, extra, "Class 6B");
  it("is a whole printable page with the plan's questions and the extra ones", () => {
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain("@media print");
    expect(html).toContain("Class 6B");
    for (const q of plan.questions) expect(html).toContain(q.q.replace(/&/g, "&amp;").replace(/</g, "&lt;"));
    expect(html).toContain("Which star is farther away?");
  });
  it("puts the answers on their own page at the end", () => {
    const key = html.indexOf("Answers");
    expect(key).toBeGreaterThan(html.indexOf("Which star is farther away?"));
    expect(html.slice(key - 200, key)).toContain("page-break");
    expect(html.slice(key)).toContain("Rigel");
  });
  it("escapes anything typed in", () => {
    expect(worksheetHtml(plan, [], "<script>x</script>")).not.toContain("<script>x");
  });
});
