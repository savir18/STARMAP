// The "Objects" tab: a gallery of famous objects, each opening in a full 3D viewer.
import { FAMOUS, type ClusterData, type Famous, type ObjectKind } from "../data/objects";
import { ModelViewer, webgl2Available } from "../render/model3d";
import { teffToRgb, type Scene } from "../render/scene";
import { fetchWiki, wikiImage } from "../data/wiki";
import { objectMedia } from "../data/uhd-files";
import { openArticle, openMedia } from "./inside";
import { foldable, type Fold } from "./phone";
import { isUhd, photoWidth } from "../render/quality";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const KINDS: [ObjectKind | "all", string][] = [["all", "All"], ["star", "Stars"], ["system", "Star systems"], ["blackhole", "Black holes"], ["cluster", "Clusters"], ["nebula", "Nebulae"], ["galaxy", "Galaxies"], ["simulation", "Simulations"]];
const KIND_WORD: Record<ObjectKind, string> = { star: "Star", system: "Star system", blackhole: "Black hole", cluster: "Star cluster", nebula: "Nebula", galaxy: "Galaxy", simulation: "Simulation" };

const CLUSTER_DATA: Record<string, string> = { pleiades: "pleiades.json", hyades: "hyades.json" };
const clusterCache = new Map<string, Promise<ClusterData | undefined>>();
/** The scene for an object, fetching real Gaia cluster members where there are some. */
const sceneCache = new Map<string, Promise<Scene>>();

/** The 4K downloads of an object, and a picture of the view on screen. The ready-made ones have far more detail than a browser can draw. */
const UHD_HTML = `<div class="ov-uhd"><button data-act="picture">4K picture</button><button data-act="video">4K video</button><button data-act="shot">Save this view in 4K</button><button data-act="film">Film this view in 4K</button><p role="status"></p></div>`;

/** A copy of the model that nothing else uses, for pictures and videos. */
export async function freshScene(f: Famous): Promise<Scene> {
  await sceneFor(f); // fetches the star list, if it has one
  const file = CLUSTER_DATA[f.id];
  return file ? f.scene(await clusterCache.get(file)!) : f.scene();
}

/** The 3D model for an object, built once and kept (building the bigger ones takes a moment). */
export function sceneFor(f: Famous, base = "./models"): Promise<Scene> {
  const hit = sceneCache.get(f.id);
  if (hit) return hit;
  const file = CLUSTER_DATA[f.id];
  let p: Promise<Scene>;
  if (!file) p = Promise.resolve().then(() => f.scene());
  else {
    if (!clusterCache.has(file)) clusterCache.set(file, fetch(`${base}/${file}`).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined));
    p = clusterCache.get(file)!.then((d) => f.scene(d));
  }
  sceneCache.set(f.id, p);
  p.catch(() => sceneCache.delete(f.id));
  return p;
}

function swatch(f: Famous): string {
  const s = f.kind === "star" || f.kind === "system" || f.kind === "blackhole" ? f.scene() : null;
  if (s?.spheres.some((x) => x.blackHole)) return "radial-gradient(circle at 50% 50%, #000 0 11%, #ffcf8a 13%, rgba(255,160,80,.35) 19%, transparent 40%), radial-gradient(circle at 70% 40%, #ffe7b0 0 3%, transparent 6%)";
  if (s?.spheres.some((x) => x.planet)) return "radial-gradient(circle at 42% 50%, #fff 0 2%, #ff8a50 8%, rgba(255,120,60,.3) 18%, transparent 30%), radial-gradient(circle at 66% 46%, #8fb0e0 0 2.5%, transparent 4%), radial-gradient(circle at 75% 56%, #9fc0a0 0 2%, transparent 3.5%)";
  if (s && s.spheres.length) {
    const [a, b] = s.spheres.map((x) => teffToRgb(x.teff).map((v) => Math.round(v * 255)).join(","));
    return b && f.kind === "system"
      ? `radial-gradient(circle at 38% 50%, rgb(${a}) 0 13%, transparent 30%), radial-gradient(circle at 66% 52%, rgb(${b}) 0 9%, transparent 24%), radial-gradient(circle at 50% 50%, rgba(${a},.25), transparent 70%)`
      : `radial-gradient(circle at 50% 50%, #fff 0 4%, rgb(${a}) 14%, rgba(${a},.35) 32%, transparent 60%)`;
  }
  if (f.id === "sim-collision") return "radial-gradient(ellipse 30% 12% at 34% 46%, #ffe9c4 0 6%, rgba(160,180,255,.55) 30%, transparent 70%), radial-gradient(ellipse 26% 14% at 68% 56%, #ffd9b0 0 6%, rgba(255,190,150,.45) 32%, transparent 70%)";
  if (f.id === "sim-supernova") return "radial-gradient(circle at 50% 50%, #fff 0 5%, rgba(255,240,220,.9) 9%, rgba(255,120,90,.5) 24%, rgba(80,220,210,.35) 38%, transparent 56%)";
  if (f.kind === "galaxy") return "radial-gradient(ellipse 50% 18% at 50% 50%, #ffe9c4 0 8%, rgba(160,180,255,.55) 35%, transparent 70%)";
  if (f.kind === "nebula") return f.id === "m57"
    ? "radial-gradient(circle at 50% 50%, transparent 0 12%, rgba(90,230,210,.7) 20%, rgba(255,100,90,.6) 34%, transparent 46%)"
    : "radial-gradient(circle at 45% 50%, rgba(120,240,220,.7) 0 10%, rgba(255,90,140,.55) 30%, transparent 62%)";
  return "radial-gradient(circle at 40% 45%, #cfe0ff 0 3%, transparent 6%), radial-gradient(circle at 58% 56%, #cfe0ff 0 2.5%, transparent 5%), radial-gradient(circle at 52% 38%, #fff 0 2%, transparent 4%), radial-gradient(circle at 50% 50%, rgba(120,150,255,.35), transparent 65%)";
}

const HINT = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? "Drag to turn · pinch to zoom" : "Drag to turn · scroll to zoom · double-click to reset";

export class Gallery {
  readonly el: HTMLElement;
  private grid: HTMLElement;
  private viewerBox: HTMLElement;
  private viewer: ModelViewer | null = null;
  private fold: Fold | null = null;
  private filter: ObjectKind | "all" = "all";
  current: Famous | null = null;

  constructor(private onSky: (f: Famous) => void, private isRed: () => boolean) {
    this.el = document.createElement("section");
    this.el.id = "objects-view";
    this.el.hidden = true;
    this.el.innerHTML = `
<div class="ov-list">
  <div class="ov-head"><h2>Objects in 3D</h2><p>Famous stars, star systems, clusters, nebulae and galaxies. Pick one to explore it.</p>
  <div class="ov-chips" role="tablist">${KINDS.map(([k, t]) => `<button role="tab" data-kind="${k}" aria-selected="${k === "all"}">${t}</button>`).join("")}</div></div>
  <div class="ov-grid"></div>
</div>
<div class="ov-viewer" hidden>
  <div class="ov-stage"><canvas class="ov-gl" aria-label="3D model"></canvas><canvas class="ov-labels" aria-hidden="true"></canvas>
    <div class="ov-mode" role="tablist" hidden><button role="tab" data-mode="model" aria-selected="true">Model</button><button role="tab" data-mode="photo" aria-selected="false">Real photo in 3D</button></div>
    <div class="ov-sim" hidden>
      <p class="ov-sim-cap" aria-live="polite"></p>
      <div class="ov-sim-bar">
        <button class="ov-play" data-act="play" aria-label="Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button>
        <input class="ov-scrub" type="range" min="0" max="1000" value="0" step="1" aria-label="Time through the simulation" />
        <output class="ov-time">Today</output>
        <button class="ov-speed" data-act="speed" aria-label="Playback speed">1×</button>
      </div>
    </div>
    <div class="ov-hint">${HINT}</div></div>
  <aside class="ov-info"></aside>
</div>`;
    this.grid = this.el.querySelector(".ov-grid")!;
    this.grid.addEventListener("error", (e) => (e.target as HTMLElement).remove(), true); // a card whose picture is missing shows its colours
    this.viewerBox = this.el.querySelector(".ov-viewer")!;
    this.renderGrid();
    this.el.querySelector(".ov-chips")!.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-kind]");
      if (!b) return;
      this.filter = b.dataset.kind as ObjectKind | "all";
      this.el.querySelectorAll(".ov-chips button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
      this.renderGrid();
    });
    // start building a model as soon as the pointer or focus lands on its card
    const prefetch = (e: Event) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>(".ov-card")?.dataset.id;
      const f = id ? FAMOUS.find((x) => x.id === id) : undefined;
      if (f) void sceneFor(f);
    };
    this.grid.addEventListener("pointerover", prefetch, { passive: true });
    this.grid.addEventListener("focusin", prefetch);
    this.grid.addEventListener("click", (e) => {
      const c = (e.target as HTMLElement).closest<HTMLElement>("[data-id]");
      if (c) this.open(c.dataset.id!);
    });
    this.viewerBox.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t.closest("[data-act=back]")) this.close();
      if (t.closest("[data-act=sky]") && this.current) this.onSky(this.current);
      if (t.closest("[data-act=share]") && this.current) this.onShare?.(this.current);
      if (t.closest("[data-act=holo]") && this.current) { this.viewer?.stop(); this.onHolo?.(this.current.id); }
      const see = t.closest<HTMLElement>("[data-act=picture], [data-act=video]"), v = this.viewer;
      if (see && this.current && !this.saving) { v?.stop(); openMedia(objectMedia(this.current), see.dataset.act as "picture" | "video", () => { if (this.current && !this.el.hidden) this.viewer?.start(); }); } // leave the graphics card to the video
      if (t.closest("[data-act=photo]") && this.photoTitle) openArticle(this.current!.name, this.photoTitle);
      if (t.closest("[data-act=shot]")) void this.saveUhd(false);
      if (t.closest("[data-act=film]")) { if (this.saving) this.saving = false; else void this.saveUhd(true); }
      if (t.closest("[data-act=play]")) this.setPlaying(!this.playing);
      if (t.closest("[data-act=speed]")) {
        this.speed = this.speed >= 4 ? 1 : this.speed * 2;
        this.viewerBox.querySelector(".ov-speed")!.textContent = `${this.speed}×`;
      }
      const m = t.closest<HTMLElement>("[data-mode]");
      if (m) this.setMode(m.dataset.mode === "photo");
    });
  }

  private renderGrid(): void {
    this.grid.innerHTML = FAMOUS.filter((f) => this.filter === "all" || f.kind === this.filter).map((f) => `
<button class="ov-card" data-id="${f.id}">
  <span class="orb" style="background:${swatch(f)}"><img src="./thumbs/${f.id}.webp" alt="" width="320" height="200" loading="lazy"></span>
  <span class="kind">${KIND_WORD[f.kind]}</span>
  <b>${esc(f.name)}</b>
  <span class="tag">${esc(f.tagline)}</span>
</button>`).join("");
  }

  show(): void { this.el.hidden = false; if (this.current && !this.viewerBox.hidden) this.viewer?.start(); }
  hide(): void { this.el.hidden = true; this.viewer?.stop(); }
  /** A tab has opened over the view (or closed again): what nobody sees is not drawn. */
  rest(covered: boolean): void {
    if (this.el.hidden || !this.current || this.viewerBox.hidden) return;
    if (covered) { if (this.playing) this.setPlaying(false); this.viewer?.stop(); } else this.viewer?.start();
  }

  /** Told about each object opened and each simulation watched to the end (for the logbook). */
  onOpen: ((id: string) => void) | null = null;
  onSimEnd: ((id: string) => void) | null = null;
  onHolo: ((id: string) => void) | null = null;
  onShare: ((f: Famous) => void) | null = null;

  // ---------------------------------------------------------------- simulation playback
  private sim: Scene["timeline"] | null = null;
  private simT = 0;
  private playing = false;
  private speed = 1;
  private simRaf = 0;
  private simLast = 0;

  private initSim(scene: Scene): void {
    this.setPlaying(false);
    this.sim = scene.timeline ?? null;
    const box = this.viewerBox.querySelector<HTMLElement>(".ov-sim")!;
    box.hidden = !this.sim;
    if (!this.sim) return;
    const scrub = box.querySelector<HTMLInputElement>(".ov-scrub")!;
    scrub.oninput = () => { this.seek(Number(scrub.value) / 1000); };
    this.seek(0);
    // play on its own unless the visitor prefers less motion
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setTimeout(() => { if (this.sim === scene.timeline && !this.el.hidden) this.setPlaying(true); }, 900);
  }

  private seek(t: number): void {
    if (!this.sim) return;
    this.simT = Math.max(0, Math.min(1, t));
    const { time, caption } = this.sim.seek(this.simT);
    const box = this.viewerBox.querySelector<HTMLElement>(".ov-sim")!;
    box.querySelector<HTMLInputElement>(".ov-scrub")!.value = String(Math.round(this.simT * 1000));
    const out = box.querySelector("output")!;
    if (out.textContent !== time) out.textContent = time;
    const cap = box.querySelector(".ov-sim-cap")!;
    if (cap.textContent !== caption) { cap.textContent = caption; cap.classList.remove("in"); void (cap as HTMLElement).offsetWidth; cap.classList.add("in"); }
  }

  private setPlaying(on: boolean): void {
    this.playing = on && !!this.sim;
    const btn = this.viewerBox.querySelector<HTMLElement>(".ov-play");
    if (btn) { btn.classList.toggle("on", this.playing); btn.setAttribute("aria-label", this.playing ? "Pause" : "Play"); }
    cancelAnimationFrame(this.simRaf);
    if (!this.playing) return;
    if (this.simT >= 1) this.seek(0); // play again from the start
    this.simLast = performance.now();
    const tick = (now: number) => {
      if (!this.playing || !this.sim) return;
      if (this.el.hidden) { this.setPlaying(false); return; } // left the Objects tab
      const dt = Math.min(100, now - this.simLast);
      this.simLast = now;
      this.seek(this.simT + (dt / 1000) * this.speed / this.sim.duration);
      if (this.simT >= 1) { this.setPlaying(false); if (this.current) this.onSimEnd?.(this.current.id); return; }
      this.simRaf = requestAnimationFrame(tick);
    };
    this.simRaf = requestAnimationFrame(tick);
  }

  /** Set up the 3D viewer ahead of time (shader compiling is the slow part), so the first object opens quickly. */
  prewarm(): void {
    if (this.viewer || !webgl2Available()) return;
    try {
      this.viewer = new ModelViewer(this.el.querySelector(".ov-gl")!, { interactive: true, labels: this.el.querySelector<HTMLCanvasElement>(".ov-labels"), red: this.isRed(), detail: isUhd() ? 1 : 0 });
    } catch { /* tried again, with a message, when an object is opened */ }
  }

  async open(id: string): Promise<void> {
    const f = FAMOUS.find((x) => x.id === id);
    if (!f) return;
    this.current = f;
    this.onOpen?.(f.id);
    this.viewerBox.hidden = false;
    this.el.classList.add("viewing");
    this.viewerBox.querySelector(".ov-info")!.innerHTML = `
<div class="ov-top"><button class="ov-back" data-act="back">← All objects</button><button class="ov-back ov-share" data-act="share">Share</button></div>
<div class="kind">${KIND_WORD[f.kind]}</div>
<h2>${esc(f.name)}</h2>
<p class="tag">${esc(f.tagline)}</p>
<p>${esc(f.text)}</p>
<dl>${f.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
<p class="note"></p>
<figure class="ov-photo" hidden><img alt="" /><figcaption>The real thing. <button data-act="photo">Its story and credit</button></figcaption></figure>
${f.sky ? `<button class="ov-sky" data-act="sky">Show it in the sky</button>` : ""}<button class="ov-sky ov-holo" data-act="holo">See it as a hologram</button>
${UHD_HTML}`;
    (this.fold ??= foldable(this.viewerBox.querySelector<HTMLElement>(".ov-info")!)).mount();
    if (f.kind !== "simulation") void this.showPhoto(f);
    if (!webgl2Available()) { this.viewerBox.querySelector(".ov-hint")!.textContent = "3D needs WebGL 2, which this browser lacks."; return; }
    if (this.viewer?.lost) { // the browser took its context away: start again on fresh canvases
      this.viewer.dispose(); this.viewer = null;
      for (const c of this.el.querySelectorAll(".ov-gl, .ov-labels")) c.replaceWith(c.cloneNode());
    }
    if (!this.viewer) {
      try {
        this.viewer = new ModelViewer(this.el.querySelector(".ov-gl")!, { interactive: true, labels: this.el.querySelector<HTMLCanvasElement>(".ov-labels"), red: this.isRed(), detail: isUhd() ? 1 : 0 });
      } catch { this.viewerBox.querySelector(".ov-hint")!.textContent = "Couldn't start 3D on this device."; return; }
    }
    this.viewer.red = this.isRed();
    const gl = this.el.querySelector<HTMLElement>(".ov-gl")!;
    gl.classList.add("loading");
    const [scene] = await Promise.all([sceneFor(f), this.viewer.ready]);
    if (this.current !== f) return;
    this.viewer.clearPhoto();
    this.viewer.photoMode = false;
    (this.viewerBox.querySelector(".ov-mode") as HTMLElement).hidden = true;
    this.viewerBox.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-selected", String((b as HTMLElement).dataset.mode === "model")));
    this.initSim(scene);
    this.viewer.setScene(scene);
    this.viewerBox.querySelector(".note")!.textContent = scene.note ?? "";
    if (!this.el.hidden) this.viewer.start();
    requestAnimationFrame(() => requestAnimationFrame(() => gl.classList.remove("loading"))); // fade in once drawn
  }

  /** The real photograph from the object's Wikipedia article (live; needs a connection). */
  private photoTitle = "";
  private async showPhoto(f: Famous): Promise<void> {
    const kind = f.kind === "star" || f.kind === "system" || f.kind === "blackhole" ? "star" : "dso";
    const w = await fetchWiki([f.wiki ?? f.name, f.name], f.id === "sun" ? "planet" : kind).catch(() => null);
    if (!w?.image || this.current !== f) return;
    // a bigger copy made by Wikipedia's API; the summary's own small thumbnail is the fallback
    const big = (await wikiImage(w.title, photoWidth())) ?? w.image;
    if (this.current !== f) return;
    const fig = this.viewerBox.querySelector<HTMLElement>(".ov-photo");
    if (!fig) return;
    const img = fig.querySelector("img")!;
    img.onload = () => { fig.hidden = false; };
    img.onerror = () => { if (img.src !== w.image && w.image) img.src = w.image; };
    img.src = big;
    img.alt = `Photo of ${f.name}`;
    this.photoTitle = w.title;
    // nebulae, galaxies and clusters: also offer the photograph itself as a 3D relief
    if (f.kind !== "star" && f.kind !== "system" && this.viewer) {
      const ok = (await this.viewer.setPhoto(big)) || (big !== w.image && await this.viewer.setPhoto(w.image));
      if (ok && this.current === f) (this.viewerBox.querySelector(".ov-mode") as HTMLElement).hidden = false;
    }
  }

  private setMode(photo: boolean): void {
    if (!this.viewer) return;
    this.viewer.photoMode = photo;
    this.viewer.resetView();
    this.viewerBox.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-selected", String((b as HTMLElement).dataset.mode === (photo ? "photo" : "model"))));
    this.viewerBox.querySelector(".ov-hint")!.textContent = photo
      ? "The real photograph, with its bright parts lifted towards you. Drag to tilt it."
      : HINT;
  }

  /** Truthy while a 4K picture or video is being made; set to false to stop it. */
  private saving = false;

  /** Makes a 4K picture of what is on screen, or a 4K video, on this device and saves it. */
  private async saveUhd(video: boolean): Promise<void> {
    const f = this.current, box = this.viewerBox.querySelector<HTMLElement>(".ov-uhd"), v = this.viewer;
    if (!f || !box || !v || this.saving) return;
    const shot = box.querySelector<HTMLButtonElement>("[data-act=shot]")!, film = box.querySelector<HTMLButtonElement>("[data-act=film]"), say = box.querySelector("p")!, playing = this.playing;
    const angle = { yaw: v.yaw, pitch: v.pitch, dist: v.dist, at: this.sim ? this.simT : v.age };
    this.saving = true; shot.disabled = true; if (film) { if (video) film.textContent = "Cancel"; else film.disabled = true; }
    this.setPlaying(false); v.stop(); // leave the graphics card to the one job
    say.textContent = video ? "Making the video: 0%" : "Making the picture…";
    try {
      const m = await import("./uhd");
      // a scene of its own: a simulation's moments are kept in it, and this page's copy must not jump about
      const scene = await freshScene(f), s = { id: f.id, name: f.name, kind: KIND_WORD[f.kind] };
      if (!video) { m.save(await m.modelPicture(s, scene, angle), m.fileName(f.id, "png")); say.textContent = "Saved to your downloads."; }
      else {
        const r = await m.modelVideo(s, scene, angle, (d) => { say.textContent = `Making the video: ${Math.floor(d * 100)}%`; return this.saving && this.current === f; });
        if (r) m.save(r.blob, m.fileName(f.id, "mp4").replace("-4k", r.height === 2160 ? "-4k" : `-${r.height}p`));
        say.textContent = !r ? "" : r.height === 2160 ? "Saved to your downloads." : "Saved, but this device can't make 4K video, so it is smaller.";
      }
    } catch (e) { console.warn("4K", e); say.textContent = video ? "This browser can't make videos. Try Chrome or Edge on a computer." : "Couldn't make the picture on this device."; }
    this.saving = false; shot.disabled = false; if (film) { film.disabled = false; film.textContent = "Film this view in 4K"; }
    if (this.current && !this.el.hidden) { this.viewer?.start(); if (playing && this.current === f) this.setPlaying(true); }
  }

  /** The object whose page is open. */
  get shown(): string | null { return this.current?.id ?? null; }

  close(): void {
    this.saving = false;
    this.setPlaying(false);
    this.current = null;
    this.viewer?.stop();
    this.viewerBox.hidden = true;
    this.el.classList.remove("viewing");
  }
}
