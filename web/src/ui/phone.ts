/** What a phone needs and a computer does not: cards that open as a few lines and pull up, chapters that open one at a time,
 *  and one button for the five views of the sky. The classes are set on every screen; only the phone styles look at them. */

const small = () => matchMedia("(max-width: 720px)").matches;

export interface Fold { mount(): void; set(open: boolean): void; readonly open: boolean }
export interface FoldOptions { open?: boolean; onChange?: (open: boolean) => void; onPullAway?: () => void }

/** Where a pull of `dy` pixels (down is positive) leaves a card. A pull of a few pixels is a tap. */
export function settle(open: boolean, dy: number, speed = 0): "open" | "folded" | "away" {
  if (Math.abs(dy) < 6) return open ? "folded" : "open";
  if (dy < 0) return open || dy < -36 || speed < -0.4 ? "open" : "folded";
  if (dy < 36 && speed < 0.4) return open ? "open" : "folded";
  return open ? "folded" : "away";
}

/** Makes a card foldable: a handle to pull along its top edge, and a button in words for everyone else. */
export function foldable(el: HTMLElement, o: FoldOptions = {}): Fold {
  let open = o.open ?? false, queued = false;
  const grip = document.createElement("div"), more = document.createElement("button");
  grip.className = "fold-grip"; grip.setAttribute("aria-hidden", "true");
  more.className = "fold-more"; more.type = "button";
  el.classList.add("foldable");
  const show = () => { el.classList.toggle("open", open); more.setAttribute("aria-expanded", String(open)); more.textContent = open ? "Show less" : "Show more"; };
  const set = (v: boolean) => {
    if (v !== open) { open = v; show(); if (!open) el.scrollTop = 0; o.onChange?.(open); }
    measure();
  };
  /** A card whose few lines already show everything needs no button. */
  const measure = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (open || !el.clientHeight || !small()) return;
      const room = parseFloat(getComputedStyle(el).maxHeight);
      if (room) el.classList.toggle("fits", el.scrollHeight - more.offsetHeight <= room);
    });
  };
  const mount = () => { if (grip.parentNode !== el) el.prepend(grip); if (more.parentNode !== el || el.lastElementChild !== more) el.append(more); show(); measure(); };
  more.addEventListener("click", () => set(!open));

  let y0 = 0, h0 = 0, at = 0, last = 0, speed = 0, held = false;
  grip.addEventListener("pointerdown", (e) => {
    held = true; y0 = last = e.clientY; at = e.timeStamp; speed = 0; h0 = el.offsetHeight;
    grip.setPointerCapture(e.pointerId); el.classList.add("pulling");
  });
  grip.addEventListener("pointermove", (e) => {
    if (!held) return;
    const dt = e.timeStamp - at; if (dt > 0) speed = (e.clientY - last) / dt;
    last = e.clientY; at = e.timeStamp;
    if (getComputedStyle(el).maxHeight !== "none") el.style.maxHeight = `${Math.max(90, h0 - (e.clientY - y0))}px`;
  });
  const drop = (e: PointerEvent) => {
    if (!held) return;
    held = false; el.classList.remove("pulling"); el.style.maxHeight = "";
    if (e.type === "pointercancel") return;
    const to = settle(open, e.clientY - y0, speed);
    if (to === "away") o.onPullAway?.(); else set(to === "open");
  };
  grip.addEventListener("pointerup", drop); grip.addEventListener("pointercancel", drop);
  // someone moving through it with a keyboard must see where they are
  el.addEventListener("focusin", (e) => {
    if (open || !small() || e.target === more) return;
    const t = e.target as HTMLElement;
    if (el.scrollTop > 0 || t.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom) { set(true); t.scrollIntoView({ block: "nearest" }); }
  });
  new MutationObserver(() => { if (!held) measure(); }).observe(el, { childList: true, subtree: true });
  new ResizeObserver(measure).observe(el);
  mount();
  return { mount, set, get open() { return open; } };
}

/** The title page as chapters: each shows its heading, and opens when you tap it. */
export function chapters(page: HTMLElement): void {
  page.classList.add("chapters");
  for (const sec of page.querySelectorAll<HTMLElement>(".lp-sec, .lp-guide")) {
    const h = sec.querySelector("h2"); if (!h) continue;
    h.id ||= `${sec.id}-title`;
    const b = document.createElement("button");
    b.className = "sec-fold"; b.type = "button";
    b.setAttribute("aria-labelledby", h.id); b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", () => openChapter(sec, !sec.classList.contains("open")));
    sec.append(b);
  }
  const more = page.querySelector<HTMLElement>("#start-more"), card = more?.parentElement;
  more?.addEventListener("click", () => {
    const on = card!.classList.toggle("open");
    more.setAttribute("aria-expanded", String(on)); more.textContent = on ? "Show less" : "Show more";
  });
}
export function openChapter(sec: HTMLElement | null, open = true): void {
  const b = sec?.querySelector<HTMLElement>(".sec-fold"); if (!sec || !b) return;
  sec.classList.toggle("open", open);
  b.setAttribute("aria-expanded", String(open));
}

/** The button at the top that names the view you are in, and lists the others. */
export function viewMenu(btn: HTMLElement, list: HTMLElement): { name(text: string): void; close(): void } {
  const set = (open: boolean) => { document.body.classList.toggle("views-open", open); btn.setAttribute("aria-expanded", String(open)); };
  const isOpen = () => document.body.classList.contains("views-open");
  btn.addEventListener("click", () => set(!isOpen()));
  addEventListener("pointerdown", (e) => { const t = e.target as Node; if (isOpen() && !btn.contains(t) && !list.contains(t)) set(false); }, true);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) { e.stopImmediatePropagation(); set(false); btn.focus(); } }, true);
  list.addEventListener("click", () => set(false));
  return { name: (text) => { btn.querySelector("span")!.textContent = text; }, close: () => set(false) };
}
