import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Narrator } from "../src/ui/voice";

// A device whose speech ends (or fails) the moment it starts: no voices installed, as in some headset browsers.
let ends = 0; // how long an utterance takes here, ms
class U { onend: (() => void) | null = null; onerror: (() => void) | null = null; rate = 1; pitch = 1; volume = 1; constructor(public text: string) {} }
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("localStorage", { getItem: () => null, setItem() {} });
  vi.stubGlobal("navigator", { language: "en-GB" });
  vi.stubGlobal("SpeechSynthesisUtterance", U);
  vi.stubGlobal("speechSynthesis", { getVoices: () => [], cancel() {}, addEventListener() {}, speak(u: U) { setTimeout(() => (ends ? u.onend : u.onerror)?.(), ends); } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const words = "The black hole at the centre of our own galaxy, as heavy as four million Suns.";
const line = { text: words, shown: words, rate: 1, pitch: 1, pause: 100 };

it("without a voice, words stay long enough to read", () => {
  ends = 0; let done = false; new Narrator().say([line], undefined, () => { done = true; });
  vi.advanceTimersByTime(2500); expect(done).toBe(false);
  vi.advanceTimersByTime(4000); expect(done).toBe(true);
});
it("with a voice, the voice sets the pace", () => {
  ends = 3500; let done = false; new Narrator().say([line], undefined, () => { done = true; });
  vi.advanceTimersByTime(3400); expect(done).toBe(false);
  vi.advanceTimersByTime(400); expect(done).toBe(true);
});
it("stopping while waiting ends it for good", () => {
  ends = 0; let done = false; const n = new Narrator(); n.say([line], undefined, () => { done = true; });
  vi.advanceTimersByTime(1000); n.stop(); vi.advanceTimersByTime(20000); expect(done).toBe(false);
});
