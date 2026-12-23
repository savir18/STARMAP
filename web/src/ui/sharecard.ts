// Share cards: a picture (1080 × 1350, the size social apps like) of something you found in Starloom —
// your birthday star, today's challenge score, your constellation or your medals — to post or send.

export interface ShareCard {
  kind: "birthday" | "daily" | "constellation" | "badges" | "profile";
  kicker: string;
  title: string;
  lines: string[];
  /** Medals as SVG markup, drawn in a row (badges card). */
  medals?: string[];
  /** Points (0..1 in a square) and lines between them (constellation card). */
  figure?: { pts: [number, number][]; edges: [number, number][] };
}

export const CARD_W = 1080, CARD_H = 1350;

/** Splits text into lines no wider than `width`, at most `max` lines (the last ends with "…" if cut). */
export function wrapLines(text: string, width: number, measure: (s: string) => number, max = Infinity): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let line = "";
  const push = (w: string) => {
    // a word too long for a whole line is broken by letters
    while (measure(w) > width) {
      let k = w.length - 1;
      while (k > 1 && measure(w.slice(0, k)) > width) k--;
      out.push(w.slice(0, k)); w = w.slice(k);
    }
    return w;
  };
  for (const w of words) {
    const tryLine = line ? `${line} ${w}` : w;
    if (measure(tryLine) <= width) { line = tryLine; continue; }
    if (line) out.push(line);
    line = push(w);
  }
  if (line) out.push(line);
  if (out.length <= max) return out;
  const kept = out.slice(0, max);
  let last = kept[max - 1];
  while (last && measure(`${last}…`) > width) last = last.slice(0, -1).trimEnd();
  kept[max - 1] = `${last}…`;
  return kept;
}

/** A drawn constellation (lines of [ra, dec] in degrees) as points in a unit square, north up and east left. */
export function figureShape(lines: [number, number][][]): { pts: [number, number][]; edges: [number, number][] } {
  const rad = Math.PI / 180;
  const all = lines.flat();
  const v = all.reduce((a, [ra, dec]) => [a[0] + Math.cos(dec * rad) * Math.cos(ra * rad), a[1] + Math.cos(dec * rad) * Math.sin(ra * rad), a[2] + Math.sin(dec * rad)], [0, 0, 0]);
  const ra0 = Math.atan2(v[1], v[0]), dec0 = Math.atan2(v[2], Math.hypot(v[0], v[1]));
  // gnomonic projection about the centre
  const proj = ([ra, dec]: [number, number]): [number, number] => {
    const a = ra * rad - ra0, d = dec * rad;
    const c = Math.sin(dec0) * Math.sin(d) + Math.cos(dec0) * Math.cos(d) * Math.cos(a);
    return [-(Math.cos(d) * Math.sin(a)) / c, -(Math.cos(dec0) * Math.sin(d) - Math.sin(dec0) * Math.cos(d) * Math.cos(a)) / c];
  };
  const pts: [number, number][] = [], keys = new Map<string, number>(), edges: [number, number][] = [];
  const idx = (p: [number, number]) => {
    const k = `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
    if (!keys.has(k)) { keys.set(k, pts.length); pts.push(proj(p)); }
    return keys.get(k)!;
  };
  for (const seg of lines) for (let i = 1; i < seg.length; i++) {
    const a = idx(seg[i - 1]), b = idx(seg[i]);
    if (a !== b) edges.push([a, b]);
  }
  if (!edges.length && lines[0]?.[0]) idx(lines[0][0]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const offX = (span - (Math.max(...xs) - minX)) / 2, offY = (span - (Math.max(...ys) - minY)) / 2;
  return { pts: pts.map(([x, y]) => [0.08 + 0.84 * (x - minX + offX) / span, 0.08 + 0.84 * (y - minY + offY) / span]), edges };
}

export function cardFileName(c: ShareCard): string {
  const slug = c.title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `starloom-${c.kind}${slug ? `-${slug}` : ""}.png`;
}

function svgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error("medal image"));
    const full = svg.includes("xmlns=") ? svg : svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"');
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(full)}`;
  });
}

/** Draws the card and returns it as a PNG. */
export async function renderCard(c: ShareCard): Promise<Blob> {
  const cv = document.createElement("canvas");
  cv.width = CARD_W; cv.height = CARD_H;
  const ctx = cv.getContext("2d")!;
  try {
    await Promise.all(["200 132px Antonio", "500 30px 'DM Mono'", "400 26px 'DM Mono'", "400 40px 'Inter Variable'"].map((f) => document.fonts.load(f)));
  } catch { /* fonts are optional */ }
  // night-sky background with a soft glow and a field of stars
  const bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, "#081019"); bg.addColorStop(1, "#020306");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, CARD_W, CARD_H);
  const glow = ctx.createRadialGradient(CARD_W * 0.72, CARD_H * 0.3, 0, CARD_W * 0.72, CARD_H * 0.3, 620);
  glow.addColorStop(0, "rgba(240,189,82,.18)"); glow.addColorStop(1, "rgba(240,189,82,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, CARD_W, CARD_H);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 420; i++) {
    const r = rnd() ** 6 * 2.4 + 0.4;
    ctx.fillStyle = `rgba(225,235,245,${0.25 + rnd() * 0.6})`;
    ctx.beginPath(); ctx.arc(rnd() * CARD_W, rnd() * CARD_H, r, 0, Math.PI * 2); ctx.fill();
  }
  const pad = 84;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#f0bd52";
  ctx.font = "500 30px 'DM Mono', ui-monospace, monospace";
  ctx.fillText(c.kicker.toUpperCase(), pad, 150);
  ctx.fillRect(pad, 176, 90, 3);
  ctx.fillStyle = "#eef3f8";
  ctx.font = "200 132px 'Antonio', 'Arial Narrow', sans-serif";
  const titleLines = wrapLines(c.title.toUpperCase(), CARD_W - pad * 2, (s) => ctx.measureText(s).width, 3);
  let y = 330;
  for (const l of titleLines) { ctx.fillText(l, pad, y); y += 138; }
  y += 10;

  if (c.figure && c.figure.pts.length) {
    const box = Math.min(CARD_W - pad * 2, 560), x0 = (CARD_W - box) / 2, y0 = y;
    const P = c.figure.pts.map(([px, py]) => [x0 + px * box, y0 + py * box] as const);
    ctx.strokeStyle = "rgba(102,217,232,.75)"; ctx.lineWidth = 4; ctx.lineCap = "round";
    for (const [a, b] of c.figure.edges) { if (!P[a] || !P[b]) continue; ctx.beginPath(); ctx.moveTo(...P[a]); ctx.lineTo(...P[b]); ctx.stroke(); }
    for (const [px, py] of P) {
      const g = ctx.createRadialGradient(px, py, 0, px, py, 26);
      g.addColorStop(0, "rgba(255,250,235,1)"); g.addColorStop(0.25, "rgba(255,240,200,.7)"); g.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, 26, 0, Math.PI * 2); ctx.fill();
    }
    y += box + 50;
  }

  if (c.medals?.length) {
    const size = 150, gap = 26, per = Math.max(1, Math.floor((CARD_W - pad * 2 + gap) / (size + gap)));
    const imgs = await Promise.all(c.medals.slice(0, per * 3).map((m) => svgImage(m).catch(() => null)));
    imgs.forEach((img, i) => {
      if (!img) return;
      ctx.drawImage(img, pad + (i % per) * (size + gap), y + Math.floor(i / per) * (size + gap), size, size);
    });
    y += Math.ceil(imgs.length / per) * (size + gap) + 30;
  }

  ctx.fillStyle = "rgba(223,232,240,.86)";
  ctx.font = "400 40px 'Inter Variable', 'Inter', system-ui, sans-serif";
  for (const para of c.lines) {
    for (const l of wrapLines(para, CARD_W - pad * 2, (s) => ctx.measureText(s).width, 4)) {
      if (y > CARD_H - 190) break;
      ctx.fillText(l, pad, y); y += 56;
    }
    y += 18;
  }
  // footer
  ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(pad, CARD_H - 150, CARD_W - pad * 2, 2);
  ctx.fillStyle = "#eef3f8"; ctx.font = "200 54px 'Antonio', 'Arial Narrow', sans-serif";
  ctx.fillText("STARLOOM", pad, CARD_H - 72);
  ctx.fillStyle = "rgba(223,232,240,.6)"; ctx.font = "400 26px 'DM Mono', ui-monospace, monospace";
  ctx.textAlign = "right";
  ctx.fillText("savir18.github.io/STARMAP", CARD_W - pad, CARD_H - 80);
  ctx.textAlign = "start";
  return new Promise((ok, fail) => cv.toBlob((b) => (b ? ok(b) : fail(new Error("no picture"))), "image/png"));
}

/** Shares the card (phone share sheet) or downloads it. Returns what happened. */
export async function shareCard(c: ShareCard, text: string): Promise<"shared" | "saved" | "cancelled"> {
  const blob = await renderCard(c);
  const file = new File([blob], cardFileName(c), { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: c.title, text });
      return "shared";
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return "cancelled";
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "saved";
}
