import { apparentMagFrom, type NearStars, type SpaceCamera } from "./space";
import { LabelPlacer, type Rect } from "./labels";

/** Rings, the Sun, the galactic-centre pointer, names and the selection ring for the 3D view. */
export function drawSpaceOverlay(ctx: CanvasRenderingContext2D, cam: SpaceCamera, near: NearStars | null,
                                 nameOf: (i: number) => string | null, selected: number, red: boolean, dpr: number,
                                 avoid: Rect[] = [], warp = 0): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cam.width, cam.height);
  const ink = (a: number) => (red ? `rgba(230,60,60,${a})` : `rgba(150,180,240,${a})`);
  ctx.font = "11px 'Geist Variable', system-ui, sans-serif";
  for (let r = 10; r <= 50; r += 10) {
    ctx.strokeStyle = ink(r === 50 ? 0.42 : 0.17);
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
  // stems: a thin line from the best-known stars down (or up) to the plane, so the eye can read their height
  if (near && warp < 0.03) {
    ctx.lineWidth = 1;
    const e = cam.eye();
    for (let i = 0; i < near.count; i++) {
      const x = near.xyz[3 * i], y = near.xyz[3 * i + 1], z = near.xyz[3 * i + 2];
      if (i !== selected && (Math.abs(z) < 1 || !nameOf(i) || Math.hypot(x - cam.target[0], y - cam.target[1]) > 28 || Math.abs(z) > 26 || apparentMagFrom(near.absmag[i], Math.hypot(x - e[0], y - e[1], z - e[2])) > 3.4)) continue;
      const p = cam.project([x, y, z]), q = cam.project([x, y, 0]);
      if (!p || !q) continue;
      const g = ctx.createLinearGradient(p.x, p.y, q.x, q.y);
      g.addColorStop(0, ink(i === selected ? 0.9 : 0.42)); g.addColorStop(1, ink(i === selected ? 0.4 : 0.08));
      ctx.strokeStyle = g;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      ctx.fillStyle = ink(i === selected ? 0.8 : 0.3);
      ctx.beginPath(); ctx.ellipse(q.x, q.y, 2.6, 1.3, 0, 0, 2 * Math.PI); ctx.fill();
    }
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
    const g = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, 22);
    g.addColorStop(0, red ? "rgba(255,150,150,1)" : "rgba(255,250,225,1)"); g.addColorStop(0.2, red ? "rgba(255,80,80,.9)" : "rgba(255,211,106,.95)"); g.addColorStop(0.5, red ? "rgba(255,80,80,.2)" : "rgba(255,190,80,.22)"); g.addColorStop(1, "rgba(255,180,60,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sun.x, sun.y, 22, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = red ? "rgba(255,80,80,1)" : "#ffd36a";
    ctx.font = "600 12px 'Geist Variable', system-ui, sans-serif";
    ctx.fillText("Sun", sun.x + 8, sun.y - 6);
  }
  if (!near) return;
  const eye = cam.eye();
  if (warp > 0.03) {
    // stars streak past during the jump
    const cx = cam.width / 2, cy = cam.height / 2;
    ctx.lineCap = "round";
    for (let i = 0; i < near.count; i++) {
      const x = near.xyz[3 * i], y = near.xyz[3 * i + 1], z = near.xyz[3 * i + 2];
      const m = apparentMagFrom(near.absmag[i], Math.hypot(x - eye[0], y - eye[1], z - eye[2]));
      if (m > 7) continue;
      const p = cam.project([x, y, z]);
      if (!p) continue;
      const len = warp * 0.35;
      const rgb = near.rgb[i];
      ctx.strokeStyle = red ? `rgba(255,70,70,${0.5 * warp})` : `rgba(${(rgb >> 16) & 255},${(rgb >> 8) & 255},${rgb & 255},${0.55 * warp})`;
      ctx.lineWidth = Math.max(0.6, 2.2 - m * 0.25);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + (p.x - cx) * len, p.y + (p.y - cy) * len); ctx.stroke();
    }
  }
  // stars that are very bright from where the camera is (e.g. after flying to one) get a big glow
  for (let i = 0; i < near.count; i++) {
    const x = near.xyz[3 * i], y = near.xyz[3 * i + 1], z = near.xyz[3 * i + 2];
    const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2];
    if (dx * dx + dy * dy + dz * dz > 25) continue;
    const m = apparentMagFrom(near.absmag[i], Math.hypot(dx, dy, dz));
    if (m > -1.5) continue;
    const p = cam.project([x, y, z]);
    if (!p) continue;
    const rgb = near.rgb[i];
    const col = red ? "255,70,70" : `${(rgb >> 16) & 255},${(rgb >> 8) & 255},${rgb & 255}`;
    const R = Math.min(140, 10 * Math.pow(10, -0.2 * (m + 1.5)));
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.12, `rgba(${col},0.9)`);
    g.addColorStop(0.4, `rgba(${col},0.25)`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = `rgba(${col},0.35)`;      // soft diffraction spikes
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.x - R * 1.4, p.y); ctx.lineTo(p.x + R * 1.4, p.y); ctx.moveTo(p.x, p.y - R * 1.4); ctx.lineTo(p.x, p.y + R * 1.4); ctx.stroke();
  }
  const font = "12px 'Geist Variable', system-ui, sans-serif";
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
