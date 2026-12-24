// Hologram mode: the same object drawn from several sides at once, laid out so that a clear plastic pyramid (or one
// sheet at 45 degrees) reflects it into thin air: the old stage trick called Pepper's ghost. See docs/hologram.md.
import { isUhd, pixelRatio } from "../render/quality";
import type { Scene } from "../render/scene";
import { ModelViewer } from "../render/model3d";
import "./hologram.css";

export type Layout = "four" | "three" | "one" | "flat";
export const LAYOUTS: { id: Layout; name: string; hint: string }[] = [
  { id: "four", name: "Pyramid", hint: "Four sides. Put a clear pyramid in the middle and look from any side." },
  { id: "three", name: "Stage", hint: "Three sides, for a display box with its back to a wall." },
  { id: "one", name: "One sheet", hint: "One big picture for a single clear sheet leaning at 45 degrees." },
  { id: "flat", name: "Plain", hint: "One upright picture on black, for see-through screens, projectors and hologram fans." },
];
/** One picture on the screen: rotate by `turn` about the centre, step `out` from it, mirror if `flip`; seen from `yaw` more. */
export interface Face { turn: number; out: number; flip: boolean; yaw: number }
export interface Plan { cx: number; cy: number; size: number; hole: number; faces: Face[] }

/**
 * Where the pictures go. The mirror sheets lean at 45 degrees, so a point further from the middle of the screen shows up
 * higher (screen below) or lower (screen above, face down). A reflection turns things over, so each picture is drawn
 * upside down, not turned round: that way left stays left.
 */
export function layoutPlan(layout: Layout, w: number, h: number, scale = 1, above = false): Plan {
  const q = Math.PI / 2;
  if (layout === "flat") return { cx: w / 2, cy: h / 2, size: Math.min(w, h) * scale, hole: 0, faces: [{ turn: 0, out: 0, flip: false, yaw: 0 }] };
  if (layout === "one") return { cx: w / 2, cy: h / 2, size: Math.min(w, h) * scale, hole: 0, faces: [{ turn: 0, out: 0, flip: true, yaw: 0 }] };
  const four = layout === "four", side = above ? 1 : -1; // which way round the views go: a screen held face down swaps near and far
  const room = four ? Math.min(w, h) / 2 : Math.min(w / 2, h / 1.43), hole = room * 0.14, size = (room - hole) * scale;
  const out = (hole + size / 2) * (above ? -1 : 1), edge = (room - hole) / 2, cy = four ? h / 2 : above ? h - edge : edge; // the side pictures need room behind the middle
  return { cx: w / 2, cy, size, hole, faces: (four ? [0, 1, 2, 3] : [0, 1, 3]).map((k) => ({ turn: k * q, out, flip: true, yaw: side * k * q })) };
}

/** The pieces to cut for a pyramid whose wide edge is `wide` cm, with a `small` cm hole at the point: 45 degree sides. */
export function pyramidPiece(wide: number, small = 1): { wide: number; small: number; height: number; tall: number } {
  const run = (wide - small) / 2;
  return { wide, small, height: run * Math.SQRT2, tall: run };
}
/** A sheet to print at full size: four pieces, with lines to cut along. Units are millimetres. */
export function template(wide: number, small = 1): string {
  const p = pyramidPiece(wide, small), W = p.wide * 10, S = p.small * 10, H = p.height * 10, gap = 6, m = 10, off = (W - S) / 2;
  // every second piece is turned over, so that the four fit side by side
  const step = (W + S) / 2 + gap, w = m * 2 + step * 3 + W, h = m * 2 + H + 24;
  const piece = (k: number) => { const x = m + k * step; return k % 2 ? `M${x} ${m}h${W}l${-off} ${H}h${-S}z` : `M${x + off} ${m}h${S}l${off} ${H}h${-W}z`; };
  const f = (n: number) => n.toFixed(1).replace(/\.0$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w)}mm" height="${f(h)}mm" viewBox="0 0 ${f(w)} ${f(h)}"><rect width="100%" height="100%" fill="#fff"/>${[0, 1, 2, 3].map((k) => `<path d="${piece(k)}" fill="none" stroke="#000" stroke-width=".4"/>`).join("")}<g font-family="Helvetica,Arial,sans-serif" font-size="4.5" fill="#000"><text x="${m}" y="${f(m + H + 9)}">Starloom hologram pyramid: cut four. Wide edge ${f(p.wide)} cm, narrow edge ${f(p.small)} cm, height ${f(p.height)} cm. Tape the slanted edges together.</text><text x="${m}" y="${f(m + H + 15)}">Print at 100%. This line should measure 5 cm:</text><path d="M${m + 100} ${f(m + H + 13.5)}h50m0-2v4m-50-4v4" stroke="#000" stroke-width=".4" fill="none"/></g></svg>`;
}

export interface HologramSubject { id: string; name: string; group: string; scene: () => Promise<Scene> }
export interface HologramOptions { subjects: HologramSubject[]; first: string; closed: () => void; started: () => void; toast: (t: string) => void }
interface Saved { layout: Layout; above: boolean; scale: number; spin: number; cm: number }
const KEY = "starmap.hologram";
const load = (): Saved => {
  const d: Saved = { layout: "four", above: false, scale: 1, spin: 1, cm: 7 };
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? "{}"), n = (v: unknown, a: number, b: number, e: number) => (Number.isFinite(Number(v)) && v !== null && v !== undefined ? Math.min(b, Math.max(a, Number(v))) : e);
    return { layout: LAYOUTS.some((l) => l.id === j.layout) ? j.layout : d.layout, above: j.above === true, scale: n(j.scale, 0.5, 1, 1), spin: n(j.spin, 0, 3, 1), cm: n(j.cm, 5, 40, 7) };
  } catch { return d; }
};

export interface Hologram { close: () => void; state: () => Record<string, unknown> }
export function openHologram(host: HTMLElement, o: HologramOptions): Hologram {
  const st = load(), save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* private mode */ } };
  const groups = [...new Set(o.subjects.map((s) => s.group))];
  host.innerHTML = `<canvas class="holo-out" aria-label="Hologram"></canvas>
<div class="holo-ui">
  <header><h2>Hologram</h2><button class="pg-close" data-h="close" aria-label="Leave hologram mode">✕</button></header>
  <div class="holo-bar">
    <label>Show <select data-h="subject">${groups.map((g) => `<optgroup label="${g}">${o.subjects.filter((s) => s.group === g).map((s) => `<option value="${s.id}">${s.name}</option>`).join("")}</optgroup>`).join("")}</select></label>
    <div class="holo-seg" role="group" aria-label="Kind of display">${LAYOUTS.map((l) => `<button data-layout="${l.id}">${l.name}</button>`).join("")}</div>
    <p class="holo-hint" data-hint></p>
    <label class="holo-check" data-above><input type="checkbox" data-h="above"> The screen is on top, facing down</label>
    <label>Size <input type="range" data-h="scale" min="0.5" max="1" step="0.05"></label>
    <label>Turning speed <input type="range" data-h="spin" min="0" max="3" step="0.25"></label>
    <div class="holo-acts"><button data-h="start" class="primary">Start</button><button data-h="video">Save a video</button><button data-h="guide" aria-expanded="false">How to build it</button></div>
    <div class="holo-guide" data-guide hidden>
      <h3>What you need</h3>
      <ul><li>This phone or tablet, or any bright screen</li><li>A clear, stiff plastic sheet: acrylic, a CD case or overhead film</li><li>A ruler, a cutter and clear tape</li><li>A dark room. The darker it is, the better it floats</li></ul>
      <h3>Build it</h3>
      <label>Short side of the screen <span><input type="range" data-h="cm" min="5" max="40" step="0.5"> <output data-cm></output></span></label>
      <p data-size></p>
      <ol><li>Print the pattern, or draw it with a ruler, and cut four pieces.</li><li>Tape the slanted edges together into a pyramid with no point.</li><li>Turn the brightness right up and press Start.</li><li>Stand it with the small end down, in the middle of the screen, and look from the side.</li></ol>
      <button data-h="template">Save the pattern to print</button>
      <p class="holo-hint">Tap the screen at any time to bring this menu back.</p>
    </div>
  </div>
</div>`;
  const $ = <T extends HTMLElement>(s: string) => host.querySelector<T>(s)!;
  const out = $<HTMLCanvasElement>(".holo-out"), ctx = out.getContext("2d")!, ui = $(".holo-ui");
  const src = document.createElement("canvas");
  let viewer: ModelViewer | null = null, raf = 0, last = 0, yaw = 0.6, subject = o.first, closed = false, drawn = 0, ready = false, rec: MediaRecorder | null = null, lock: { release: () => Promise<void> } | null = null, turn = 0;
  const views: HTMLCanvasElement[] = [0, 1, 2, 3].map(() => document.createElement("canvas"));

  const sync = () => {
    $<HTMLSelectElement>('[data-h="subject"]').value = subject;
    host.querySelectorAll<HTMLElement>("[data-layout]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.layout === st.layout)));
    $("[data-hint]").textContent = LAYOUTS.find((l) => l.id === st.layout)!.hint;
    $("[data-above]").hidden = st.layout === "flat" || st.layout === "one";
    $<HTMLInputElement>('[data-h="above"]').checked = st.above;
    for (const k of ["scale", "spin", "cm"] as const) $<HTMLInputElement>(`[data-h="${k}"]`).value = String(st[k]);
    const p = pyramidPiece(st.cm), f = (n: number) => n.toFixed(1).replace(/\.0$/, "");
    $("[data-cm]").textContent = `${f(st.cm)} cm`;
    $("[data-size]").textContent = `Each piece: ${f(p.wide)} cm wide at the top, ${f(p.small)} cm at the bottom, ${f(p.height)} cm high.`;
  };
  const show = async (id: string) => {
    subject = id; ready = false; sync();
    const s = o.subjects.find((x) => x.id === id) ?? o.subjects[0];
    try {
      viewer ??= new ModelViewer(src, {});
      viewer.sized = 256; viewer.turns = false;
      const [scene] = await Promise.all([s.scene(), viewer.ready]);
      if (closed || subject !== id) return;
      viewer.setScene(scene); viewer.dist *= 1.18; viewer.pitch = Math.min(viewer.pitch, 0.3); ready = true; turn = 0;
      views.forEach((v) => { v.width = v.width; });
      scene.timeline?.seek(0);
      sim = scene.timeline ? { t: 0, line: scene.timeline } : null;
    } catch (e) { console.warn("hologram", e); o.toast("This object could not be drawn here."); }
  };
  let sim: { t: number; line: NonNullable<Scene["timeline"]> } | null = null;

  const draw = (now: number) => {
    raf = requestAnimationFrame(draw);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    const dpr = pixelRatio(), W = innerWidth, H = innerHeight;
    if (out.width !== Math.round(W * dpr) || out.height !== Math.round(H * dpr)) { out.width = Math.round(W * dpr); out.height = Math.round(H * dpr); turn = 0; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#000"; ctx.fillRect(0, 0, out.width, out.height);
    if (!ready || !viewer || viewer.lost) return;
    yaw += st.spin * 0.35 * dt;
    if (sim) { sim.t = (sim.t + dt / (sim.line.duration + 4)) % 1; sim.line.seek(Math.min(1, sim.t * ((sim.line.duration + 4) / sim.line.duration))); }
    const setup = !host.classList.contains("on") && !rec, wide = W > 720; // while the menu is open, preview in the space beside it
    const p = layoutPlan(st.layout, setup && wide ? W - 340 : W, setup && !wide ? H * 0.38 : H, st.scale, st.above), px = Math.round(Math.min(isUhd() ? 2160 : 900, p.size * dpr));
    viewer.sized = px;
    // several sides are several drawings: one a frame is enough on a slow phone, the rest keep their last picture
    const all = p.faces.length === 1 || viewer.speed < 22 || drawn < 8 || turn < 4;
    p.faces.forEach((f, k) => {
      if (!all && k !== turn % p.faces.length) return;
      viewer!.yaw = yaw + f.yaw; viewer!.draw(now);
      const v = views[k]; if (v.width !== src.width || v.height !== src.width) v.width = v.height = src.width;
      const c = v.getContext("2d")!; c.clearRect(0, 0, v.width, v.height); c.drawImage(src, 0, 0);
      // fade to nothing at the rim: a hard edge would give the sheet away
      const m = v.width / 2, g = c.createRadialGradient(m, m, m * 0.72, m, m, m); g.addColorStop(0, "#000"); g.addColorStop(1, "transparent"); c.globalCompositeOperation = "destination-in"; c.fillStyle = g; c.fillRect(0, 0, v.width, v.height); c.globalCompositeOperation = "source-over";
    });
    turn++;
    p.faces.forEach((f, k) => {
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, p.cx * dpr, p.cy * dpr); ctx.rotate(f.turn); ctx.translate(0, f.out); if (f.flip) ctx.scale(1, -1);
      // keep each picture inside its own wedge, so that neighbours don't run into each other
      if (p.faces.length > 1) { const a = p.size / 2, far = Math.abs(f.out) + a, y0 = f.flip ? -1 : 1, s = Math.sign(f.out) * y0; ctx.beginPath(); ctx.moveTo(-far, s * a); ctx.lineTo(far, s * a); ctx.lineTo(p.hole, -s * a); ctx.lineTo(-p.hole, -s * a); ctx.closePath(); ctx.clip(); }
      ctx.drawImage(views[k], -p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    });
    if (setup && p.hole) { // while setting up: where the small end stands
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.strokeStyle = "rgba(63,208,224,.7)"; ctx.setLineDash([4, 4]); ctx.strokeRect(p.cx - p.hole, p.cy - p.hole, p.hole * 2, p.hole * 2); ctx.setLineDash([]);
    }
    drawn++;
  };

  const start = async () => {
    host.classList.add("on"); ui.setAttribute("inert", ""); o.started();
    void document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
    lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").catch(() => null) ?? null;
  };
  const stop = () => {
    host.classList.remove("on"); ui.removeAttribute("inert");
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    void lock?.release().catch(() => {}); lock = null;
  };
  const save_ = (blob: Blob, name: string) => { const a = document.createElement("a"), u = URL.createObjectURL(blob); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const video = () => {
    const b = $<HTMLButtonElement>('[data-h="video"]');
    if (rec) return;
    const type = ["video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"].find((t) => globalThis.MediaRecorder?.isTypeSupported(t));
    if (!type || !out.captureStream) { o.toast("This browser can't save videos. Try Chrome on a computer."); return; }
    const parts: Blob[] = [], was = st.spin; let left = 12;
    st.spin = (2 * Math.PI) / 12 / 0.35; // one full turn, so the clip loops
    rec = new MediaRecorder(out.captureStream(30), { mimeType: type, videoBitsPerSecond: isUhd() ? 40e6 : 12e6 });
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => { rec = null; st.spin = was; if (closed) return; b.textContent = "Save a video"; save_(new Blob(parts, { type }), `starloom-${subject}.${type.includes("mp4") ? "mp4" : "webm"}`); o.toast("Video saved. It loops: play it on repeat."); };
    rec.start();
    const tick = () => { if (!rec) return; if (left <= 0) { rec.stop(); return; } b.textContent = `Recording… ${left}`; left--; setTimeout(tick, 1000); };
    tick();
  };
  const gone = new AbortController();
  const close = () => {
    if (closed) return;
    closed = true; cancelAnimationFrame(raf); if (rec) rec.stop(); stop(); viewer?.dispose(); gone.abort(); host.innerHTML = ""; host.className = ""; host.hidden = true; o.closed();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); if (host.classList.contains("on")) stop(); else close(); }
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && host.classList.contains("on")) { const i = o.subjects.findIndex((s) => s.id === subject), n = o.subjects.length; void show(o.subjects[(i + (e.key === "ArrowRight" ? 1 : n - 1)) % n].id); }
  };
  // the host stays on the page between visits: listeners must go with the visit, or the next click would be answered twice
  const on = { signal: gone.signal };
  addEventListener("keydown", key, on);
  out.addEventListener("click", () => { if (host.classList.contains("on")) stop(); });
  host.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement, k = t.dataset.h;
    if (k === "scale" || k === "spin" || k === "cm") { st[k] = Number(t.value); save(); sync(); }
    else if (k === "above") { st.above = t.checked; save(); }
    else if (k === "subject") void show(t.value);
  }, on);
  host.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("[data-h], [data-layout]");
    if (!t) return;
    if (t.dataset.layout) { st.layout = t.dataset.layout as Layout; save(); sync(); return; }
    switch (t.dataset.h) {
      case "close": close(); break;
      case "start": void start(); break;
      case "video": video(); break;
      case "guide": { const g = $("[data-guide]"); g.hidden = !g.hidden; t.setAttribute("aria-expanded", String(!g.hidden)); if (!g.hidden) g.scrollIntoView({ block: "nearest" }); break; }
      case "template": save_(new Blob([template(st.cm)], { type: "image/svg+xml" }), "starloom-pyramid.svg"); o.toast("Pattern saved. Print it at 100% size."); break;
    }
  }, on);
  host.hidden = false; host.className = "holo";
  void show(subject);
  raf = requestAnimationFrame(draw);
  return { close, state: () => ({ subject, layout: st.layout, above: st.above, ready, drawn, sim: sim ? sim.t : null, on: host.classList.contains("on"), recording: !!rec }) };
}
