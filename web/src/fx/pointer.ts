/** Things that answer the mouse: a light that follows it over cards, buttons that lean towards it, letters at different depths, and the foil on badges. */

const LIT = ".tour-item, .ov-card, .lp-feats button, .lp-col li button, .calm-card, .fm-grid article";
const PULLED = ".intro-launch, .by-star, .lp-install, .hub .feature";

/** How far a thing leans towards the pointer: strongest near it, never more than `most` pixels, nothing beyond `reach`. */
export function lean(dx: number, dy: number, halfW: number, halfH: number, reach = 46, most = 6): [number, number] {
  const out = Math.hypot(Math.max(0, Math.abs(dx) - halfW), Math.max(0, Math.abs(dy) - halfH));
  if (out >= reach) return [0, 0];
  const k = (1 - out / reach) * 0.28, x = dx * k, y = dy * k, far = Math.hypot(x, y);
  return far > most ? [x / far * most, y / far * most] : [x, y];
}

/** Puts each letter in a box of its own with a depth, so that near ones move more than far ones. The heading around it needs a label of its own, to be read aloud whole. */
export function splitLetters(el: HTMLElement): void {
  if (el.dataset.split) return;
  const words = el.textContent ?? "", lang = document.documentElement.lang, joined = /^(hi|bn|ta|te)/.test(lang); // scripts whose letters join up move by the word
  const parts = joined ? words.split(/(\s+)/) : [...words];
  el.dataset.split = "1"; el.setAttribute("translate", "no");
  el.replaceChildren(...parts.map((c, i) => {
    if (!c.trim()) return document.createTextNode(c);
    const s = document.createElement("i"); s.className = "ltr"; s.textContent = c; s.style.setProperty("--d", String(0.35 + 0.65 * ((i * 0.618) % 1))); return s;
  }));
}

/** Starts listening. For a real mouse only: a finger covers what it touches. The foil also answers to scrolling. */
export function startPointer(): void {
  const root = document.documentElement;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  addEventListener("scroll", (e) => { const t = e.target as HTMLElement; if (t.scrollTop !== undefined) root.style.setProperty("--foil", String((t.scrollTop / 3) % 96)); }, { capture: true, passive: true });
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let x = 0, y = 0, on: Element | null = null, due = 0, pulled: HTMLElement[] = [];
  const step = () => {
    due = 0;
    const card = on?.closest<HTMLElement>(LIT);
    if (card) { const r = card.getBoundingClientRect(); card.style.setProperty("--mx", `${(x - r.left).toFixed(0)}px`); card.style.setProperty("--my", `${(y - r.top).toFixed(0)}px`); }
    const badge = on?.closest<HTMLElement>("[data-badge]");
    if (badge) { const r = badge.getBoundingClientRect(); badge.style.setProperty("--foil", String(((x - r.left) / r.width + (y - r.top) / r.height) * 48)); }
    const title = document.body.classList.contains("intro-open"), hub = document.body.classList.contains("in-hub");
    if (title) { root.style.setProperty("--px", ((x / innerWidth) * 2 - 1).toFixed(3)); root.style.setProperty("--py", ((y / innerHeight) * 2 - 1).toFixed(3)); }
    const now: HTMLElement[] = [];
    if (title || hub) for (const b of document.querySelectorAll<HTMLElement>(PULLED)) {
      const was = b.style.translate.split(" ").map(parseFloat), r = b.getBoundingClientRect();
      if (!r.width || r.bottom < -60 || r.top > innerHeight + 60 || r.width > 520) continue;
      const [lx, ly] = lean(x - (r.left + r.width / 2 - (was[0] || 0)), y - (r.top + r.height / 2 - (was[1] || 0)), r.width / 2, r.height / 2);
      if (lx || ly) { b.style.translate = `${lx.toFixed(1)}px ${ly.toFixed(1)}px`; now.push(b); }
    }
    for (const b of pulled) if (!now.includes(b)) b.style.translate = "";
    pulled = now;
  };
  addEventListener("pointermove", (e) => { x = e.clientX; y = e.clientY; on = e.target as Element; if (!due) due = requestAnimationFrame(step); }, { passive: true });
  document.addEventListener("pointerleave", () => { for (const b of pulled) b.style.translate = ""; pulled = []; });
}
