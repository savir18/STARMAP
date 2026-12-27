/** The title screen shown before the map. */
import { pixelRatio } from "../render/quality";
import { asciiGlobe } from "../fx/ascii";
import { Backdrop } from "../fx/backdrop";
import { splitLetters } from "../fx/pointer";
import { globeDots } from "./globe";
import { chapters, openChapter } from "./phone";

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

export type IntroAction = "launch" | "map" | "objects" | "tour" | "hunt" | "vr" | "game" | "tonight" | "space" | "time" | "find";

const HIDDEN_KEY = "starmap.hiddenStars";

export interface IntroInfo { place: string; lst: string; tonight: string }

export class Intro {
  private launchBtn: HTMLButtonElement;
  private lastFocus: Element | null = null;
  private globe: HTMLCanvasElement | null;
  private globeRaf = 0;
  private globeLast = 0;
  private spin = 0;
  private backdrop: Backdrop | null = null;
  private asciiRaf = 0;
  private infoTimer = 0;
  private info: (() => IntroInfo) | null = null;
  private observer: IntersectionObserver | null = null;
  private wordFitted = false;
  isBooted = false;
  /** Called when the visitor has found every hidden star. */
  onAllHidden: (() => void) | null = null;

  constructor(private el: HTMLElement, private onAction: (a: IntroAction, arg?: string) => void) {
    this.launchBtn = el.querySelector<HTMLButtonElement>("[data-intro=launch]")!;
    this.globe = el.querySelector<HTMLCanvasElement>(".lp-globe");
    el.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      const b = t.closest<HTMLElement>("[data-intro]");
      if (b) { this.choose(b.dataset.intro as IntroAction, b.dataset.arg); return; }
      const a = t.closest<HTMLAnchorElement>('a[href^="#lp-"]');
      if (a) { // in-page links scroll the entry page without touching the address (the hash picks the map view)
        e.preventDefault();
        const sec = el.querySelector<HTMLElement>(a.getAttribute("href")!);
        openChapter(sec);
        sec?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        return;
      }
      const h = t.closest<HTMLElement>("[data-hidden]");
      if (h) this.findHidden(h);
    });
    this.restoreHidden();
    chapters(el);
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
    this.el.classList.toggle("booted", this.isBooted);
    this.el.scrollTop = 0;
    document.body.classList.add("intro-open");
    requestAnimationFrame(() => this.launchBtn.focus({ preventScroll: true }));
    this.startGlobe();
    if (this.isBooted) this.dress(); else this.startAscii();
    this.watchReveals();
    requestAnimationFrame(() => this.fitWord());
    this.tickInfo();
  }

  /** The strip of live facts at the top: your place, sidereal time, what's up tonight. */
  setInfo(f: () => IntroInfo): void { this.info = f; if (this.open) this.tickInfo(); }

  private tickInfo(): void {
    clearTimeout(this.infoTimer);
    if (!this.open || !this.info) return;
    try {
      const i = this.info();
      const set = (sel: string, v: string) => { const e = this.el.querySelector(sel); if (e && e.textContent !== v) e.textContent = v; };
      set(".lp-place", i.place); set(".lp-lst", i.lst); set(".lp-tonight", i.tonight);
    } catch { /* the facts are a nicety */ }
    this.infoTimer = window.setTimeout(() => this.tickInfo(), 1000);
  }

  /** Mark a start-up step as running ("on") or done, with a short detail. */
  bootStep(key: string, detail = "", done = true): void {
    const li = this.el.querySelector<HTMLElement>(`[data-step="${key}"]`);
    if (!li) return;
    li.classList.add("on");
    li.classList.toggle("ok", done);
    li.querySelector("em")!.textContent = detail;
    li.querySelector("b")!.textContent = done ? "ok" : "…";
    const all = [...this.el.querySelectorAll("[data-step]")];
    const bar = this.el.querySelector<HTMLElement>(".lp-bar i");
    if (bar) bar.style.width = `${(100 * all.filter((x) => x.classList.contains("ok")).length) / all.length}%`;
  }

  /** Count the stars up to `n` on the start-up screen. */
  bootCount(n: number): void {
    const out = this.el.querySelector<HTMLElement>(".lp-count");
    if (!out) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = Number((out.textContent ?? "0").replace(/,/g, "")) || 0, t0 = performance.now(), ms = reduce ? 0 : 700;
    const step = (t: number) => {
      const k = ms ? Math.min(1, (t - t0) / ms) : 1;
      out.textContent = thousands(from + (n - from) * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** The start-up screen's globe, written in letters: it fills in as each step finishes. */
  private startAscii(): void {
    const pre = this.el.querySelector<HTMLElement>(".lp-ascii");
    if (!pre || this.asciiRaf) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, steps = [...this.el.querySelectorAll("[data-step]")], cols = innerWidth < 700 ? 44 : 64;
    let done = 0, last = 0;
    const draw = (t: number) => {
      this.asciiRaf = 0;
      if (this.isBooted && done > 0.99 || this.el.hidden) return;
      if (t - last > 32) {
        last = t;
        const want = this.isBooted ? 1 : 0.12 + 0.88 * steps.filter((x) => x.classList.contains("ok")).length / steps.length;
        done += (want - done) * (reduce ? 1 : 0.14);
        pre.textContent = asciiGlobe(cols, reduce ? 0 : t * 0.0004, done);
      }
      if (!reduce || done < 0.99) this.asciiRaf = requestAnimationFrame(draw);
    };
    this.asciiRaf = requestAnimationFrame(draw);
  }

  /** What moves behind and in the title page: clouds, light and dust, and letters that answer the mouse. */
  private dress(): void {
    const hero = this.el.querySelector<HTMLElement>(".lp-hero");
    if (hero && this.globe) { this.backdrop ??= new Backdrop(hero, this.globe); this.backdrop.start(() => this.open); }
    const h1 = this.el.querySelector<HTMLElement>(".lp-h1");
    if (h1 && !h1.ariaLabel) h1.ariaLabel = [...h1.children].map((x) => x.textContent!.trim()).join(" ");
    this.el.querySelectorAll<HTMLElement>(".lp-h1 > span > span").forEach(splitLetters);
  }

  /** Start-up is over: fade the boot screen into the entry page. */
  booted(): void {
    this.isBooted = true;
    if (this.open) this.dress();
    setTimeout(() => this.el.classList.add("booted"), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450);
  }

  private startGlobe(): void {
    const cv = this.globe;
    if (!cv || this.globeRaf) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = (t: number) => {
      this.globeRaf = 0;
      if (!this.open) return;
      if (!reduce) this.globeRaf = requestAnimationFrame(draw);
      if (t - this.globeLast < 24 && !reduce) return; // 30 frames a second: smooth, and half the work
      const dt = Math.min(100, t - (this.globeLast || t));
      this.globeLast = t;
      const rect = cv.getBoundingClientRect();
      if (rect.bottom < 0 || rect.width === 0) return; // scrolled away
      const dpr = pixelRatio(), w = Math.round(rect.width * dpr);
      if (cv.width !== w) { cv.width = w; cv.height = w; }
      const ctx = cv.getContext("2d")!;
      ctx.clearRect(0, 0, w, w);
      this.spin += dt * 0.00006;
      const n = w > 900 ? 34 : 26, R = w / 2 - 2, cell = R / n;
      ctx.fillStyle = "#c9d3d9";
      for (const d of globeDots(n, this.spin)) {
        ctx.globalAlpha = 0.22 + 0.78 * d.v;
        ctx.beginPath();
        ctx.arc(R + 2 + d.x * R, R + 2 + d.y * R, 0.25 * cell + d.v * cell * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    this.globeLast = 0;
    this.globeRaf = requestAnimationFrame(draw);
  }

  private watchReveals(): void {
    const items = [...this.el.querySelectorAll<HTMLElement>(".rv:not(.in)")];
    if (!items.length) return;
    if (typeof IntersectionObserver === "undefined") { items.forEach((x) => x.classList.add("in")); return; }
    this.observer ??= new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); this.observer!.unobserve(e.target); countUp(e.target as HTMLElement); }
    }), { root: this.el, threshold: 0.15 });
    items.forEach((x) => this.observer!.observe(x));
  }

  /** Size the big closing word so it spans the page exactly, never cut off at the edge. */
  private fitWord(): void {
    const w = this.el.querySelector<HTMLElement>(".lp-word");
    const box = w?.parentElement;
    if (!w || !box) return;
    const fit = () => {
      w.style.fontSize = "";
      const cs = getComputedStyle(box);
      const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const fs = parseFloat(getComputedStyle(w).fontSize), wide = w.scrollWidth;
      if (avail > 0 && wide > 0) w.style.fontSize = `${Math.floor(fs * (avail / wide) * 0.99 * 100) / 100}px`;
    };
    fit();
    if (this.wordFitted) return;
    this.wordFitted = true;
    document.fonts?.ready.then(fit).catch(() => {});
    addEventListener("resize", fit);
  }

  private findHidden(b: HTMLElement): void {
    b.classList.add("found");
    const found = [...this.el.querySelectorAll(".lp-hidden.found")].map((x) => (x as HTMLElement).dataset.hidden);
    try { localStorage.setItem(HIDDEN_KEY, found.join(",")); } catch { /* fine */ }
    this.showFound();
  }

  private restoreHidden(): void {
    let got: string[] = [];
    try { got = (localStorage.getItem(HIDDEN_KEY) ?? "").split(",").filter(Boolean); } catch { /* fine */ }
    for (const e of this.el.querySelectorAll<HTMLElement>("[data-hidden]")) if (got.includes(e.dataset.hidden!)) e.classList.add("found"); // saved text is compared, never used as a selector
    this.showFound();
  }

  private showFound(): void {
    const total = this.el.querySelectorAll(".lp-hidden").length, n = this.el.querySelectorAll(".lp-hidden.found").length;
    const out = this.el.querySelector<HTMLElement>(".lp-found");
    if (!out) return;
    out.textContent = n === total && total ? `All ${total} hidden stars found. A true star hunter.` : `${n} / ${total} hidden stars found`;
    out.classList.toggle("all", n === total && total > 0);
    if (n === total && total > 0) this.onAllHidden?.();
  }

  hide(): void {
    if (this.el.hidden) return;
    document.body.classList.remove("intro-open");
    const reduce = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { this.el.hidden = true; return; }
    this.el.classList.add("leaving");
    setTimeout(() => { this.el.hidden = true; this.el.classList.remove("leaving"); }, 520);
    if (this.lastFocus instanceof HTMLElement && this.lastFocus !== document.body) this.lastFocus.focus({ preventScroll: true });
  }

  /** How many stars are ready, shown on the title screen while the data loads. */
  setStatus(text: string, ready: boolean): void {
    const s = this.el.querySelector<HTMLElement>(".intro-status");
    if (s) { s.textContent = text; s.classList.toggle("ready", ready); }
  }

  private choose(a: IntroAction, arg?: string): void {
    this.hide();
    this.onAction(a, arg);
  }
}

/** Numbers in a revealed stats block run up from zero to their value. */
function countUp(root: HTMLElement): void {
  const els = root.querySelectorAll<HTMLElement>("[data-count]");
  if (!els.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const fmt = new Intl.NumberFormat("en-GB");
  const t0 = performance.now(), dur = 1400;
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    els.forEach((d) => { d.textContent = fmt.format(Math.round(Number(d.dataset.count) * e)); });
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
