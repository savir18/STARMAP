// "Planetary systems": pick any star with known planets and see its worlds go round.
import "../ui/page.css";
import "./view.css";
import { onTap, type Backdrop } from "../three/stage";
import { foldable } from "../ui/phone";
import { ballCss, climate, feelsLike, findSystems, METHODS, parseWorlds, planetKind, planetTitle, PRESETS, SOLAR_SYSTEM, starColour, warmth, yearWords, type Planet, type System, type Worlds } from "./data";
import { WorldScene, type Mode } from "./scene";

export interface WorldsOptions { data: string; backdrop: Backdrop | null; goTo: (ra: number, dec: number, label: string) => void; onClose: () => void; did?: (badge: string, item?: string) => void }
export interface WorldsHandle { close: () => void; scene: WorldScene | null; state: () => Record<string, unknown>; openSystem: (name: string) => boolean }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const int = (n: number) => Math.round(n).toLocaleString("en-GB");
const lyText = (ly: number | null) => (ly === null ? "distance not known" : `${ly < 100 ? ly.toFixed(1) : int(ly)} light-years`);
const starWord = (t: number | null) => (t === null ? "star" : t < 3900 ? "small red star" : t < 5300 ? "orange star" : t < 6000 ? "star like the Sun" : t < 7500 ? "yellow-white star" : "hot white star");
export const NOTE: Record<string, string> = {
  "TRAPPIST-1": "Seven rocky worlds, all closer to their star than Mercury is to the Sun. From one of them, its neighbours would look as big as our Moon.",
  "Proxima Cen": "The nearest star to the Sun has planets, and one of them gets the right warmth for water.",
  "51 Peg": "The first planet found around a star like the Sun, in 1995. The discovery won a Nobel Prize.",
  "Kepler-90": "Eight known planets, as many as our own Solar System.",
  "PSR B1257+12": "The first planets ever found beyond the Solar System, in 1992. They circle a dead, spinning star.",
  "HR 8799": "Four giant planets that have been photographed directly, moving along their orbits.",
};

/** A system in miniature for the list: the star, then its planets in order, at their relative sizes. */
export function miniature(s: System): string {
  const [r, g, b] = starColour(s.teff).map((v) => Math.round(v * 255)), ps = s.planets.slice(0, 9), big = Math.max(...ps.map((p) => p.radius ?? 2), 2);
  return `<span class="wo-mini" aria-hidden="true"><i class="sun" style="background:rgb(${r},${g},${b});box-shadow:0 0 9px rgb(${r},${g},${b})"></i>${ps.map((p) => { const d = Math.round(3 + 13 * ((p.radius ?? 2) / big) ** 0.75); return `<i style="width:${d}px;height:${d}px;background:${ballCss(p)}"></i>`; }).join("")}</span>`;
}

function sizes(p: Planet): string {
  if (p.radius === null || p.name === "Earth") return "";
  const k = 78 / Math.max(p.radius, 1), px = (r: number) => Math.max(4, Math.round(r * k)), ball = (r: number, q: Planet, name: string) => `<span><i style="width:${px(r)}px;height:${px(r)}px;background:${ballCss(q)}"></i>${esc(name)}</span>`;
  return `<div class="wo-size" role="img" aria-label="Its size next to Earth's">${ball(1, SOLAR_SYSTEM.planets[2], "Earth")}${ball(p.radius, p, planetTitle(p))}</div>`;
}

export function openWorlds(host: HTMLElement, o: WorldsOptions): WorldsHandle {
  host.innerHTML = `
<canvas class="sat-canvas wo-canvas" aria-label="A planetary system in 3D. Drag to turn, scroll or pinch to zoom."></canvas>
<div class="sat-tags wo-tags" aria-hidden="true"></div>
<header class="pg-head"><div><h2>Planetary systems</h2><p class="pg-sub" data-sub>Loading the planets…</p></div><button class="pg-close" data-close aria-label="Close planetary systems">✕</button></header>
<section class="wo-side open">
  <button class="wo-toggle pg-btn" data-toggle-list aria-expanded="true">Choose a star</button>
  <div class="wo-pane">
    <input class="wo-search" type="search" placeholder="Find a star or planet: TRAPPIST-1…" aria-label="Find a star or planet" autocomplete="off" spellcheck="false">
    <div class="wo-presets" role="group" aria-label="Lists">${PRESETS.map((p, i) => `<button data-preset="${p.id}" aria-pressed="${i === 0}">${p.name}</button>`).join("")}</div>
    <p class="wo-about" data-about></p>
    <button class="wo-home" data-home>${miniature(SOLAR_SYSTEM)}<b>Our Solar System</b><span>To compare with</span></button>
    <ol class="wo-list" data-list></ol>
  </div>
</section>
<section class="wo-title"><div aria-live="polite"><h3 data-name></h3><p data-line></p></div><p class="wo-why" data-why></p>
  <div class="wo-cards" data-chips role="group" aria-label="Planets, nearest the star first"></div>
  <p class="wo-letters" data-letters>Letters show the order planets were found, starting at b. The letter a means the star itself.</p>
  <div class="wo-acts"><span class="wo-modes" role="group" aria-label="View"><button data-mode="orbits" aria-pressed="true">Orbits</button><button data-mode="real" aria-pressed="false">True distances</button><button data-mode="sizes" aria-pressed="false">True sizes</button></span><button class="pg-btn" data-pause>Pause</button><button class="pg-btn" data-fast aria-pressed="false">Faster</button><button class="pg-btn" data-sky>Show it in our sky</button></div>
  <small data-scale></small></section>
<aside class="sat-card wo-card" hidden aria-live="polite"></aside>`;
  const q = <T extends HTMLElement>(s: string) => host.querySelector<T>(s)!;
  const search = q<HTMLInputElement>(".wo-search"), card = q(".wo-card"), side = q(".wo-side");
  const phone = host.clientWidth < 700, title = q(".wo-title"), HEAD = 150;
  foldable(title);
  let scene: WorldScene | null = null, all: Worlds | null = null, sys: System | null = null, preset = PRESETS[0], closed = false, shown = 60, rows: System[] = [];

  let mode: Mode = "orbits";
  const frameUp = (now = false) => {
    if (!scene) return;
    const w = host.clientWidth, h = host.clientHeight, small = w < 700, carded = !card.hidden;
    host.style.setProperty("--title-h", `${title.offsetHeight}px`); // on a phone a planet's card stands on top of the names
    scene.stage.shift(small ? 0 : carded ? 0 : mode === "sizes" ? 160 : Math.min(150, w * 0.12), small ? (carded ? -h * 0.2 : (HEAD + title.offsetTop) / 2 - h / 2) : -h * 0.13, now); // on a phone: the middle of what the panels leave free
  };
  const setList = (open: boolean) => { side.classList.toggle("open", open); q("[data-toggle-list]").setAttribute("aria-expanded", String(open)); host.classList.toggle("list-open", open); };
  const renderList = () => {
    if (!all) return;
    const t = search.value.trim();
    rows = t ? findSystems(all.systems, t) : preset.pick(all.systems);
    q("[data-about]").textContent = t ? (rows.length ? `${rows.length === 60 ? "The first 60 matches" : `${rows.length} found`}` : "No star or planet with that name.") : preset.about;
    q("[data-list]").innerHTML = rows.slice(0, shown).map((s, i) => `<li><button data-sys="${i}" aria-current="${s === sys}">${miniature(s)}<b>${esc(s.name)}</b><span>${s.planets.length} ${s.planets.length === 1 ? "planet" : "planets"} · ${lyText(s.ly)}</span></button></li>`).join("") + (rows.length > shown ? `<li><button class="more" data-more>Show more</button></li>` : "");
  };
  const showSystem = (s: System, m: Mode = mode) => {
    sys = s; mode = m;
    if (s !== SOLAR_SYSTEM) o.did?.("systems10", s.name);
    for (const b of host.querySelectorAll<HTMLElement>("[data-mode]")) b.setAttribute("aria-pressed", String(b.dataset.mode === m));
    host.classList.toggle("sizes", m === "sizes");
    card.hidden = true; host.classList.remove("has-card"); frameUp();
    scene!.show(s, m);
    q("[data-name]").textContent = s.name;
    q("[data-line]").textContent = s === SOLAR_SYSTEM ? "8 planets · home" : `${s.planets.length} known ${s.planets.length === 1 ? "planet" : "planets"} · ${lyText(s.ly)} away · ${starWord(s.teff)}`;
    q("[data-why]").textContent = NOTE[s.name] ?? "";
    q("[data-chips]").innerHTML = s.planets.map((p, i) => `<button data-planet="${i}" title="${esc(p.name)}" aria-pressed="false" class="${p.temperate ? "ok" : ""}"><i style="background:${ballCss(p)}"></i><b>${esc(planetTitle(p))}</b><span>${climate(p)}</span></button>`).join("");
    q("[data-chips]").scrollLeft = 0;
    q("[data-sky]").hidden = s.ra === null || s.dec === null;
    q("[data-letters]").hidden = s === SOLAR_SYSTEM;
    const missing = s.planets.length - scene!.worlds.length;
    const day = scene!.rate < 1 ? `${(scene!.rate * 24).toFixed(scene!.rate * 24 < 10 ? 1 : 0)} hours` : scene!.rate < 700 ? `${scene!.rate.toFixed(scene!.rate < 10 ? 1 : 0)} days` : `${Math.round(scene!.rate / 365.25)} years`;
    if (m === "sizes") q("[data-scale]").textContent = `${s.srad ? "Planets and star are at their true sizes. Only the gaps between them are not." : "Planets are at their true sizes. The size of this star is not known."}${s.planets.some((p) => p.radius === null) ? " Planets of unknown size are drawn at 1.5 times Earth." : ""}`;
    else if (m === "real") q("[data-scale]").textContent = "Distances and sizes are true, all at one scale. What is too small to see is marked by a dot.";
    else q("[data-scale]").textContent = `Star and planets are drawn bigger than life${scene!.squeezed ? ", and the wide gaps between orbits are squeezed" : ""}. One second here is about ${day}.${missing ? ` ${missing} without a measured orbit ${missing === 1 ? "is" : "are"} not drawn.` : ""}`;
    for (const b of host.querySelectorAll<HTMLElement>("[data-sys]")) b.setAttribute("aria-current", String(rows[Number(b.dataset.sys)] === s));
    if (phone || host.clientWidth < 700) setList(false);
  };
  const showPlanet = (i: number) => {
    if (!sys || !scene) return;
    const p = sys.planets[i];
    for (const b of host.querySelectorAll<HTMLElement>("[data-planet]")) {
      const on = Number(b.dataset.planet) === i, box = b.parentElement!;
      b.setAttribute("aria-pressed", String(on));
      if (on) box.scrollTo({ left: b.offsetLeft - box.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
    }
    card.hidden = !p; host.classList.toggle("has-card", !!p); frameUp();
    if (!p) { scene.overview(1.2); return; }
    const k = planetKind(p.radius), t = warmth(p), c = t === null ? null : t - 273;
    if (p.temperate && sys !== SOLAR_SYSTEM) o.did?.("goldilocks");
    scene.select(scene.worlds.findIndex((w) => w.planet === p));
    card.innerHTML = `<button class="pg-close" data-card-close aria-label="Close this card">✕</button>
<p class="sat-kind"><i style="background:${p.temperate ? "#5fe08f" : "#3fd0e0"}"></i>${climate(p)}</p><h3>${esc(planetTitle(p) === `Planet ${p.letter}` ? p.name : planetTitle(p))}</h3>${/^[a-z]$/.test(p.letter) ? `<p class="wo-named">${planetTitle(p) === `Planet ${p.letter}` ? "" : `Official name of ${esc(p.name)}. `}${p.letter === "b" ? "The first planet found at this star" : `Planet number ${p.letter.charCodeAt(0) - 97} found at this star`}</p>` : ""}<p class="sat-fame">${k.about}</p>${sizes(p)}${feelsLike(p, sys) ? `<div class="wo-feel"><h4>${p.radius !== null && p.radius < 2 ? "If you could stand there" : "Seen from there"}</h4><p>${feelsLike(p, sys)}</p></div>` : ""}
<dl>${p.radius !== null ? `<dt>Size</dt><dd>${p.radius.toFixed(p.radius < 10 ? 2 : 1)} × Earth</dd>` : ""}${p.mass !== null ? `<dt>Mass</dt><dd>${p.mass < 100 ? p.mass.toFixed(p.mass < 10 ? 2 : 0) : int(p.mass)} × Earth</dd>` : ""}
<dt>Its year</dt><dd>${yearWords(p.period)}</dd>${p.au !== null ? `<dt>From its star</dt><dd>${p.au < 0.1 ? p.au.toFixed(3) : p.au < 10 ? p.au.toFixed(2) : int(p.au)} × Earth–Sun</dd>` : ""}
${c !== null ? `<dt>Warmth</dt><dd>about ${int(c)} °C</dd>` : ""}${p.flux !== null ? `<dt>Starlight</dt><dd>${p.flux < 10 ? p.flux.toFixed(2) : int(p.flux)} × Earth's</dd>` : ""}${p.year ? `<dt>Found</dt><dd>${p.year}</dd>` : ""}</dl>
${p.temperate ? `<p class="sat-note ok">It gets about the right starlight for liquid water${p.radius !== null && p.radius >= 2 ? ", though a planet this big probably has no solid ground" : ", if it has air. Nobody knows yet"}.</p>` : ""}
${METHODS[p.method] ? `<div class="sat-passes"><h4>How it was found</h4><p>${METHODS[p.method]}</p></div>` : ""}
${sys === SOLAR_SYSTEM ? "" : `<p class="wo-small">Nobody has seen its surface: the colours are a guess from its size and warmth. Some sizes and masses in the archive are estimated from each other.</p>`}`;
    card.scrollTop = 0;
  };
  const openSystem = (name: string): boolean => { const s = name === SOLAR_SYSTEM.name ? SOLAR_SYSTEM : all?.systems.find((x) => x.name === name); if (!s) return false; showSystem(s); return true; };

  search.addEventListener("input", () => { shown = 60; renderList(); });
  search.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && rows[0]) { showSystem(rows[0]); search.blur(); } if (e.key === "Escape") { search.value = ""; renderList(); search.blur(); } });
  const onClick = (e: Event) => {
    const t = e.target as HTMLElement, hit = (s: string) => t.closest<HTMLElement>(s);
    let b: HTMLElement | null;
    if (hit("[data-close]")) return close();
    if (hit("[data-retry]")) return void load();
    if (hit("[data-toggle-list]")) return setList(!side.classList.contains("open"));
    if (hit("[data-more]")) { shown += 120; return renderList(); }
    if ((b = hit("[data-preset]"))) { preset = PRESETS.find((p) => p.id === b!.dataset.preset)!; shown = 60; search.value = ""; for (const x of host.querySelectorAll<HTMLElement>("[data-preset]")) x.setAttribute("aria-pressed", String(x === b)); renderList(); q("[data-list]").scrollTop = 0; return; }
    if (hit("[data-home]")) return showSystem(SOLAR_SYSTEM);
    if ((b = hit("[data-mode]")) && sys) { if (b.dataset.mode === "sizes") o.did?.("sizes"); return showSystem(sys, b.dataset.mode as Mode); }
    if ((b = hit("[data-sys]"))) return showSystem(rows[Number(b.dataset.sys)]);
    if (hit("[data-card-close]")) return showPlanet(-1);
    if ((b = hit("[data-planet]"))) return showPlanet(b.getAttribute("aria-pressed") === "true" ? -1 : Number(b.dataset.planet));
    if ((b = hit("[data-pause]")) && scene) { scene.speed = scene.speed ? 0 : 1; b.textContent = scene.speed ? "Pause" : "Play"; q("[data-fast]").setAttribute("aria-pressed", "false"); return; }
    if ((b = hit("[data-fast]")) && scene) { const on = scene.speed !== 6; scene.speed = on ? 6 : 1; b.setAttribute("aria-pressed", String(on)); q("[data-pause]").textContent = "Pause"; return; }
    if (hit("[data-sky]") && sys && sys.ra !== null && sys.dec !== null) return o.goTo(sys.ra, sys.dec, `${sys.name} is here${(sys.vmag ?? 99) <= 6 ? ", bright enough to see without a telescope" : ", too faint to see without a telescope"}`);
  };
  host.addEventListener("click", onClick);
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); if (!card.hidden) showPlanet(-1); else close(); } };
  addEventListener("keydown", onKey, true);

  async function load(): Promise<void> {
    q("[data-sub]").textContent = "Loading the planets…";
    try {
      const r = await fetch(`${o.data}/exoplanets.json`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      all = parseWorlds(await r.json());
    } catch {
      q("[data-sub]").textContent = navigator.onLine === false ? "You are offline, and the planet list has not been saved yet." : "The planet list could not be loaded.";
      q("[data-about]").innerHTML = `<button class="pg-btn" data-retry>Try again</button>`;
      return;
    }
    if (closed || !scene) return;
    q("[data-sub]").textContent = `${int(all.planetCount)} known planets around ${int(all.systems.length)} stars · NASA Exoplanet Archive`;
    renderList();
    showSystem(all.systems.find((s) => s.name === "TRAPPIST-1") ?? rows[0]);
    host.classList.add("ready");
  }
  // the host outlives this page, so whatever watches it must be let go: it would keep the whole scene in memory
  const resized = new ResizeObserver(() => { if (!closed) frameUp(); });
  function close(): void {
    if (closed) return;
    closed = true;
    resized.disconnect();
    removeEventListener("keydown", onKey, true);
    host.removeEventListener("click", onClick);
    scene?.dispose();
    host.innerHTML = ""; host.classList.remove("ready", "has-card", "list-open");
    o.onClose();
  }
  try {
    const cv = q<HTMLCanvasElement>("canvas");
    scene = new WorldScene(cv, host, q(".wo-tags"));
    if (o.backdrop) scene.stage.setBackdrop(o.backdrop);
    onTap(cv, (x, y) => { const i = scene!.pick(x, y, phone ? 30 : 20); if (i >= 0) showPlanet(sys!.planets.indexOf(scene!.worlds[i].planet)); });
    frameUp(true);
    resized.observe(host); resized.observe(title);
    scene.stage.start();
    setList(!phone);
    void load();
  } catch (e) { console.warn("planets", e); q("[data-sub]").textContent = "This device can't show 3D graphics right now."; }
  return { close, scene, openSystem, state: () => ({ missing: all ? Object.keys(NOTE).filter((n) => !all!.systems.some((s) => s.name === n)) : [], ready: host.classList.contains("ready"), system: sys?.name ?? null, mode, planets: scene?.worlds.length ?? 0, selected: scene && scene.selected >= 0 ? scene.worlds[scene.selected].planet.name : null, days: scene?.days ?? 0, squeezed: scene?.squeezed ?? false, listed: rows.length }) };
}
