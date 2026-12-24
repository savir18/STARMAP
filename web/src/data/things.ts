// Everything on the site that search can open besides what is in the sky: views, tours, lessons, games, tools and settings.
// `go` says what picking it does; the app reads it (see `goThing` in app.ts).
export type ThingKind = "view" | "tour" | "lesson" | "game" | "tool" | "page" | "setting" | "film" | "place" | "badge";
export interface Thing { label: string; kind: ThingKind; words: string; go: string }
export const KIND_NOTE: Record<ThingKind, string> = { view: "view", tour: "guided tour", lesson: "lesson", game: "game", tool: "tool", page: "page", setting: "setting", film: "film", place: "place", badge: "badge" };

const t = (kind: ThingKind, label: string, go: string, words = ""): Thing => ({ kind, label, go, words });
export const THINGS: Thing[] = [
  t("view", "Sky map", "view:map", "whole sky chart atlas home"),
  t("view", "Planetarium", "view:planetarium", "dome stars constellations"),
  t("view", "Tonight's sky", "view:horizon", "tonight now horizon sky above me visible"),
  t("view", "Nearby stars in 3D", "view:space", "3d neighbourhood space fly galaxy"),
  t("view", "Objects in 3D", "view:objects", "models famous nebula galaxy black hole gallery"),
  t("tool", "What's up tonight?", "tonight", "planets visible tonight see moon rise set"),
  t("tool", "Use my location", "gps", "gps where am i place position compass"),
  t("tool", "Point your phone at the sky", "game:point", "compass gps identify what star is that ar augmented"),
  t("tool", "Virtual reality", "vr", "vr headset cardboard quest goggles glasses"),
  t("tool", "Time travel", "panel:time", "past future years precession proper motion"),
  t("tool", "Find stars by brightness, distance and colour", "finder", "filter search stars type motion"),
  t("tool", "Place, date and time", "panel:place", "city clock date location"),
  t("tool", "Your birthday star", "game:birthday", "born age light"),
  t("tool", "The Moon tonight", "game:moon", "phase full new crescent calendar"),
  t("tool", "Make a constellation", "game:maker", "draw your own figure share"),
  t("tool", "Hologram", "game:hologram", "pyramid plastic projector pepper ghost"),
  t("tool", "Take it offline", "game:offline", "download install app no internet"),
  t("tool", "Constellations in depth", "game:depth", "side distance 3d constellation"),
  t("tool", "You on other worlds", "game:worlds", "weight age gravity planet"),
  t("tool", "Listen to the sky", "game:listen", "sound music notes"),
  t("tool", "Scale of the universe", "game:scale", "size compare zoom big small observable"),
  t("tool", "Save this view as a 4K picture", "shot", "screenshot wallpaper download image"),
  t("page", "Satellites around Earth", "page:satellites", "iss international space station starlink gps hubble leo geo orbit isro"),
  t("page", "Planets of other stars", "page:planets", "exoplanets trappist kepler systems solar system"),
  t("page", "Space news and launches", "page:news", "rocket launch headlines spacex isro nasa"),
  t("page", "Films", "page:films", "video movie simulation 4k download wallpaper"),
  t("page", "Space calendar", "game:calendar", "eclipse events dates conjunction planets"),
  t("page", "Meteor showers", "game:meteors", "shooting stars geminids perseids quadrantids leonids"),
  t("page", "Discover", "hub:discover"), t("page", "Learn", "hub:learn", "tours lessons school teach"), t("page", "Games", "hub:games", "play quiz"),
  t("page", "Badges and profile", "hub:badges", "medals logbook achievements account sign in login"),
  t("page", "For teachers", "game:teach", "lesson plan worksheet class projector school"),
  t("page", "Title page", "intro", "home start about front credits who made"),
  t("game", "Daily challenge", "game:daily", "quiz today questions"),
  t("game", "Star hunt", "game:hunt", "find star"),
  t("game", "Constellation quiz", "game:con", "name the constellation"),
  t("game", "Higher or lower", "game:compare", "which star is"),
  t("game", "Light time machine", "game:light", "when light left"),
  t("setting", "Constellation lines", "toggle:showLines", "show hide figures"),
  t("setting", "Star names", "toggle:showNames", "labels show hide"),
  t("setting", "Galaxies, clusters and nebulae", "toggle:showDso", "deep sky messier show hide"),
  t("setting", "Black holes and planets found by Gaia", "toggle:showGaia", "show hide markers"),
  t("setting", "Grid and celestial lines", "toggle:showGrid", "equator ecliptic coordinates show hide"),
  t("setting", "Red light", "toggle:red", "night vision mode dark"),
  t("setting", "4K quality", "toggle:uhd", "resolution sharp graphics"),
  t("setting", "Layers", "panel:layers", "show hide settings options language"),
  t("setting", "Language", "panel:layers", "hindi bengali tamil telugu spanish french german portuguese translate"),
  t("setting", "Help and shortcuts", "help", "keys keyboard how to"),
];

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’*?.,]/g, "").replace(/\s+/g, " ").trim();
/** How well a query fits: 0 the same, up to 5 only mentioned; null when it doesn't. Every word typed has to be found. */
export function fits(query: string, label: string, words = "", other = ""): number | null {
  const q = fold(query);
  if (q.length < 2) return null;
  for (const l of other && other !== label ? [fold(label), fold(other)] : [fold(label)]) {
    if (l === q) return 0;
    if (l.startsWith(q)) return 1;
    if (l.split(" ").some((w) => w.startsWith(q))) return 2;
  }
  if (fold(words).split(" ").includes(q)) return 1.4; // "iss", "headset": a word people use for it
  const all = `${fold(label)} ${fold(other)} ${fold(words)}`.split(" "), parts = q.split(" ").filter((p) => !["the", "a", "of", "to", "in", "my", "show", "open"].includes(p));
  if (!parts.length || !parts.every((p) => all.some((w) => (p.length < 3 ? w === p : w.startsWith(p))))) return null;
  return parts.length > 1 ? 2.5 : 3.5;
}

const KEY = "starmap.recent";
export function recentSearches(): string[] {
  try { const l = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(l) ? l.filter((x) => typeof x === "string" && x.length < 80).slice(0, 5) : []; } catch { return []; }
}
export function rememberSearch(label: string): void {
  const s = label.trim(); if (!s || s.length > 79) return;
  try { localStorage.setItem(KEY, JSON.stringify([s, ...recentSearches().filter((x) => x !== s)].slice(0, 5))); } catch { /* private mode */ }
}
export function forgetSearches(): void { try { localStorage.removeItem(KEY); } catch { /* private mode */ } }
