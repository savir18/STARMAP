// Full-screen pages that open over the map: Satellites, Planetary systems, Space news and Films. Each one's code
// (and three.js) is only downloaded when it is first opened. Every page has its own link (#satellites…).
import type { Backdrop } from "../three/stage";

export type PageName = "satellites" | "planets" | "news" | "films";
export const PAGES: PageName[] = ["satellites", "planets", "news", "films"];
export const pageFromHash = (hash: string): PageName | null => PAGES.find((p) => hash === `#${p}`) ?? null;

export interface PageDeps {
  data: string;
  place: () => { lat: number; lon: number; name: string };
  backdrop: () => Backdrop | null;
  /** Show a place in the sky map (after the page closes). */
  goTo: (ra: number, dec: number, label: string) => void;
  opened: (p: PageName) => void;
  /** Something happened on a page that can count towards a badge. */
  did: (badge: string, item?: string) => void;
  closed: () => void;
}
interface Open { close: () => void; state: () => Record<string, unknown> }

export class Pages {
  current: PageName | null = null;
  handle: Open | null = null;
  private host: HTMLElement;
  private before = "";
  private focus: Element | null = null;
  constructor(private deps: PageDeps) {
    this.host = document.createElement("section");
    this.host.className = "page"; this.host.id = "page"; this.host.hidden = true;
    this.host.setAttribute("role", "dialog"); this.host.setAttribute("aria-modal", "true");
    document.body.append(this.host);
  }

  async open(p: PageName): Promise<void> {
    if (this.current === p) return;
    if (this.current) this.handle?.close();
    this.current = p;
    this.before = pageFromHash(location.hash) ? "" : location.hash;
    this.focus = document.activeElement;
    const h = this.host;
    h.className = `page open page-${p}`; h.hidden = false; h.tabIndex = -1;
    h.setAttribute("aria-label", { satellites: "Satellites", planets: "Planetary systems", news: "Space news", films: "Films" }[p]);
    h.innerHTML = `<p class="page-wait">Loading…</p>`;
    document.body.classList.add("in-page");
    try { history.replaceState(null, "", `#${p}`); } catch { /* some hosts do not allow it */ }
    const d = this.deps, base = { data: d.data, place: d.place, onClose: () => this.done() };
    try {
      const make = p === "satellites" ? await import("../sat/view").then((m) => () => m.openSatellites(h, { ...base, textures: "./earth", backdrop: d.backdrop(), did: d.did }))
        : p === "planets" ? await import("../worlds/view").then((m) => () => m.openWorlds(h, { ...base, did: d.did, backdrop: d.backdrop(), goTo: (ra, dec, l) => { this.handle?.close(); d.goTo(ra, dec, l); } }))
        : p === "films" ? await import("./films").then((m) => () => m.openFilms(h, base))
        : await import("./news").then((m) => () => m.openNews(h, base));
      if (this.current !== p) return; // closed while it was loading
      h.innerHTML = "";
      this.handle = make();
      h.focus({ preventScroll: true });
      d.opened(p);
    } catch (e) {
      console.warn(p, e);
      if (this.current !== p) return;
      h.innerHTML = `<div class="page-wait"><p>This page could not be loaded. Check your connection and try again.</p><button>Back to the map</button></div>`;
      h.querySelector("button")!.addEventListener("click", () => this.done());
    }
  }

  close(): void { if (this.handle) this.handle.close(); else if (this.current) this.done(); }

  private done(): void {
    if (!this.current) return;
    this.current = null; this.handle = null;
    this.host.hidden = true; this.host.className = "page"; this.host.innerHTML = "";
    document.body.classList.remove("in-page");
    if (pageFromHash(location.hash)) { try { history.replaceState(null, "", this.before || "#map"); } catch { /* ignore */ } }
    if (this.focus instanceof HTMLElement && this.focus.isConnected) this.focus.focus({ preventScroll: true });
    this.deps.closed();
  }
}
