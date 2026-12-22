import { describe, expect, it } from "vitest";
import { phrases, rankVoices, spoken } from "../src/ui/voice";
import { LESSONS, TOURS } from "../src/ui/tour";

const v = (name: string, lang: string, def = false) => ({ name, lang, default: def, localService: true, voiceURI: name }) as SpeechSynthesisVoice;

describe("narration", () => {
  it("says star names and units the way people say them", () => {
    expect(spoken("Betelgeuse and Rigel")).toBe("Beetel-juice and Rye-jel");
    expect(spoken("about 3,500 °C at 640 ly")).toBe("about 3,500 degrees Celsius at 640 light-years");
    expect(spoken("Sgr A* weighs ~4 million Suns")).toBe("Sagittarius A star weighs about 4 million Suns");
    expect(spoken("M42 and NGC 7000")).toBe("M 42 and N G C 7000");
  });

  it("reads in phrases: the title, then each sentence, with dashes as short breaks", () => {
    const p = phrases("Orion, the hunter", "Look for three stars in a row. That's his belt — and below it, a sword! Can you see it?");
    expect(p.map((x) => x.shown)).toEqual(["Orion, the hunter", "Look for three stars in a row.", "That's his belt", "and below it, a sword!", "Can you see it?"]);
    expect(p[0].pause).toBeGreaterThan(p[1].pause);
    expect(p[2].pause).toBeLessThan(p[1].pause);
    expect(p[4].pitch).toBeGreaterThan(1);
  });

  it("slows down for sentences full of numbers", () => {
    const [a, b] = phrases("", "It is close. It is 4.24 light-years, or 40,140,000,000,000 km away.");
    expect(b.rate).toBeLessThan(a.rate);
  });

  it("keeps every tour and lesson stop in phrases short enough for phone voices", () => {
    for (const t of [...TOURS, ...LESSONS]) for (const s of t.steps) {
      for (const p of phrases(s.title, s.text)) expect(p.text.length).toBeLessThan(400);
    }
  });

  it("prefers natural voices in the reader's English and drops novelty and non-English ones", () => {
    const ranked = rankVoices([v("Albert", "en-US"), v("Google Deutsch", "de-DE"), v("Alex", "en-US", true),
      v("Microsoft Aria Online (Natural) - English (United States)", "en-US"), v("Rishi", "en-IN"), v("Google UK English Female", "en-GB")], "en-IN");
    expect(ranked[0].name).toMatch(/Natural/);
    expect(ranked.map((x) => x.name)).not.toContain("Google Deutsch");
    expect(ranked.map((x) => x.name)).not.toContain("Albert");
    expect(ranked.findIndex((x) => x.name === "Rishi")).toBeLessThan(ranked.findIndex((x) => x.name === "Alex"));
  });
});
