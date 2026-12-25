// Going from one view of the sky to another: the last picture stays on top for a moment and melts away, drawn
// towards you when you go deeper and away from you when you step back, while the new view settles underneath.
export class Veil {
  private el = document.createElement("canvas");
  private anims: Animation[] = [];
  constructor(private layers: HTMLCanvasElement[]) {
    this.el.className = "veil"; this.el.hidden = true; this.el.setAttribute("aria-hidden", "true");
    layers.at(-1)!.after(this.el);
  }
  /** Keep what is on screen now, change it with `swap`, then let the old picture go. `way`: 1 deeper, -1 back, 0 neither. */
  cross(way: number, swap: () => void): void {
    const src = this.layers[0], k = Math.min(1, 1400 / Math.max(1, src.width, src.height));
    for (const a of this.anims) a.cancel();
    this.anims = [];
    try {
      this.el.width = Math.max(1, Math.round(src.width * k)); this.el.height = Math.max(1, Math.round(src.height * k));
      const x = this.el.getContext("2d")!;
      for (const l of this.layers) x.drawImage(l, 0, 0, this.el.width, this.el.height);
    } catch { swap(); return; } // nothing to show, so nothing to melt away
    this.el.hidden = false;
    swap();
    const ease = "cubic-bezier(.23, 1, .32, 1)", from = way ? 1 - 0.05 * way : 1, to = 1 + 0.09 * way;
    const out = this.el.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: `scale(${to})` }], { duration: 420, easing: ease, fill: "forwards" });
    this.anims = [out, ...this.layers.map((l) => l.animate([{ transform: `scale(${from})` }, { transform: "scale(1)" }], { duration: 520, easing: ease }))];
    out.finished.then(() => { this.el.hidden = true; this.el.width = this.el.height = 1; }, () => { /* another change took over */ });
  }
}
