// 4K pictures and videos of the 3D models, made on this device. Every frame is drawn at 3840 × 2160 and handed to the
// encoder one by one, so the result is smooth however slow the device is. Loaded only when someone asks for one.
import { type Detail, ModelViewer } from "../render/model3d";
import type { Scene } from "../render/scene";

export const W = 3840, H = 2160, FPS = 30, TURN = 12;
export interface Subject { id: string; name: string; kind: string }

/** How long the video of a model is: one full turn, or the whole of a simulation. */
export const videoSeconds = (s: Pick<Scene, "timeline">): number => (s.timeline ? Math.min(40, Math.max(12, s.timeline.duration)) : TURN);
export const fileName = (id: string, ext: string): string => `starloom-${id.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-4k.${ext}`;

export function save(blob: Blob, name: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export const toBlob = (c: HTMLCanvasElement, type = "image/png"): Promise<Blob> => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), type, 0.95));

/** Galaxies close up are made of stars: adds the brightest ones, thickest along the arms, where the model has its light. */
export function resolved(scene: Scene, n = 46000): Scene {
  const v = scene.volume;
  if (v?.kind !== "galaxy" || v.spin) return scene;
  const [arms, wind, , lane] = v.p ?? [2, 1.6, 0.12, 1], [barR, , , hue] = v.q ?? [0, 0, 0, 0.5];
  const tx = ((v.tilt ?? 0) * Math.PI) / 180, ty = ((v.turn ?? 0) * Math.PI) / 180, [cx, sx, cy, sy] = [Math.cos(tx), Math.sin(tx), Math.cos(ty), Math.sin(ty)];
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const pos = new Float32Array(3 * n), col = new Float32Array(3 * n), size = new Float32Array(n);
  for (let i = 0; i < n; ) {
    const R = -0.36 * Math.log(1 - rnd() * 0.95), th = rnd() * 2 * Math.PI;
    if (R > 1.1 || R < 0.05) continue;
    const ph = arms * (th - wind * Math.log(Math.max(R, barR * 0.8 + 0.04) / 0.1)), arm = Math.pow(0.5 + 0.5 * Math.cos(ph), 4);
    if (rnd() > 0.1 + 0.9 * arm) continue;
    const y = (rnd() + rnd() - 1) * 0.03, x = R * Math.cos(th), z = R * Math.sin(th);
    // object -> world: tilt about x, then turn about y
    const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    pos.set([(x * cy + z1 * sy) * v.radius, y1 * v.radius, (-x * sy + z1 * cy) * v.radius], 3 * i);
    const bright = Math.pow(rnd(), 7), nursery = arm > 0.5 && rnd() < 0.05, k = 0.16 + 0.84 * bright, blue = 0.35 + 0.5 * hue;
    col.set(nursery ? [k, k * 0.38, k * 0.55] : arm > 0.3 ? [k * (1 - blue * 0.45), k * 0.88, k * 1.08] : [k, k * 0.84, k * 0.62], 3 * i);
    size[i] = v.radius * (0.0016 + 0.0042 * bright + (nursery ? 0.002 : 0)) * (lane > 1 ? 0.9 : 1);
    i++;
  }
  return { ...scene, clouds: [...scene.clouds, { pos, col, size }] };
}

/** A hidden stage that draws one model at 4K at any moment asked for. */
export class Studio {
  readonly out = document.createElement("canvas");
  private viewer: ModelViewer;
  private labels = document.createElement("canvas");
  private constructor(private subject: Subject, private scene: Scene, private words: boolean, detail: Detail) {
    const gl = document.createElement("canvas");
    this.out.width = W; this.out.height = H;
    this.viewer = new ModelViewer(gl, { labels: this.labels, detail });
    this.gl = gl;
    this.viewer.turns = false;
    this.viewer.exact = { w: W, h: H, scale: 4.2 };
  }
  private gl: HTMLCanvasElement;
  static async open(subject: Subject, scene: Scene, words = true, detail: Detail = 1): Promise<Studio> {
    const s = new Studio(subject, resolved(scene), words, detail);
    await Promise.all([s.viewer.ready, document.fonts?.load("64px 'Unbounded Variable'"), document.fonts?.load("40px 'DM Mono'")]);
    s.viewer.setScene(s.scene);
    return s;
  }
  get seconds(): number { return videoSeconds(this.scene); }

  /** Draws the moment `t` (seconds into the video) onto `out`: from the side `a`, or turning once round from there. */
  frame(t: number, a?: Angle, turning = !a): HTMLCanvasElement {
    const at = this.scene.timeline?.seek(Math.min(1, t / this.seconds));
    if (a) { this.viewer.pitch = a.pitch; if (!turning || !this.scene.timeline) { this.viewer.dist = a.dist; this.viewer.held = true; } } // a simulation filmed whole moves the camera itself
    this.viewer.shoot(t, (a?.yaw ?? 0.6) + (turning ? (this.scene.timeline ? 0.5 : 2 * Math.PI) * (t / this.seconds) : 0));
    const x = this.out.getContext("2d")!;
    x.globalCompositeOperation = "source-over";
    x.fillStyle = "#02040a"; x.fillRect(0, 0, W, H);
    x.drawImage(this.gl, 0, 0);
    if (!this.words) return this.out;
    x.drawImage(this.labels, 0, 0);
    x.textBaseline = "alphabetic"; x.shadowColor = "rgba(2,4,10,.9)"; x.shadowBlur = 16;
    x.textAlign = "left"; x.fillStyle = "#ecf3f7"; x.font = "60px 'Unbounded Variable', sans-serif"; x.fillText(this.subject.name, 150, 1988);
    if (at) { x.fillStyle = "#a0b8c6"; x.font = "48px 'DM Mono', monospace"; x.fillText(at.time, 154, 1884); }
    x.textAlign = "right"; x.fillStyle = "#8fa5b3"; x.font = "40px 'DM Mono', monospace"; x.fillText("Starloom · 3D model", 3690, 1988);
    x.shadowBlur = 0;
    return this.out;
  }
  close(): void { this.viewer.dispose(); this.out.width = this.out.height = this.labels.width = 1; }
}

/** Where the viewer on the page stands, so that the picture shows what the visitor sees. */
export interface Angle { yaw: number; pitch: number; dist: number; at: number }
export async function modelPicture(subject: Subject, scene: Scene, a: Angle): Promise<Blob> {
  const s = await Studio.open(subject, scene, true, 2);
  try { return await toBlob(s.frame(a.at * (scene.timeline ? s.seconds : 1), a)); } finally { s.close(); }
}

/** The best the device can encode: 4K if at all possible, else the largest it manages. Null: no video at all. */
export async function bestFormat(can: (codec: "avc" | "hevc" | "av1" | "vp9", o: { width: number; height: number; frameRate: number }) => Promise<boolean>):
  Promise<{ codec: "avc" | "hevc" | "av1" | "vp9"; width: number; height: number } | null> {
  for (const [width, height] of [[W, H], [2560, 1440], [1920, 1080]]) for (const codec of ["avc", "hevc", "av1", "vp9"] as const)
    if (await can(codec, { width, height, frameRate: FPS }).catch(() => false)) return { codec, width, height };
  return null;
}

/** Makes an MP4. `progress` gets 0 … 1; return false from it to stop. Resolves null when stopped. */
export async function modelVideo(subject: Subject, scene: Scene, a: Angle, progress: (done: number) => boolean): Promise<{ blob: Blob; height: number } | null> {
  const { BufferTarget, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output, Quality } = await import("mediabunny");
  const best = await bestFormat(canEncodeVideo);
  if (!best) throw new Error("no encoder");
  const s = await Studio.open(subject, scene);
  try {
    const small = best.width === W ? null : Object.assign(document.createElement("canvas"), { width: best.width, height: best.height });
    const target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat(), target });
    const src = new CanvasSource(small ?? s.out, { codec: best.codec, quality: new Quality({ bitrate: Math.round(36e6 * (best.width / W) ** 2) }), keyFrameInterval: 2 });
    output.addVideoTrack(src, { frameRate: FPS });
    output.setMetadataTags({ title: subject.name, artist: "Starloom" });
    await output.start();
    const n = Math.round(s.seconds * FPS);
    for (let i = 0; i < n; i++) {
      s.frame(i / FPS, a, true);
      small?.getContext("2d")!.drawImage(s.out, 0, 0, best.width, best.height);
      await src.add(i / FPS, 1 / FPS);
      if (!progress((i + 1) / n)) { await output.cancel(); return null; }
      if (i % 4 === 3) await new Promise((r) => setTimeout(r)); // keep the page alive
    }
    await output.finalize();
    return { blob: new Blob([target.buffer!], { type: "video/mp4" }), height: best.height };
  } finally { s.close(); }
}
