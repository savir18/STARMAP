import { apparentMagFrom, type NearStars, type SpaceCamera } from "./space";
import { LabelPlacer, type Rect } from "./labels";

/** Rings, the Sun, the galactic-centre pointer, names and the selection ring for the 3D view. */
export function drawSpaceOverlay(ctx: CanvasRenderingContext2D, cam: SpaceCamera, near: NearStars | null,
                                 nameOf: (i: number) => string | null, selected: number, red: boolean, dpr: number,
                                 avoid: Rect[] = []): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cam.width, cam.height);
  const ink = (a: number) => (red ? `rgba(230,60,60,${a})` : `rgba(150,180,240,${a})`);
  ctx.font = "11px 'Inter', system-ui, sans-serif";
  for (let r = 10; r <= 50; r += 10) {
    ctx.strokeStyle = ink(r === 50 ? 0.4 : 0.2);
    ctx.lineWidth = 1;
    ctx.beginPath();
    let started = false;
    for (let a = 0; a <= 360; a += 3) {
      const p = cam.project([r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180), 0]);
      if (!p) { started = false; continue; }
      if (started) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      started = true;
    }
    ctx.stroke();
    const lp = cam.project([0, -r, 0]);
    if (lp) { ctx.fillStyle = ink(0.7); ctx.fillText(`${r} pc · ${Math.round(r * 3.26)} ly`, lp.x + 4, lp.y - 4); }
  }
  const a = cam.project([52, 0, 0]), b = cam.project([62, 0, 0]);
  if (a && b) {
    ctx.strokeStyle = ink(0.7);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = ink(0.9);
    ctx.fillText("towards the galactic centre", b.x + 6, b.y);
  }
  const sun = cam.project([0, 0, 0]);
  if (sun) {
    ctx.fillStyle = red ? "rgba(255,80,80,1)" : "#ffd36a";
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 5, 0, 2 * Math.PI); ctx.fill();
    ctx.font = "600 12px 'Inter', system-ui, sans-serif";
    ctx.fillText("Sun", sun.x + 8, sun.y - 6);
  }
  if (!near) return;
  const eye = cam.eye();
  const font = "12px 'Inter', system-ui, sans-serif";
  const labels = new LabelPlacer(cam.width, cam.height, (t) => { ctx.font = font; return ctx.measureText(t).width; },
    avoid, Math.max(8, Math.round((cam.width * cam.height) / 22000)));
  for (let i = 0; i < near.count; i++) {
    const name = i === selected ? nameOf(i) ?? "" : nameOf(i);
    if (!name) continue;
    const x = near.xyz[3 * i], y = near.xyz[3 * i + 1], z = near.xyz[3 * i + 2];
    const p = cam.project([x, y, z]);
    if (!p || p.x < 0 || p.y < 0 || p.x > cam.width || p.y > cam.height) continue;
    const m = apparentMagFrom(near.absmag[i], Math.hypot(x - eye[0], y - eye[1], z - eye[2]));
    if (m > 4 && i !== selected) continue;
    labels.add({ text: name, x: p.x, y: p.y, priority: i === selected ? -1 : m, font });
  }
  ctx.fillStyle = red ? "rgba(230,60,60,.85)" : "rgba(225,232,255,.85)";
  ctx.font = font;
  for (const l of labels.layout()) ctx.fillText(l.text, l.x + 1, l.y + 11);
  if (selected >= 0 && selected < near.count) {
    const p = cam.project([near.xyz[3 * selected], near.xyz[3 * selected + 1], near.xyz[3 * selected + 2]]);
    if (p) {
      ctx.strokeStyle = red ? "rgba(255,60,60,1)" : "rgba(255,210,90,1)";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, 2 * Math.PI); ctx.stroke();
    }
  }
}

/** Index of the brightest-looking star within maxPx of the click, or -1. */
export function pickNear(cam: SpaceCamera, near: NearStars, px: number, py: number, maxPx = 16): number {
  const eye = cam.eye();
  let best = -1, bestScore = Infinity;
  for (let i = 0; i < near.count; i++) {
    const x = near.xyz[3 * i], y = near.xyz[3 * i + 1], z = near.xyz[3 * i + 2];
    const p = cam.project([x, y, z]);
    if (!p) continue;
    const d = Math.hypot(p.x - px, p.y - py);
    if (d > maxPx) continue;
    const m = apparentMagFrom(near.absmag[i], Math.hypot(x - eye[0], y - eye[1], z - eye[2]));
    if (m > 8) continue;
    const score = d + m * 1.5;
    if (score < bestScore) { bestScore = score; best = i; }
  }
  return best;
}
