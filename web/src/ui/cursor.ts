/**
 * A console-style pointer for mice and trackpads: a crosshair dot, a target ring that trails it, amber
 * brackets that lock on to buttons, and the sky coordinates under the pointer. Touch screens and
 * keyboard users are left alone, and text boxes keep the normal text cursor.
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

/** Move `from` towards `to` as if eased for `dtMs`; frame-rate independent (half-life about 45 ms). */
export function follow(from: number, to: number, dtMs: number): number {
  return to + (from - to) * Math.pow(0.5, dtMs / 45);
}

export interface SkyReadout { (x: number, y: number): string | null }

export class Cursor {
  private root: HTMLElement;
  private dot: HTMLElement;
  private ring: HTMLElement;
  private label: HTMLElement;
  private x = -100; private y = -100; private rx = -100; private ry = -100;
  private kind: CursorKind = "plain";
  private last = 0;
  private lastLabel = 0;
  private visible = false;
  private raf = 0;

  constructor(private readout: SkyReadout) {
    this.root = document.createElement("div");
    this.root.className = "cc";
    this.root.setAttribute("aria-hidden", "true");
    this.root.innerHTML = '<span class="cc-ring"><i></i><i></i><i></i><i></i></span><span class="cc-dot"></span><span class="cc-label"></span>';
    this.dot = this.root.querySelector(".cc-dot")!;
    this.ring = this.root.querySelector(".cc-ring")!;
    this.label = this.root.querySelector(".cc-label")!;
  }

  /** Only for a real mouse or trackpad; returns false (and does nothing) on touch screens. */
  start(): boolean {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return false;
    document.body.appendChild(this.root);
    document.documentElement.classList.add("cc-on");
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      this.x = e.clientX; this.y = e.clientY;
      if (!this.visible) { this.rx = this.x; this.ry = this.y; this.show(true); }
      const k = cursorKind(e.target as Element);
      if (k !== this.kind) { this.kind = k; this.root.dataset.kind = k; if (k !== "sky") this.label.textContent = ""; }
      this.wake();
    }, { passive: true });
    addEventListener("pointerdown", () => this.root.classList.add("down"), { passive: true });
    addEventListener("pointerup", () => this.root.classList.remove("down"), { passive: true });
    document.addEventListener("pointerleave", () => this.show(false));
    addEventListener("blur", () => this.show(false));
    addEventListener("keydown", (e) => { if (e.key === "Tab") this.show(false); }); // keyboard users see focus rings, not a stray pointer
    return true;
  }

  private show(on: boolean): void {
    this.visible = on;
    this.root.classList.toggle("shown", on);
  }

  private wake(): void {
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.frame(t)); }
  }

  private frame(now: number): void {
    const dt = Math.min(64, now - this.last);
    this.last = now;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.rx = reduce ? this.x : follow(this.rx, this.x, dt);
    this.ry = reduce ? this.y : follow(this.ry, this.y, dt);
    this.dot.style.transform = `translate3d(${this.x}px, ${this.y}px, 0)`;
    this.ring.style.transform = `translate3d(${this.rx}px, ${this.ry}px, 0)`;
    this.label.style.transform = `translate3d(${this.x + 18}px, ${this.y + 16}px, 0)`;
    if (this.kind === "sky" && now - this.lastLabel > 90) { // about ten readings a second is plenty
      this.lastLabel = now;
      this.label.textContent = this.readout(this.x, this.y) ?? "";
    }
    const settled = Math.abs(this.rx - this.x) < 0.3 && Math.abs(this.ry - this.y) < 0.3;
    this.raf = settled ? 0 : requestAnimationFrame((t) => this.frame(t));
    if (settled && this.kind === "sky") this.label.textContent = this.readout(this.x, this.y) ?? "";
  }
}
