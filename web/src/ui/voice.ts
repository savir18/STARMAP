// Narration for tours, lessons and phone VR, using the browser's own speech voices.
// Makes it sound more like a planetarium presenter than a screen reader: picks the best voice
// on the device, says star names properly, reads in short phrases with pauses between them,
// slows a touch for numbers, and lifts the title.

/** Star names and terms that speech voices often get wrong, written the way they're said. */
const SAY: [RegExp, string][] = [
  [/\bBetelgeuse\b/g, "Beetel-juice"], [/\bRigel\b/g, "Rye-jel"], [/\bPleiades\b/g, "Plee-a-deez"], [/\bHyades\b/g, "Hy-a-deez"],
  [/\bAchernar\b/g, "Ay-ker-nar"], [/\bFomalhaut\b/g, "Fo-mal-oat"], [/\bAntares\b/g, "An-tair-eez"], [/\bAlnitak\b/g, "Al-nee-tak"],
  [/\bAlnilam\b/g, "Al-nee-lam"], [/\bSaiph\b/g, "Safe"], [/\bCassiopeia\b/g, "Kassio-pee-a"], [/\bAldebaran\b/g, "Al-debb-a-ran"],
  [/\bProcyon\b/g, "Pro-see-on"], [/\bAlcyone\b/g, "Al-sy-o-nee"], [/\bMizar\b/g, "My-zar"], [/\bAltair\b/g, "Al-tair"],
  [/\bSgr A\*/g, "Sagittarius A star"], [/\bA\*/g, "A star"], [/\bGaia\b/g, "Guy-a"],
  [/\bNGC ?(\d+)/g, "N G C $1"], [/\bIC ?(\d+)/g, "I C $1"], [/\bDR(\d)\b/g, "D R $1"], [/\bM(\d{1,3})\b/g, "M $1"],
  [/(\d)\s?°C\b/g, "$1 degrees Celsius"], [/(\d)\s?K\b/g, "$1 kelvin"], [/(\d)\s?°/g, "$1 degrees"],
  [/(\d)\s?km\/s\b/g, "$1 kilometres a second"], [/(\d)\s?ly\b/g, "$1 light-years"], [/(\d)\s?kpc\b/g, "$1 kiloparsecs"],
  [/(\d)\s?pc\b/g, "$1 parsecs"], [/(\d)\s?AU\b/g, "$1 A U"], [/(\d)\s?Gyr\b/g, "$1 billion years"], [/(\d)\s?Myr\b/g, "$1 million years"],
  [/[≈~]\s?/g, "about "], [/×/g, " times "], [/\be\.g\./g, "for example"], [/\bi\.e\./g, "that is"], [/\bvs\.?\b/g, "versus"],
  [/&/g, " and "], [/\s+/g, " "],
];

export function spoken(text: string): string {
  let t = text;
  for (const [re, say] of SAY) t = t.replace(re, say);
  return t.trim();
}

export interface Phrase { text: string; shown: string; pause: number; rate: number; pitch: number }

/**
 * Break narration into phrases a presenter would breathe between: the title, then each sentence,
 * with dashes and semicolons as shorter breaks. `shown` is the original text (for the caption).
 */
export function phrases(title: string, text: string): Phrase[] {
  const out: Phrase[] = [];
  if (title) out.push({ text: spoken(title), shown: title, pause: 650, rate: 0.94, pitch: 1.05 });
  // a sentence ends at . ! or ? followed by a space and a capital (so "4.24" and "e.g. this" stay whole)
  const sentences = text.split(/(?<=[.!?]["”’)]*)\s+(?=["“‘(]?[A-Z0-9])/);
  for (const s0 of sentences) {
    const s = s0.trim();
    if (!s) continue;
    const parts = s.split(/\s+[—–]\s+|;\s+|:\s+(?=[A-Z])/);
    parts.forEach((p, k) => {
      const last = k === parts.length - 1;
      const numbers = (p.match(/\d/g) ?? []).length;
      out.push({
        text: spoken(p),
        shown: p,
        pause: last ? (/[!?]["”’)]*$/.test(p) ? 520 : 420) : 220,
        rate: numbers > 3 ? 0.9 : 0.97, // give figures room
        pitch: /\?["”’)]*$/.test(p) ? 1.06 : /!["”’)]*$/.test(p) ? 1.04 : 1,
      });
    });
  }
  return out;
}

/** Score the device's voices: natural/neural/premium ones first, in the reader's own English, no novelty voices. */
export function rankVoices(voices: SpeechSynthesisVoice[], lang = "en-US"): SpeechSynthesisVoice[] {
  const novelty = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|espeak|grandma|grandpa|rocko|shelley|eddy|flo|reed|sandy/i;
  const score = (v: SpeechSynthesisVoice): number => {
    const l = v.lang.replace("_", "-").toLowerCase();
    if (!l.startsWith("en")) return -1000;
    let s = 0;
    if (novelty.test(v.name)) s -= 200;
    if (/natural|neural|premium|enhanced|siri/i.test(v.name)) s += 60;
    if (/^google/i.test(v.name)) s += 30;
    if (/samantha|daniel|karen|moira|serena|ava|zoe|allison|susan|tom|evan|nathan|aria|jenny|guy|sonia|ryan|libby|neerja|prabhat|rishi|veena/i.test(v.name)) s += 20;
    const want = lang.toLowerCase();
    if (l === want) s += 18;
    else if (l === "en-gb" || l === "en-us") s += 8;
    else s += 4;
    if (v.default) s += 2;
    return s;
  };
  return voices.filter((v) => score(v) > -100).sort((a, b) => score(b) - score(a));
}

export interface VoiceSettings { voice: string; speed: number; on: boolean; ambience: boolean }
const KEY = "starmap.voice";
export function loadVoiceSettings(): VoiceSettings {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { voice: typeof j.voice === "string" ? j.voice : "", speed: Math.min(1.3, Math.max(0.75, Number(j.speed) || 1)), on: j.on !== false, ambience: j.ambience === true };
  } catch { return { voice: "", speed: 1, on: true, ambience: false }; }
}
export function saveVoiceSettings(s: VoiceSettings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

/** Reads phrases one after another with pauses, can pause and resume, and tells the caption which phrase is on. */
export class Narrator {
  readonly can = typeof speechSynthesis !== "undefined";
  settings = loadVoiceSettings();
  private voices: SpeechSynthesisVoice[] = [];
  private run = 0;
  private queue: Phrase[] = [];
  private i = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private paused = false;
  private onPhrase: ((i: number) => void) | null = null;
  private onDone: (() => void) | null = null;
  speaking = false;

  constructor() {
    if (!this.can) return;
    const load = () => { this.voices = rankVoices(speechSynthesis.getVoices(), navigator.language || "en-US"); };
    load();
    speechSynthesis.addEventListener?.("voiceschanged", load);
  }

  /** English voices on this device, best first. */
  list(): SpeechSynthesisVoice[] {
    if (!this.voices.length && this.can) this.voices = rankVoices(speechSynthesis.getVoices(), navigator.language || "en-US");
    return this.voices;
  }
  voice(): SpeechSynthesisVoice | undefined {
    const all = this.list();
    return all.find((v) => v.voiceURI === this.settings.voice) ?? all[0];
  }

  /** Speak phrases in order. `onPhrase(i)` fires as each starts; `onDone` once all have been said (not when stopped). */
  say(list: Phrase[], onPhrase?: (i: number) => void, onDone?: () => void): void {
    this.stop();
    if (!this.can || !list.length) { onDone?.(); return; }
    this.queue = list; this.i = 0; this.paused = false;
    this.onPhrase = onPhrase ?? null; this.onDone = onDone ?? null;
    this.speaking = true;
    this.next(++this.run);
  }
  sayText(text: string, onDone?: () => void): void { this.say(phrases("", text), undefined, onDone); }

  stop(): void {
    this.run++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.speaking = false;
    if (this.can) speechSynthesis.cancel();
  }
  /** Pause after the current phrase is cut; resuming starts that phrase again (more reliable than speechSynthesis.pause on phones). */
  pause(): void {
    if (!this.speaking || this.paused) return;
    this.paused = true;
    this.run++;
    if (this.timer) clearTimeout(this.timer);
    if (this.can) speechSynthesis.cancel();
  }
  resume(): void {
    if (!this.speaking || !this.paused) return;
    this.paused = false;
    this.next(++this.run);
  }
  /** Say a word or two straight from a tap, so phones allow speech later. */
  unlock(): void { if (this.can) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } }

  private next(run: number): void {
    if (run !== this.run) return;
    const p = this.queue[this.i];
    if (!p) { this.speaking = false; const d = this.onDone; this.onDone = null; d?.(); return; }
    this.onPhrase?.(this.i);
    const u = new SpeechSynthesisUtterance(p.text);
    const v = this.voice();
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = p.rate * this.settings.speed;
    u.pitch = p.pitch;
    let done = false;
    const end = () => {
      if (done || run !== this.run) return;
      done = true;
      this.i++;
      this.timer = setTimeout(() => this.next(run), p.pause / Math.max(0.8, this.settings.speed));
    };
    // a device without a voice "finishes" at once: leave the words up for as long as they take to read
    const began = Date.now(), need = (p.text.length * 60) / Math.max(0.8, this.settings.speed);
    const said = () => { const took = Date.now() - began; if (took < need * 0.2) setTimeout(end, need - took); else end(); };
    u.onend = said;
    u.onerror = said;
    // some phones never report the end of an utterance: move on after a generous guess
    setTimeout(end, 1500 + (p.text.length * 95) / (p.rate * this.settings.speed));
    speechSynthesis.speak(u);
  }
}

/** A quiet, slowly shifting pad and a soft chime for each new stop, made in the browser (no audio files). */
export class Ambience {
  private ctx: AudioContext | null = null;
  private pad: GainNode | null = null;
  private oscs: OscillatorNode[] = [];

  private audio(): AudioContext | null {
    const AC = (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    this.ctx ??= new AC();
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  /** A soft two-note chime as a new stop begins. */
  chime(): void {
    const ctx = this.audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    [[659.25, 0], [987.77, 0.09]].forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(0.05, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.6);
      o.connect(g).connect(ctx.destination);
      o.start(t + d);
      o.stop(t + d + 1.7);
    });
  }

  /** A low drone under the narration, ducked while a voice is speaking. */
  start(): void {
    const ctx = this.audio();
    if (!ctx || this.pad) return;
    const pad = ctx.createGain();
    pad.gain.value = 0;
    pad.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 4);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 700;
    lp.connect(pad).connect(ctx.destination);
    for (const [f, detune] of [[110, -4], [164.81, 3], [220, 6], [329.63, -7]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = f < 200 ? "sine" : "triangle";
      o.frequency.value = f;
      o.detune.value = detune;
      g.gain.value = f < 200 ? 0.5 : 0.18;
      lfo.frequency.value = 0.05 + Math.random() * 0.08; // each note swells on its own slow cycle
      lg.gain.value = g.gain.value * 0.6;
      lfo.connect(lg).connect(g.gain);
      o.connect(g).connect(lp);
      o.start(); lfo.start();
      this.oscs.push(o, lfo);
    }
    this.pad = pad;
  }
  duck(on: boolean): void {
    if (!this.ctx || !this.pad) return;
    this.pad.gain.cancelScheduledValues(this.ctx.currentTime);
    this.pad.gain.linearRampToValueAtTime(on ? 0.018 : 0.035, this.ctx.currentTime + 0.6);
  }
  stop(): void {
    if (!this.ctx || !this.pad) return;
    const pad = this.pad, oscs = this.oscs, t = this.ctx.currentTime;
    pad.gain.cancelScheduledValues(t);
    pad.gain.setValueAtTime(pad.gain.value, t);
    pad.gain.linearRampToValueAtTime(0, t + 1.5);
    setTimeout(() => { for (const o of oscs) { try { o.stop(); } catch { /* already stopped */ } } }, 1700);
    this.pad = null;
    this.oscs = [];
  }
}
