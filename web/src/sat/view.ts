// "Satellites": the page around the 3D scene. Filters by orbit and by job, search, a card for the chosen
// satellite with its next visible passes, and a clock that can run faster.
import { dateLocale } from "../i18n/i18n";
import "../ui/page.css";
import "./view.css";
import { findSats, launchYear, parseCatalog, periodMinutes, type OrbitClass, type Sat, type SatCatalog, type SatCategory } from "./catalog";
import { CATEGORY, SatScene } from "./scene";
import { nextPasses } from "./passes";
import { toScene, onTap, type Backdrop, type Tag } from "../three/stage";
import { gstime } from "satellite.js";

export interface SatOptions {
  data: string; textures: string;
  place: () => { lat: number; lon: number; name: string };
  backdrop: Backdrop | null;
  did?: (badge: string, item?: string) => void;
  onClose: () => void;
}
export interface SatHandle { close: () => void; scene: SatScene | null; state: () => Record<string, unknown>; pick: (norad: number) => boolean }

type Orbit = OrbitClass | "ALL";
export const ORBITS: { id: Orbit; name: string; short: string; about: string }[] = [
  { id: "ALL", name: "All", short: "All", about: "Every dot is a real satellite, shown where it is right now. Tap one to meet it." },
  { id: "LEO", name: "Low orbit", short: "LEO", about: "Below 2,000 km. One trip round Earth takes about 90 minutes to two hours. The space stations, Starlink and most Earth-watching satellites fly here." },
  { id: "MEO", name: "Medium orbit", short: "MEO", about: "Between 2,000 and 35,786 km. Home of the navigation satellites (GPS, Galileo, GLONASS, BeiDou), which go round about twice a day." },
  { id: "GEO", name: "Geostationary", short: "GEO", about: "35,786 km up. Here one orbit takes as long as Earth takes to turn, so a satellite can hang over one place. Used for TV and weather, including India's INSAT and GSAT." },
  { id: "HEO", name: "Stretched orbits", short: "HEO", about: "Long, stretched orbits that dive close to Earth and then climb far out, so the satellite spends most of its time high over one part of the world." },
];
const FAMOUS: { id: number; name: string; about: string }[] = [
  { id: 25544, name: "ISS", about: "The International Space Station has had people on board since November 2000. It is the brightest satellite in the sky." },
  { id: 48274, name: "Tiangong", about: "China's space station, in use since 2021. Three people usually live on board." },
  { id: 20580, name: "Hubble", about: "The Hubble Space Telescope has watched the universe since 1990 from above the blur of the air." },
];
const BRIGHT = new Set(FAMOUS.map((f) => f.id));
const SPEEDS: [number, string, string][] = [[1, "Live", "This moment, at real speed"], [60, "1 min/s", "One minute every second"], [600, "10 min/s", "Ten minutes every second"]];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const int = (n: number) => Math.round(n).toLocaleString("en-GB");
const ago = (ms: number) => { const h = ms / 3600e3; return h < 1.5 ? "within the hour" : h < 36 ? `${Math.round(h)} hours ago` : `${Math.round(h / 24)} days ago`; };
const span = (min: number) => (min < 180 ? `${Math.round(min)} minutes` : `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`);
const niceName = (s: Sat) => FAMOUS.find((f) => f.id === s.norad)?.name ?? s.name;

export function openSatellites(host: HTMLElement, o: SatOptions): SatHandle {
  host.innerHTML = `
<canvas class="sat-canvas" aria-label="Earth with its satellites in 3D. Drag to turn, scroll or pinch to zoom."></canvas>
<div class="sat-tags" aria-hidden="true"></div>
<header class="pg-head">
  <div><h2>Satellites</h2><p class="pg-sub" data-sub>Loading the satellites…</p></div>
  <button class="pg-close" data-close aria-label="Close satellites">✕</button>
</header>
<section class="sat-side">
  <div class="sat-search"><input type="search" placeholder="Find a satellite: ISS, GSAT, 25544…" aria-label="Find a satellite" autocomplete="off" spellcheck="false"><ul role="listbox" hidden></ul></div>
  <div class="sat-orbits" role="group" aria-label="Kind of orbit">${ORBITS.map((x) => `<button data-orbit="${x.id}" aria-pressed="${x.id === "ALL"}" title="${x.name}"><b>${x.short}</b><span data-n="${x.id}">–</span></button>`).join("")}</div>
  <p class="sat-about" data-about aria-live="polite">${ORBITS[0].about}</p>
  <div class="sat-quick">${FAMOUS.map((f) => `<button data-sat="${f.id}">${f.name}</button>`).join("")}<button data-above aria-pressed="false">Above me now</button></div>
  <details class="sat-legend"><summary>Show by job</summary><div data-legend></div></details>
  <button class="sat-more" data-side aria-expanded="false">Show more</button>
</section>
<aside class="sat-card" hidden aria-live="polite"></aside>
<footer class="sat-time">
  <button data-pause aria-label="Pause time">❚❚</button>
  <time data-clock></time>
  <div role="group" aria-label="Speed of time">${SPEEDS.map(([v, l, t]) => `<button data-speed="${v}" title="${t}" aria-pressed="${v === 1}">${l}</button>`).join("")}</div>
</footer>`;
  const q = <T extends HTMLElement>(s: string) => host.querySelector<T>(s)!;
  const card = q(".sat-card"), input = q<HTMLInputElement>(".sat-search input"), list = q<HTMLUListElement>(".sat-search ul");
  let scene: SatScene | null = null, cat: SatCatalog | null = null, closed = false;
  let orbit: Orbit = "ALL", above = false, speed = 1, lastClock = "", lastCard = 0, lastAbove = 0;
  const off = new Set<SatCategory>();
  let mark: Tag | null = null, home: Tag | null = null;
  const phone = host.clientWidth < 700;
  if (!phone) q<HTMLDetailsElement>(".sat-legend").open = true;

  const fail = (msg: string, retry = true) => {
    q("[data-sub]").textContent = msg;
    q("[data-about]").innerHTML = retry ? `<button class="pg-btn" data-retry>Try again</button>` : "";
  };

  // -------------------------------------------------- filters
  const upNow = (i: number): boolean => {
    const s = scene!, p = o.place(), g = gstime(new Date(s.time)), la = (p.lat * Math.PI) / 180, lo = (p.lon * Math.PI) / 180 + g;
    const obs = toScene(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la));
    const d = s.at(i).sub(obs);
    return d.dot(obs) > Math.sin((10 * Math.PI) / 180) * d.length();
  };
  const applyFilter = () => {
    if (!scene || !cat) return;
    let i = -1;
    const n = scene.filter((s) => { i++; return (orbit === "ALL" || s.orbit === orbit) && !off.has(s.cat) && (!above || upNow(i)); });
    lastAbove = performance.now();
    q("[data-sub]").textContent = above ? `${int(n)} above ${o.place().name} now, at least 10° up` : `${n === cat.sats.length ? int(n) : `${int(n)} of ${int(cat.sats.length)}`} satellites · updated ${ago(Date.now() - cat.updated.getTime())}`;
  };
  const setOrbit = (id: Orbit) => {
    orbit = id;
    for (const b of host.querySelectorAll<HTMLElement>("[data-orbit]")) b.setAttribute("aria-pressed", String(b.dataset.orbit === id));
    q("[data-about]").textContent = ORBITS.find((x) => x.id === id)!.about;
    choose(-1);
    applyFilter();
    if (id !== "ALL" && cat) o.did?.("orbits", id);
    scene?.frameOrbit(id);
    frameUp();
  };

  // -------------------------------------------------- the chosen satellite
  const live = () => {
    if (!scene || scene.selected < 0) return;
    const st = scene.state(scene.selected), set = (k: string, v: string) => { const e = card.querySelector(`[data-v="${k}"]`); if (e && e.textContent !== v) e.textContent = v; };
    if (!st) { set("alt", "unknown"); return; }
    set("alt", `${int(st.altitude)} km`);
    set("speed", `${int(st.speed * 3600)} km/h`);
    set("over", `${Math.abs(st.lat).toFixed(1)}° ${st.lat >= 0 ? "N" : "S"}, ${Math.abs(st.lon).toFixed(1)}° ${st.lon >= 0 ? "E" : "W"}`);
  };
  /** Keeps the Earth clear of the panels. */
  const frameUp = (now = false) => {
    if (!scene) return;
    const w = host.clientWidth, h = host.clientHeight, small = w < 700, carded = scene.selected >= 0;
    scene.stage.shift(small ? 0 : carded ? 0 : Math.min(150, w * 0.11), small ? (carded ? -h * 0.13 : h * 0.1) : 0, now);
    scene.nameRings(small ? (orbit === "ALL" || orbit === "HEO" ? "LEO" : orbit) : null, small);
  };
  const choose = (i: number, fly = true) => {
    if (!scene) return;
    host.classList.remove("riding");
    scene.select(i, fly);
    frameUp();
    if (mark) { mark.el.remove(); scene.stage.tags.splice(scene.stage.tags.indexOf(mark), 1); mark = null; }
    host.classList.toggle("has-card", i >= 0);
    card.hidden = i < 0;
    if (i < 0) return;
    if (scene.sats[i].norad === 25544) o.did?.("station");
    const s = scene.sats[i], year = launchYear(s.intl), fame = FAMOUS.find((f) => f.id === s.norad), C = CATEGORY[s.cat];
    mark = scene.tag(niceName(s), scene.at(i), "sat-tag chosen", 1);
    const age = (scene.time - Date.parse(`${s.epoch}Z`)) / 86400e3;
    card.innerHTML = `<button class="pg-close" data-card-close aria-label="Close this card">✕</button>
<p class="sat-kind"><i style="background:${C.colour}"></i>${esc(C.label)} · ${s.orbit}</p>
<h3>${esc(niceName(s))}</h3>${fame ? `<p class="sat-fame">${fame.about}</p>` : ""}
<dl><dt>Height</dt><dd data-v="alt"></dd><dt>Speed</dt><dd data-v="speed"></dd><dt>Now over</dt><dd data-v="over"></dd>
<dt>One orbit</dt><dd>${span(periodMinutes(s.mm))}</dd><dt>Tilt to the equator</dt><dd>${s.inc.toFixed(1)}°</dd>
${year ? `<dt>Launched</dt><dd>${year}</dd>` : ""}<dt>Catalogue no.</dt><dd>${s.norad}</dd></dl>
<div class="sat-passes" data-passes></div>
<div class="sat-acts"><button class="pg-btn primary" data-follow aria-pressed="false">Ride along</button></div>
<p class="sat-note ride">You are flying behind it, looking ahead. The spacecraft is a simple model, drawn far bigger than life. Drag to look around.</p>
${Math.abs(age) > 14 ? `<p class="sat-note">This orbit was measured ${Math.round(Math.abs(age))} days from the time shown, so the position is only rough.</p>` : ""}`;
    card.scrollTop = 0;
    live();
    if (s.orbit === "LEO") showPasses(s);
  };
  const showPasses = (s: Sat) => {
    const box = card.querySelector<HTMLElement>("[data-passes]")!, p = o.place();
    box.innerHTML = `<h4>See it from ${esc(p.name)}</h4><p>Working it out…</p>`;
    setTimeout(() => {
      if (closed || !scene || scene.sats[scene.selected] !== s) return;
      const ps = nextPasses(s, p.lat, p.lon, new Date(), 7, 3);
      const day = (d: Date) => d.toLocaleDateString(dateLocale(), { weekday: "short", day: "numeric", month: "short" });
      const hm = (d: Date) => d.toLocaleTimeString(dateLocale(), { hour: "2-digit", minute: "2-digit" });
      box.innerHTML = `<h4>See it from ${esc(p.name)}</h4>${ps.length
        ? `<ol>${ps.map((x) => `<li><b>${day(x.start)}, ${hm(x.start)}</b><span>${x.from} to ${x.to} · up to ${Math.round(x.maxAlt)}° high · ${Math.max(1, Math.round((x.end.getTime() - x.start.getTime()) / 60e3))} min</span></li>`).join("")}</ol>
<p>${BRIGHT.has(s.norad) ? "Look for a steady light crossing the sky, with no blinking." : "Most satellites are faint: you may need binoculars for this one."} Times are on your device's clock.</p>`
        : `<p>No visible passes in the next 7 days. It has to be dark for you while the satellite is still in sunlight.</p>`}`;
    }, 30);
  };
  const pickNorad = (id: number): boolean => {
    const i = scene ? scene.sats.findIndex((s) => s.norad === id) : -1;
    if (i < 0) return false;
    choose(i);
    return true;
  };

  // -------------------------------------------------- search
  let hits: Sat[] = [], at = 0;
  const showHits = () => {
    hits = cat ? findSats(cat.sats, input.value, phone ? 6 : 9) : [];
    // the famous three also answer to their everyday names
    const f = FAMOUS.find((x) => input.value.trim().length > 1 && x.name.toLowerCase().startsWith(input.value.trim().toLowerCase()));
    const fs = f && cat?.sats.find((s) => s.norad === f.id);
    if (fs) hits = [fs, ...hits.filter((h) => h !== fs)];
    at = 0;
    list.hidden = !input.value.trim();
    list.innerHTML = hits.length ? hits.map((s, k) => `<li role="option" aria-selected="${k === 0}" data-hit="${k}"><b>${esc(niceName(s))}</b><span>${s.orbit}</span></li>`).join("") : `<li class="none">No satellite with that name or number</li>`;
  };
  const take = (k: number) => { const s = hits[k]; if (!s) return; input.value = ""; list.hidden = true; input.blur(); pickNorad(s.norad); };
  input.addEventListener("input", showHits);
  input.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.key === "Enter") take(at);
    else if (e.key === "Escape") { input.value = ""; list.hidden = true; input.blur(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); at = Math.max(0, Math.min(hits.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)));
      [...list.children].forEach((c, k) => c.setAttribute("aria-selected", String(k === at)));
    }
  });

  // -------------------------------------------------- time
  const setSpeed = (v: number) => {
    speed = v || speed;
    if (scene) scene.speed = v;
    const b = q("[data-pause]");
    b.textContent = v ? "❚❚" : "▶"; b.setAttribute("aria-label", v ? "Pause time" : "Start time");
    for (const x of host.querySelectorAll<HTMLElement>("[data-speed]")) x.setAttribute("aria-pressed", String(Number(x.dataset.speed) === speed));
  };
  const clock = () => {
    if (!scene) return;
    const d = new Date(scene.time);
    const s = d.toLocaleString(dateLocale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: scene.speed === 1 || scene.speed === 0 ? "2-digit" : undefined });
    if (s !== lastClock) { q("[data-clock]").textContent = lastClock = s; q('[data-speed="1"]').setAttribute("aria-pressed", String(scene.speed === 1 && Math.abs(scene.time - Date.now()) < 60e3)); }
    const t = performance.now();
    if (mark && scene.selected >= 0) scene.at(scene.selected, mark.at);
    if (home) { const p = o.place(), g = gstime(d), la = (p.lat * Math.PI) / 180, lo = (p.lon * Math.PI) / 180 + g; toScene(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la), home.at).multiplyScalar(1.004); }
    if (t - lastCard > 250) { lastCard = t; live(); }
    if (above && t - lastAbove > (scene.speed > 1 ? 400 : 3000)) applyFilter();
  };

  const onClick = (e: Event) => {
    const t = e.target as HTMLElement, hit = (s: string) => t.closest<HTMLElement>(s);
    const side = t.closest<HTMLElement>("[data-side]");
    if (side) { const on = q(".sat-side").classList.toggle("open"); side.setAttribute("aria-expanded", String(on)); side.textContent = on ? "Show less" : "Show more"; return; }
    let b: HTMLElement | null;
    if (hit("[data-close]")) return close();
    if (hit("[data-retry]")) return void load();
    if (hit("[data-card-close]")) return choose(-1);
    if ((b = hit("[data-orbit]"))) return setOrbit(b.dataset.orbit as Orbit);
    if ((b = hit("[data-sat]"))) { if (!pickNorad(Number(b.dataset.sat)) && cat) q("[data-about]").textContent = `${b.textContent} is not in today's list.`; return; }
    if ((b = hit("[data-hit]"))) return take(Number(b.dataset.hit));
    if ((b = hit("[data-cat]"))) {
      const c = b.dataset.cat as SatCategory;
      if (off.has(c)) off.delete(c); else off.add(c);
      b.setAttribute("aria-pressed", String(!off.has(c)));
      return applyFilter();
    }
    if ((b = hit("[data-above]"))) {
      above = !above; b.setAttribute("aria-pressed", String(above));
      q("[data-about]").textContent = above ? `Only satellites that are above the horizon at ${o.place().name} at this moment.` : ORBITS.find((x) => x.id === orbit)!.about;
      choose(-1); applyFilter();
      if (above && home && scene) scene.stage.flyTo(home.at.clone().normalize().multiplyScalar(scene.stage.fit(4)));
      return;
    }
    if (hit("[data-follow]") && scene) {
      scene.setRide(!scene.following);
      b = hit("[data-follow]")!; b.setAttribute("aria-pressed", String(scene.following)); b.textContent = scene.following ? "Stop riding" : "Ride along";
      if (scene.following) o.did?.("ride");
      host.classList.toggle("riding", scene.following);
      frameUp();
      return;
    }
    if ((b = hit("[data-speed]"))) { const v = Number(b.dataset.speed); setSpeed(v); if (v === 1 && scene && Math.abs(scene.time - Date.now()) > 5e3) scene.setTime(Date.now()); return; }
    if (hit("[data-pause]") && scene) return setSpeed(scene.speed ? 0 : speed);
    if (!hit(".sat-search")) list.hidden = true;
  };
  host.addEventListener("click", onClick);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); if (scene && scene.selected >= 0) choose(-1); else close(); }
    if (e.key === " " && (e.target as HTMLElement).tagName !== "BUTTON" && scene) { e.preventDefault(); setSpeed(scene.speed ? 0 : speed); }
  };
  addEventListener("keydown", onKey, true);

  async function load(): Promise<void> {
    q("[data-sub]").textContent = "Loading the satellites…";
    try {
      const r = await fetch(`${o.data}/satellites.json`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      cat = parseCatalog(await r.json());
    } catch {
      return fail(navigator.onLine === false ? "You are offline, and the satellite list has not been saved yet." : "The satellite list could not be loaded.");
    }
    if (closed || !scene) return;
    scene.setSats(cat.sats);
    for (const x of ORBITS) q(`[data-n="${x.id}"]`).textContent = int(x.id === "ALL" ? cat.sats.length : cat.sats.filter((s) => s.orbit === x.id).length);
    const count = new Map<SatCategory, number>();
    for (const s of cat.sats) count.set(s.cat, (count.get(s.cat) ?? 0) + 1);
    q("[data-legend]").innerHTML = (Object.keys(CATEGORY) as SatCategory[]).filter((c) => count.get(c)).map((c) =>
      `<button data-cat="${c}" aria-pressed="true"><i style="background:${CATEGORY[c].colour}"></i>${CATEGORY[c].label}<span>${int(count.get(c)!)}</span></button>`).join("");
    q("[data-about]").textContent = ORBITS.find((x) => x.id === orbit)!.about;
    applyFilter();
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
    host.innerHTML = "";
    host.classList.remove("ready", "has-card", "riding");
    o.onClose();
  }

  try {
    const cv = q<HTMLCanvasElement>("canvas");
    scene = new SatScene(cv, host, q(".sat-tags"), o.textures, phone);
    if (o.backdrop) scene.stage.setBackdrop(o.backdrop);
    frameUp(true);
    resized.observe(host);
    scene.startOver(o.place().lat, o.place().lon);
    home = scene.tag(o.place().name, toScene(1, 0, 0), "sat-tag home", 0.999);
    scene.onTime = clock;
    onTap(cv, (x, y) => { list.hidden = true; const i = scene!.pick(x, y, phone ? 26 : 18); if (i >= 0) choose(i, false); else choose(-1); });
    scene.stage.start();
    void load();
  } catch (e) {
    console.warn("satellites", e);
    fail("This device can't show 3D graphics right now.", false);
  }
  return {
    close,
    get scene() { return scene; },
    pick: pickNorad,
    state: () => ({ ready: host.classList.contains("ready"), total: cat?.sats.length ?? 0, visible: scene?.visible ?? 0, orbit, above, selected: scene && scene.selected >= 0 ? scene.sats[scene.selected].name : null, time: scene?.time ?? 0, speed: scene?.speed ?? 0, following: scene?.following ?? false }),
  };
}
