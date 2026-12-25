// One search box: a field and the list under it. The same one sits in the top bar, on the title page and in the
// window that opens with / or Ctrl+K on any page.
import { forgetSearches, recentSearches, rememberSearch } from "../data/things";

/** One line in the list: what it is, a short note on the right, and what picking it does. */
export interface Found { label: string; note: string; score: number; group: number; act: () => void; icon?: string }
export interface SearchDeps {
  gather: (q: string) => Found[];
  /** What to offer before anything is typed. */
  offers: () => Found[];
  /** The box is about to be used: fetch the longer lists. */
  wake: () => void;
  /** Something was picked: close whatever is over the sky. Called before the pick does its work. */
  leave: () => void;
}
const ICONS: Record<string, string> = {
  star: '<path d="m12 3 2.200 6.800L21 12l-6.800 2.200L12 21l-2.200-6.800L3 12l6.800-2.200z"/>', sky: '<circle cx="12" cy="12" r="8.500"/><ellipse cx="12" cy="12" rx="8.500" ry="3.500"/>',
  tour: '<circle cx="12" cy="12" r="9"/><path d="m10 8.500 5.500 3.500-5.500 3.500z"/>', game: '<path d="M7.500 7h9a5 5 0 0 1 4.900 6l-.7 3.300a2.300 2.300 0 0 1-4 1L14.500 15h-5l-2.200 2.300a2.300 2.300 0 0 1-4-1L2.600 13a5 5 0 0 1 4.900-6z"/>',
  page: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16"/>', setting: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  place: '<path d="M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', recent: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', read: '<path d="M12 6.500C10 5 7 4.500 3 4.500v13c4 0 7 .5 9 2 2-1.500 5-2 9-2v-13c-4 0-7 .5-9 2z"/>',
};

export class SearchBox {
  found: Found[] = [];
  private active = 0;
  constructor(readonly input: HTMLInputElement, readonly list: HTMLElement, private deps: SearchDeps) {
    const id = list.id || (list.id = `list-${input.id}`);
    input.setAttribute("role", "combobox"); input.setAttribute("aria-autocomplete", "list"); input.setAttribute("aria-controls", id); input.setAttribute("aria-expanded", "false");
    // the list opens when someone taps the box or types, not when the page hands the focus back to it
    input.addEventListener("focus", () => deps.wake());
    input.addEventListener("click", () => { if (list.hidden) this.show(); });
    input.addEventListener("input", () => { this.active = 0; this.show(); });
    input.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== input) this.hide(); }, 120));
    input.addEventListener("keydown", (e) => {
      const n = this.found.length;
      if (e.key === "ArrowDown" && this.list.hidden) { this.show(); e.preventDefault(); }
      else if (e.key === "ArrowDown") { this.active = Math.min(n - 1, this.active + 1); this.mark(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { this.active = Math.max(0, this.active - 1); this.mark(); e.preventDefault(); }
      else if (e.key === "Enter") { this.show(); const f = this.found[Math.min(this.active, this.found.length - 1)]; if (f) this.pick(f); e.preventDefault(); }
      else if (e.key === "Escape") { if (input.closest("dialog") && !input.value) return; if (input.closest("dialog")) input.value = ""; else input.blur(); this.hide(); e.preventDefault(); e.stopPropagation(); }
    });
  }
  /** Go to the box and open its list. */
  open(): void { this.input.focus(); this.active = 0; this.show(); }
  hide(): void { this.list.hidden = true; this.input.setAttribute("aria-expanded", "false"); this.input.removeAttribute("aria-activedescendant"); }
  private pick(f: Found): void {
    if (f.icon !== "recent") rememberSearch(f.label.replace(/: .*$/, ""));
    this.hide(); this.input.blur();
    this.input.value = ""; // the box is ready for the next search
    this.deps.leave();
    f.act();
  }
  /** Fill the list for what is typed now. */
  show(): void {
    const q = this.input.value.trim(), list = this.list;
    list.innerHTML = "";
    if (!q && document.activeElement !== this.input) { this.hide(); return; } // emptied from elsewhere
    if (q) this.found = this.deps.gather(q);
    else {
      const old = recentSearches();
      this.found = [...old.map((s): Found => ({ label: s, note: "", score: 0, group: -1, icon: "recent", act: () => { const f = this.deps.gather(s)[0]; f?.act(); } })), ...this.deps.offers()];
      if (old.length) {
        const h = document.createElement("li"); h.className = "head"; h.setAttribute("role", "presentation"); h.innerHTML = "<span>Recent</span><button type=\"button\">Clear</button>";
        h.querySelector("button")!.addEventListener("mousedown", (e) => { e.preventDefault(); forgetSearches(); this.show(); });
        list.append(h);
      }
    }
    let split = false;
    this.found.forEach((f, k) => {
      if (!q && !split && f.icon !== "recent") { split = true; const h = document.createElement("li"); h.className = "head"; h.setAttribute("role", "presentation"); h.innerHTML = "<span>Try</span>"; list.append(h); }
      const li = document.createElement("li");
      li.setAttribute("role", "option"); li.id = `${list.id}-${k}`; li.dataset.k = String(k);
      li.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[f.icon ?? "star"] ?? ICONS.star}</svg><span></span><span class="mag"></span>`;
      li.children[1].textContent = f.label; li.children[2].textContent = f.note;
      li.addEventListener("mousedown", (e) => { e.preventDefault(); this.pick(f); });
      list.append(li);
    });
    if (q && !this.found.length) list.innerHTML = `<li class="none">No match. Try a star, a planet, a tour, a game or a place</li>`;
    list.hidden = !list.children.length;
    this.input.setAttribute("aria-expanded", String(!list.hidden));
    this.active = Math.max(0, Math.min(this.active, this.found.length - 1));
    this.mark();
  }
  private mark(): void {
    const q = this.input.value.trim();
    this.list.querySelectorAll<HTMLElement>("[role=option]").forEach((li) => {
      const on = Number(li.dataset.k) === this.active && (!!q || this.active > 0);
      li.setAttribute("aria-selected", String(on));
      if (on) { this.input.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); }
    });
  }
}
