// The big picture of a tour: once the camera has found a stop, its 3D model comes up out of the sky and fills the
// screen, turning slowly. Drag to turn it yourself.
import { FAMOUS, type Famous } from "../data/objects";
import { ModelViewer, webgl2Available } from "../render/model3d";
import type { Scene } from "../render/scene";
import { sceneFor } from "./gallery";
import { videoHd } from "../data/uhd-files";

/** Gas and galaxies come as ready-made films of the model turning: far finer than a phone could draw them. The number sizes them on screen. */
const FILMED: Record<string, number> = { m31: 1.3, m104: 1.2, m51: 1.02, m13: 1.45, m42: 1, m1: 1, m16: 1, etacar: 1 };
/** Best seen from one side only: a still that drifts slowly closer. */
const STILL: Record<string, string> = { m57: "./sky/m57-big.webp" };
/** Models that start further off than they need to here. */
const CLOSER: Record<string, number> = { sirius: 0.62, alphacen: 0.6, sgra: 0.5, m87star: 0.62, rigel: 0.75, vega: 0.8, pleiades: 0.8 };

/** Stars that have a stop on a tour but no page of their own in Objects. */
const EXTRA: Record<string, { name: string; facts: [string, string][]; scene: () => Scene }> = {
  barnard: { name: "Barnard's Star", facts: [["Distance", "6 light-years"], ["Radius", "0.19 Suns"], ["Temperature", "about 3,200 K"]], scene: () => ({ spheres: [{ pos: [0, 0, 0], r: 0.19, teff: 3200, spin: 0.02, spots: 0.5, flare: 0.25 }], clouds: [], rings: [], dist: 0.95, pitch: 8 }) },
  capella: { name: "Capella", facts: [["Distance", "43 light-years"], ["Radius", "12 and 9 Suns"], ["Together", "a pair, 104 days round"]],
    scene: () => ({ spheres: [{ pos: [0, 0, 0], r: 12, teff: 4970, spin: 0.01, spots: 0.1, orbit: { a: 21, period: 60, phase: 0 }, label: "Capella Aa" }, { pos: [0, 0, 0], r: 8.8, teff: 5730, spin: 0.02, spots: 0.05, orbit: { a: 22, period: 60, phase: 0.5 }, label: "Capella Ab" }], clouds: [], rings: [], dist: 118, pitch: 16, note: "Star sizes to scale; the gap between them is much wider." }) },
};
export interface StageModel { id: string; name: string; facts: [string, string][]; scene: () => Promise<Scene> }
export function stageModel(id: string): StageModel | null {
  const x = EXTRA[id];
  if (x) return { id, name: x.name, facts: x.facts, scene: () => Promise.resolve(x.scene()) };
  const f: Famous | undefined = FAMOUS.find((o) => o.id === id);
  return f ? { id, name: f.name, facts: f.facts.slice(0, 3), scene: () => sceneFor(f) } : null;
}

export class TourStage {
  private canvas: HTMLCanvasElement;
  private labels: HTMLCanvasElement;
  private viewer: ModelViewer | null = null;
  private stopping: ReturnType<typeof setTimeout> | null = null;
  private turn = 0;
  private film: HTMLVideoElement | null = null;
  private next: HTMLVideoElement | null = null; // fetched ahead, so it is there when the tour gets to it
  shown: string | null = null;

  constructor(private el: HTMLElement, private isRed: () => boolean) {
    this.canvas = el.querySelector<HTMLCanvasElement>(".ts-model")!;
    this.labels = el.querySelector<HTMLCanvasElement>(".ts-labels")!;
  }

  /** Whether films can be used: not with data saving on, and not again once one has failed (the offline copy has none). */
  private films = !(navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
  private makeFilm(id: string): HTMLVideoElement {
    const v = document.createElement("video");
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto", disablePictureInPicture: true, src: videoHd(id) });
    v.setAttribute("playsinline", ""); v.className = "ts-film"; v.dataset.id = id; v.style.setProperty("--grow", String(FILMED[id]));
    return v;
  }
  /** Fetch what a coming stop needs. */
  prepare(id: string | undefined): void {
    if (!id) return;
    if (STILL[id]) new Image().src = STILL[id];
    else if (FILMED[id] && this.films) { if (this.next?.dataset.id !== id && this.film?.dataset.id !== id) this.next = this.makeFilm(id); } else this.warm();
  }
  private picture: HTMLImageElement | null = null;
  private dropFilm(): void { this.picture?.remove(); this.picture = null; const v = this.film; this.film = null; if (v) { v.pause(); v.remove(); v.removeAttribute("src"); v.load(); } }
  /** Plays a film on the stage; false when it can't, after at most a few seconds. */
  private async roll(id: string, still: boolean, mine: number): Promise<boolean> {
    const v = this.next?.dataset.id === id ? this.next : this.makeFilm(id);
    this.next = null;
    const ok = await new Promise<boolean>((done) => {
      if (v.readyState >= 3) { done(true); return; }
      const t = setTimeout(() => done(false), 7000), end = (x: boolean) => () => { clearTimeout(t); done(x); };
      v.addEventListener("canplay", end(true), { once: true }); v.addEventListener("error", end(false), { once: true });
      v.load();
    });
    if (!ok) this.films = false;
    if (!ok || mine !== this.turn) return false;
    this.dropFilm();
    this.film = v; this.el.append(v); v.playbackRate = 0.6;
    if (!still) await v.play().catch(() => { /* it stays a picture */ });
    // drag to turn it: the film is one full turn
    let grab: { x: number; t: number } | null = null;
    v.addEventListener("pointerdown", (e) => { grab = { x: e.clientX, t: v.currentTime }; v.setPointerCapture(e.pointerId); v.pause(); });
    v.addEventListener("pointermove", (e) => { if (grab && !v.seeking && v.duration) v.currentTime = (((grab.t - ((e.clientX - grab.x) / innerWidth) * v.duration) % v.duration) + v.duration) % v.duration; });
    const drop = () => { if (grab) { grab = null; if (!still) void v.play().catch(() => {}); } };
    v.addEventListener("pointerup", drop); v.addEventListener("pointercancel", drop);
    return true;
  }

  /** Get the viewer ready before it is needed: its shaders take a moment to build. */
  warm(): void {
    if (!webgl2Available()) return;
    if (this.viewer?.lost) { this.viewer.stop(); this.viewer = null; const c = this.canvas.cloneNode() as HTMLCanvasElement; this.canvas.replaceWith(c); this.canvas = c; }
    try { this.viewer ??= new ModelViewer(this.canvas, { interactive: true, labels: this.labels, red: this.isRed() }); } catch { this.viewer = null; }
  }

  /** Bring a model up from a point on the screen. Resolves false when it can't be shown, and the tour stays on the sky. */
  async show(id: string, from: { x: number; y: number }, still: boolean): Promise<boolean> {
    const mine = ++this.turn, m = stageModel(id);
    if (!m) return false;
    let filmed = !!FILMED[id] && this.films && !this.isRed() && (await this.roll(id, still, mine));
    if (mine !== this.turn) return false;
    if (STILL[id] && !this.isRed()) {
      const img = new Image(); img.src = STILL[id]; img.alt = ""; img.className = "ts-still";
      filmed = await img.decode().then(() => true, () => false);
      if (mine !== this.turn) return false;
      if (filmed) { this.dropFilm(); this.el.append(img); this.picture = img; }
    }
    if (!filmed) {
      this.warm();
      const v = this.viewer;
      if (!v) return false;
      let scene: Scene;
      try { [scene] = await Promise.all([m.scene(), v.ready]); } catch { return false; }
      if (mine !== this.turn) return false;
      this.dropFilm();
      this.el.hidden = false; // it has to be on the page to be measured
      const wide = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
      v.red = this.isRed();
      v.fit = (wide < 1.35 ? Math.min(2.1, 1.35 / wide) : 1) * (CLOSER[id] ?? 1);
      v.setScene(scene);
      v.approach(still ? 1 : 2.6, 3200);
      v.start();
    }
    if (this.stopping) { clearTimeout(this.stopping); this.stopping = null; }
    this.el.hidden = false;
    this.el.classList.toggle("filmed", filmed);
    this.el.style.transformOrigin = `${from.x}px ${from.y}px`;
    this.el.classList.remove("up");
    void this.el.offsetWidth;
    this.el.classList.add("up");
    this.shown = id;
    return true;
  }

  hide(): void {
    this.turn++;
    if (!this.shown) return;
    this.shown = null;
    this.el.classList.remove("up");
    this.stopping = setTimeout(() => { this.stopping = null; this.viewer?.stop(); this.dropFilm(); this.el.hidden = true; }, 650);
  }

  /** Over: give the graphics memory back. */
  close(): void {
    this.hide();
    this.next = null;
    const v = this.viewer; this.viewer = null;
    if (!v) return;
    if (this.stopping) clearTimeout(this.stopping);
    this.stopping = setTimeout(() => {
      this.stopping = null; v.stop(); v.dispose(); this.dropFilm(); this.el.hidden = true;
      const c = this.canvas.cloneNode() as HTMLCanvasElement; this.canvas.replaceWith(c); this.canvas = c; // a canvas whose context was given back can't get another
    }, 700);
  }
}
