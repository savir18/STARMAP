// Listen to the sky: a line sweeps over the stars in view and each one it meets plays a note. Colour sets the pitch
// (blue high, red low), brightness the loudness. Made in the browser, with no sound files.
import { pixelRatio } from "../render/quality";
export interface Note { x: number; y: number; at: number; hz: number; loud: number; colour: string }
export interface SkyStar { x: number; y: number; mag: number; bpRp: number; colour: string }
/** Two and a half octaves of a five-note scale, low to high: any of them sound well together. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28].map((s) => 174.61 * 2 ** (s / 12));

/** Turns the stars in view into notes: the brightest `most`, in the order the line meets them, over `seconds`. */
export function compose(stars: SkyStar[], width: number, seconds = 14, most = 60): Note[] {
  const top = [...stars].sort((a, b) => a.mag - b.mag).slice(0, most);
  if (!top.length) return [];
  const bright = top[0].mag, faint = Math.max(bright + 1, top[top.length - 1].mag);
  return top.map((s) => {
    const c = Number.isFinite(s.bpRp) ? s.bpRp : 0.8, k = Math.min(1, Math.max(0, (2.2 - c) / 2.5));
    return { x: s.x, y: s.y, at: (s.x / width) * seconds, hz: SCALE[Math.round(k * (SCALE.length - 1))], loud: 0.25 + 0.75 * ((faint - s.mag) / (faint - bright)), colour: s.colour };
  }).sort((a, b) => a.at - b.at);
}

export interface Playing { stop: () => void }
export function play(notes: Note[], canvas: HTMLCanvasElement, seconds: number, done: () => void): Playing {
  const AC = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  const audio = AC ? new AC() : null, t0 = performance.now(), ctx = canvas.getContext("2d")!;
  if (audio) {
    void audio.resume();
    const out = audio.createGain(), echo = audio.createDelay(1), back = audio.createGain(); // a little echo gives it space
    out.gain.value = 0.5; echo.delayTime.value = 0.31; back.gain.value = 0.32;
    out.connect(audio.destination); out.connect(echo); echo.connect(back); back.connect(echo); back.connect(audio.destination);
    for (const n of notes) {
      const t = audio.currentTime + 0.06 + n.at, g = audio.createGain(), len = 0.7 + n.loud * 1.5;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * n.loud, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      g.connect(out);
      for (const [m, a] of [[1, 1], [2.01, 0.28]]) { const o = audio.createOscillator(), v = audio.createGain(); o.type = "sine"; o.frequency.value = n.hz * m; v.gain.value = a; o.connect(v).connect(g); o.start(t); o.stop(t + len + 0.05); }
    }
  }
  let raf = 0, ended = false;
  const stop = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); void audio?.close().catch(() => {}); done(); };
  const draw = () => {
    const t = (performance.now() - t0) / 1000, dpr = pixelRatio(), W = innerWidth, H = innerHeight;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (t < seconds) { const x = (t / seconds) * W, g = ctx.createLinearGradient(x - 60, 0, x, 0); g.addColorStop(0, "rgba(63,208,224,0)"); g.addColorStop(1, "rgba(63,208,224,.22)"); ctx.fillStyle = g; ctx.fillRect(x - 60, 0, 60, H); ctx.fillStyle = "rgba(160,235,245,.8)"; ctx.fillRect(x, 0, 1, H); }
    for (const n of notes) { const d = t - n.at; if (d < 0 || d > 1.6) continue; const k = d / 1.6; ctx.globalAlpha = (1 - k) * (0.4 + 0.6 * n.loud); ctx.strokeStyle = n.colour; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.x, n.y, 6 + 34 * n.loud * k, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
    if (t > seconds + 2) { stop(); return; }
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  return { stop };
}

/** The colour a star's ring is drawn in, from blue-white to orange. */
export function noteColour(bpRp: number): string {
  const k = Math.min(1, Math.max(0, ((Number.isFinite(bpRp) ? bpRp : 0.8) + 0.3) / 2.5)), mix = (a: number, b: number) => Math.round(a + (b - a) * k);
  return `rgb(${mix(150, 255)},${mix(195, 160)},${mix(255, 95)})`;
}
