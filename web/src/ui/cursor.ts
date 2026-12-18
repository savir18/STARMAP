/**
 * A console-style pointer for mice and trackpads. The pointer itself is an image the browser draws and
 * moves (so it never lags behind the mouse, however busy the page is); the sky coordinates under it
 * are shown in a fixed readout. Touch screens are left alone and text boxes keep the text cursor.
 */

export type CursorKind = "target" | "text" | "sky" | "plain";

const PRESSABLE = 'button, a[href], [role="button"], [role="tab"], [role="option"], label, select, summary, .ov-card, input[type="checkbox"], input[type="range"]';

export function cursorKind(el: Element | null): CursorKind {
  if (!el) return "plain";
  if (el.closest('input:not([type="checkbox"]):not([type="range"]), textarea, [contenteditable="true"]')) return "text";
  if (el.closest(PRESSABLE)) return "target";
  if (el.closest("#gl, #overlay, canvas.sky")) return "sky";
  return "plain";
}

const CYAN = "#3fd0e0", AMBER = "#f2b33d";

/** Corner brackets around the centre of a 32×32 image, at `r` px out, `len` px long. */
function brackets(r: number, len: number, colour: string): string {
  const c = 16, d = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    d.push(`M${c + sx * r} ${c + sy * (r - len)}V${c + sy * r}H${c + sx * (r - len)}`);
  }
  const path = d.join("");
  return `<path d="${path}" stroke="#000" stroke-width="3.5" stroke-opacity=".55"/><path d="${path}" stroke="${colour}" stroke-width="1.6"/>`;
}

/** The pointer image for a kind, as a CSS `cursor` value with its hot spot at the centre. */
export function pointerCss(kind: "sky" | "target"): string {
  const cross = kind === "sky"
    ? `<path d="M16 10v12M10 16h12" stroke="#000" stroke-width="3.2" stroke-opacity=".6"/><path d="M16 10v12M10 16h12" stroke="#eef3f6" stroke-width="1.3"/>`
    : `<circle cx="16" cy="16" r="2.6" fill="#000" fill-opacity=".55"/><circle cx="16" cy="16" r="1.8" fill="${AMBER}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke-linecap="square">`
    + cross + brackets(kind === "sky" ? 10 : 13, kind === "sky" ? 3.5 : 4.5, kind === "sky" ? CYAN : AMBER) + `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 16 16, ${kind === "sky" ? "crosshair" : "pointer"}`;
}

export interface SkyReadout { (x: number, y: number): string | null }

export class Cursor {
  private readoutEl: HTMLElement;
  private px = 0; private py = 0;
  private pending = false;
  private overSky = false;

  constructor(private readout: SkyReadout) {
    this.readoutEl = document.createElement("div");
    this.readoutEl.className = "pointer-readout";
    this.readoutEl.setAttribute("aria-hidden", "true");
  }

  /** Only for a real mouse or trackpad; returns false (and does nothing) on touch screens. */
  start(): boolean {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return false;
    const style = document.createElement("style");
    style.textContent = `html.cc-on { cursor: ${pointerCss("sky")}; }
html.cc-on :is(${PRESSABLE}) { cursor: ${pointerCss("target")}; }`;
    document.head.appendChild(style);
    document.documentElement.classList.add("cc-on");
    document.body.appendChild(this.readoutEl);
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      this.overSky = cursorKind(e.target as Element) === "sky";
      this.px = e.clientX; this.py = e.clientY;
      if (!this.pending) { this.pending = true; requestAnimationFrame(() => this.update()); }
    }, { passive: true });
    document.addEventListener("pointerleave", () => this.readoutEl.classList.remove("shown"));
    return true;
  }

  private update(): void {
    this.pending = false;
    const text = this.overSky ? this.readout(this.px, this.py) : null;
    this.readoutEl.classList.toggle("shown", !!text);
    if (text && this.readoutEl.textContent !== text) this.readoutEl.textContent = text;
  }
}
