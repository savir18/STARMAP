/** The title screen shown before the map. */

const SKIP_KEY = "starmap.skipIntro";

/** Show it on a plain visit; a link to a particular view (#objects, #3d …) goes straight there. */
export function shouldShowIntro(hash: string, skipped: boolean): boolean {
  if (skipped) return false;
  const h = hash.replace(/^#/, "").trim();
  return h === "" || h === "intro";
}

export function introSkipped(storage: Pick<Storage, "getItem"> | null = safeStorage()): boolean {
  try { return storage?.getItem(SKIP_KEY) === "1"; } catch { return false; }
}

export function setIntroSkipped(on: boolean, storage: Pick<Storage, "setItem" | "removeItem"> | null = safeStorage()): void {
  try { if (on) storage?.setItem(SKIP_KEY, "1"); else storage?.removeItem(SKIP_KEY); } catch { /* private mode */ }
}

function safeStorage(): Storage | null {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

/** "3052326" → "3,052,326" */
export const thousands = (n: number): string => Math.round(n).toLocaleString("en-US");

export type IntroAction = "launch" | "objects" | "tour" | "hunt" | "tonight";

export class Intro {
  private launchBtn: HTMLButtonElement;
  private lastFocus: Element | null = null;
  constructor(private el: HTMLElement, private onAction: (a: IntroAction) => void) {
    this.launchBtn = el.querySelector<HTMLButtonElement>("[data-intro=launch]")!;
    el.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-intro]");
      if (b) this.choose(b.dataset.intro as IntroAction);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); this.choose("launch"); }
      if (e.key === "Tab") { // keep focus inside the title screen while it is open
        const f = [...el.querySelectorAll<HTMLElement>("button, input, a[href]")].filter((x) => !x.hidden);
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    const skip = el.querySelector<HTMLInputElement>("#intro-skip");
    if (skip) { skip.checked = introSkipped(); skip.addEventListener("change", () => setIntroSkipped(skip.checked)); }
  }

  get open(): boolean { return !this.el.hidden && !this.el.classList.contains("leaving"); }

  show(): void {
    this.lastFocus = document.activeElement;
    this.el.hidden = false;
    this.el.classList.remove("leaving");
    document.body.classList.add("intro-open");
    requestAnimationFrame(() => this.launchBtn.focus({ preventScroll: true }));
  }

  hide(): void {
    if (this.el.hidden) return;
    document.body.classList.remove("intro-open");
    const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { this.el.hidden = true; return; }
    this.el.classList.add("leaving");
    setTimeout(() => { this.el.hidden = true; this.el.classList.remove("leaving"); }, 450);
    if (this.lastFocus instanceof HTMLElement && this.lastFocus !== document.body) this.lastFocus.focus({ preventScroll: true });
  }

  /** How many stars are ready, shown on the title screen while the data loads. */
  setStatus(text: string, ready: boolean): void {
    const s = this.el.querySelector<HTMLElement>(".intro-status");
    if (s) { s.textContent = text; s.classList.toggle("ready", ready); }
  }

  private choose(a: IntroAction): void {
    this.hide();
    this.onAction(a);
  }
}
