import type { Catalog } from "../data/catalog";
import { CLASSES, PRESETS, runQuery, starFacts, type QuerySort, type StarQuery } from "../data/query";
import { starLabel, type NameEntry } from "../data/search";

const CLASS_HINT: Record<string, string> = {
  O: "hottest, blue", B: "very hot, blue-white", A: "hot, white", F: "yellow-white", G: "Sun-like, yellow", K: "orange", M: "coolest, red",
};

const fmtMag = (m: number) => (Math.abs(m) < 0.05 ? "0.0" : m.toFixed(1));

/** The "Find stars" panel: filters by properties, a results list, and highlights on the sky. */
export class Finder {
  readonly el: HTMLElement;
  private q: StarQuery = {};
  private sort: QuerySort = "brightness";
  matches: number[] = [];

  constructor(private getCat: () => Catalog | null, private getNames: () => NameEntry[],
              private onPick: (i: number) => void, private onChange: () => void) {
    const el = document.createElement("aside");
    el.className = "finder";
    el.hidden = true;
    el.innerHTML = `
      <button class="close" aria-label="Close">×</button>
      <h2>Find stars</h2>
      <div class="chips presets">${PRESETS.map((p, k) => `<button data-preset="${k}">${p.label}</button>`).join("")}</div>
      <div class="grid">
        <label>Brightness (magnitude)<span><input name="magMin" type="number" step="0.5" placeholder="from" inputmode="decimal"><input name="magMax" type="number" step="0.5" placeholder="to" inputmode="decimal"></span></label>
        <label>Distance (light-years)<span><input name="distLyMin" type="number" min="0" placeholder="from" inputmode="decimal"><input name="distLyMax" type="number" min="0" placeholder="to" inputmode="decimal"></span></label>
        <label>Moving faster than (mas/yr)<span><input name="pmMin" type="number" min="0" placeholder="any" inputmode="decimal"></span></label>
        <label>Radial velocity<span><select name="rv"><option value="">any</option><option value="approaching">coming towards us</option><option value="receding">moving away</option></select></span></label>
      </div>
      <div class="label">Type (by colour temperature)</div>
      <div class="chips classes">${CLASSES.map((c) => `<button data-class="${c}" title="${CLASS_HINT[c]}">${c}</button>`).join("")}</div>
      <div class="chips toggles">
        <button data-flag="named">Has a name</button>
        <button data-flag="luminous" title="Absolute magnitude 0 or brighter">Very luminous</button>
      </div>
      <div class="row-end"><label>Sort by <select name="sort"><option value="brightness">brightness</option><option value="distance">distance</option><option value="motion">motion</option><option value="temperature">temperature</option></select></label><button class="clear">Clear</button></div>
      <p class="count" aria-live="polite"></p>
      <ol class="results"></ol>
      <p class="note">Searches the brighter stars loaded for the whole sky. Matches are circled on the sky.</p>`;
    this.el = el;
    el.querySelector<HTMLButtonElement>(".close")!.addEventListener("click", () => this.toggle(false));
    el.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select").forEach((inp) =>
      inp.addEventListener("input", () => this.readForm()));
    el.querySelectorAll<HTMLButtonElement>("[data-class]").forEach((b) => b.addEventListener("click", () => {
      b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
      this.readForm();
    }));
    el.querySelectorAll<HTMLButtonElement>("[data-flag]").forEach((b) => b.addEventListener("click", () => {
      b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
      this.readForm();
    }));
    el.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((b) => b.addEventListener("click", () => {
      const p = PRESETS[Number(b.dataset.preset)];
      this.fill(p.query, p.sort);
      this.el.querySelectorAll("[data-preset]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));
    el.querySelector<HTMLButtonElement>(".clear")!.addEventListener("click", () => {
      this.fill({}, "brightness");
      this.el.querySelectorAll("[data-preset]").forEach((x) => x.setAttribute("aria-pressed", "false"));
    });
  }

  get open(): boolean { return !this.el.hidden; }
  toggle(open = this.el.hidden): void {
    this.el.hidden = !open;
    if (open) this.run(); else { this.matches = []; this.onChange(); }
  }

  private fill(q: StarQuery, sort: QuerySort): void {
    const f = this.el;
    for (const k of ["magMin", "magMax", "distLyMin", "distLyMax", "pmMin"] as const) {
      f.querySelector<HTMLInputElement>(`[name=${k}]`)!.value = q[k] !== undefined ? String(q[k]) : "";
    }
    f.querySelector<HTMLSelectElement>("[name=rv]")!.value = q.rv ?? "";
    f.querySelector<HTMLSelectElement>("[name=sort]")!.value = sort;
    f.querySelectorAll<HTMLButtonElement>("[data-class]").forEach((b) => b.setAttribute("aria-pressed", String(!!q.classes?.includes(b.dataset.class as never))));
    f.querySelector<HTMLButtonElement>("[data-flag=named]")!.setAttribute("aria-pressed", String(!!q.named));
    f.querySelector<HTMLButtonElement>("[data-flag=luminous]")!.setAttribute("aria-pressed", String(q.absMagMax !== undefined));
    this.readForm();
  }

  private readForm(): void {
    const f = this.el;
    const num = (k: string) => {
      const v = f.querySelector<HTMLInputElement>(`[name=${k}]`)!.value.trim();
      return v === "" || !Number.isFinite(Number(v)) ? undefined : Number(v);
    };
    const classes = [...f.querySelectorAll<HTMLButtonElement>("[data-class][aria-pressed=true]")].map((b) => b.dataset.class) as StarQuery["classes"];
    const rv = f.querySelector<HTMLSelectElement>("[name=rv]")!.value;
    this.q = {
      magMin: num("magMin"), magMax: num("magMax"), distLyMin: num("distLyMin"), distLyMax: num("distLyMax"), pmMin: num("pmMin"),
      classes: classes?.length ? classes : undefined,
      rv: rv === "approaching" || rv === "receding" ? rv : undefined,
      named: f.querySelector("[data-flag=named]")!.getAttribute("aria-pressed") === "true" || undefined,
      absMagMax: f.querySelector("[data-flag=luminous]")!.getAttribute("aria-pressed") === "true" ? 0 : undefined,
    };
    this.sort = f.querySelector<HTMLSelectElement>("[name=sort]")!.value as QuerySort;
    this.run();
  }

  run(): void {
    const cat = this.getCat();
    if (!cat || this.el.hidden) return;
    const names = this.getNames();
    const empty = Object.values(this.q).every((v) => v === undefined);
    const r = runQuery(cat, this.q, names, this.sort, 300);
    this.matches = empty ? [] : r.indices;
    this.el.querySelector(".count")!.textContent = empty ? "Choose a filter or a preset." : `${r.total.toLocaleString("en")} star${r.total === 1 ? "" : "s"} match${r.total > 300 ? " (showing 300)" : ""}`;
    const list = this.el.querySelector<HTMLOListElement>(".results")!;
    list.innerHTML = "";
    if (!empty) {
      for (const i of r.indices.slice(0, 100)) {
        const f = starFacts(cat, i);
        const li = document.createElement("li");
        const btn = document.createElement("button");
        const name = document.createElement("span");
        name.textContent = starLabel(i, cat, names);
        const meta = document.createElement("span");
        meta.className = "meta";
        meta.textContent = [`mag ${fmtMag(cat.g[i])}`, f.cls, f.distLy !== null ? `${f.distLy < 100 ? f.distLy.toFixed(1) : Math.round(f.distLy)} ly` : null]
          .filter(Boolean).join(" · ");
        btn.append(name, meta);
        btn.addEventListener("click", () => this.onPick(i));
        li.appendChild(btn);
        list.appendChild(li);
      }
    }
    this.onChange();
  }
}
