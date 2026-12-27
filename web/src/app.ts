import { pixelRatio, setUhd, UHD } from "./render/quality";
import "@fontsource/dm-mono/400.css";
import "@fontsource/dm-mono/500.css";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/unbounded/index.css";
import { Cursor } from "./ui/cursor";
import { formatDec, formatRa } from "./ui/format";
import { Veil } from "./ui/veil";
import { browserHost, type Step, Trail } from "./ui/trail";
import { Intro, introSkipped, shouldShowIntro, thousands, type IntroAction } from "./ui/intro";
import { Body as AeBody, Illumination, SiderealTime } from "astronomy-engine";
import { deeperBand, isPreview, loadCatalog, loadManifest, type Catalog, type Manifest } from "./data/catalog";
import { SkyIndex } from "./data/index";
import { TileSet, type TileEntry } from "./data/tiles";
import { decodeBase64Band, parseBand } from "./data/catalog";
import { parseNames, search, starLabel, type NameEntry } from "./data/search";
import { altAz, skyToHorizonMatrix } from "./astro/time";
import { solarSystem, type SolarBody } from "./astro/planets";
import { propagate } from "./astro/motion";
import { DEG, angSepDeg, radecToVec, vecToRadec, type Vec3 } from "./astro/vec";
import { landHeight } from "./render/land";
import { HORIZON_ALT, HORIZON_FOV, Camera, type Pad, type ViewMode } from "./render/camera";
import { StarRenderer } from "./render/gl";
import { limitingMag } from "./render/limits";
import { Overlay, type ConstellationFigure } from "./render/overlay";
import { Flight, SpaceCamera, SpaceRenderer, parseNear, type NearStars } from "./render/space";
import { drawSpaceOverlay, pickNear } from "./render/space-overlay";
import { buildDepth, depthCaption, missingNote, drawDepth, earthView, sideView, type Depth, type View as DepthView } from "./render/depth";
import { bodyHtml, detailsHtml, dsoHtml, helpHtml, nearHtml, tonightHtml } from "./ui/panel";
import { hashForView, objectFromHash, viewFromHash } from "./ui/hash";
import { Finder } from "./ui/finder";
import { animate, describeStar, type Depiction } from "./ui/depict";
import { fetchWiki, wikiCandidates } from "./data/wiki";
import { insideBusy, insideOpen, openArticle } from "./ui/inside";
import { openPrivacy, PRIVACY_HASH } from "./account/privacy";
import { spectralClass, starFacts } from "./data/query";
import { temperatureFromBpRp } from "./ui/format";
import { MAX_YEARS, TimeTravel } from "./astro/timetravel";
import { parseDso, type DeepSky } from "./data/dso";
import { bayerKey, bayerOf, constellationSpan, fold, gaiaIdFromQuery, gaiaIdPosition, parseDeepSky, prepareDeepSky, searchConstellations, searchDeepSky, type Constellation } from "./data/find";
import { easeInOut, Glide, Slew, prefersReducedMotion } from "./render/motion";
import { drawHR } from "./ui/learn";
import { SearchBox, type Found, type SearchDeps } from "./ui/searchbox";
import { KIND_NOTE, THINGS, fits, type Thing } from "./data/things";
import { showStars } from "./ui/repo";
import { gps, gpsState, heading, keepSpot, savedSpot, spotName } from "./ui/where";
import { TourStage, stageModel } from "./ui/tourstage";
import { LESSONS, TOURS, TourPlayer, type Check, type Tour } from "./ui/tour";
import { EQ_TO_GAL, lookAt, mat3MulVec } from "./astro/galactic";
import { birthdayStars, decodeFigure, encodeFigure, spawnStreak, upcomingShowers, type MyFigure, type Shower, type Streak } from "./ui/fun";
import { medalSvg } from "./ui/badges";
import { LESSON_PLANS, worksheetHtml, type LessonPlan } from "./ui/teach";
import { startPointer } from "./fx/pointer";
import { paintTextures } from "./fx/texture";
import { dateLocale, savedLang, startI18n, translateNow } from "./i18n/i18n";
import { setupAccount } from "./account/panel";
import { setupOffline } from "./ui/offline-panel";
import { Pages, pageFromHash, type PageName } from "./ui/pages";
import { CARD_ICONS, HUB_TABS, hubFromHash, type HubTab } from "./ui/hub";
import { constellationPage, objectPage } from "./data/guide";
import { noteAsked, timeToAsk, wasAsked } from "./ui/ask";
import { figureShape, shareCard, type ShareCard } from "./ui/sharecard";
import { describeLength, drawScale, loadScalePictures, STOPS as SCALE_STOPS, tAt, viewAt } from "./ui/scale";
import { icsFor, skyEvents, type SkyEvent } from "./astro/calendar";
import { Ambience, Narrator, phrases, saveVoiceSettings, type Phrase } from "./ui/voice";
import { drawButton, drawCard, eyeLayout, gazeMenu, HeadTracker, loadVrSettings, MENU_BELOW, saveVrSettings, viewFromLook, VIEWERS, LENS_NAMES, LensWarp, type MenuItem } from "./ui/phonevr";
import { VrGuide, type GuideStop } from "./ui/vrguide";
import { BADGE_GROUPS, type Badge, badgeState, BADGES, bestStreak, COLLECTOR, compareQuestion, constellationQuestion, dailyQuestions, daySeed, lightQuestion, Logbook, nextBadge, QuizRun, seeded, type CompareKind, type Fig, type Question, type StarFacts } from "./ui/games";
import { EVENTS } from "./ui/learn";
import { StarHunt, quizPool } from "./ui/quiz";
import { freshScene, Gallery, sceneFor } from "./ui/gallery";
import { dsoScene, FAMOUS, findByBody, findByDso, findByHip, starScene, type Famous } from "./data/objects";
import { ModelViewer, webgl2Available } from "./render/model3d";
import type { Scene } from "./render/scene";
import { foldable, viewMenu } from "./ui/phone";
import { Locator, facing, galacticDirection, nearestConstellation } from "./ui/locator";
import { mollweide, mollweideInverse } from "./astro/projections";
import { GaiaExtras, type Marker } from "./data/gaia-extras";
import { blackHoleBinary, planetSystem } from "./data/objects";
import { blackHoleHtml, planetHtml } from "./ui/panel";
import { radiusSun } from "./ui/depict";
import { alsoKnown, nearest } from "./data/suggest";
import { firstDark, phaseName, tonight } from "./astro/tonight";
import { moonAt } from "./astro/moon";
import { moonPanel, worldsPanel, type MoonView } from "./ui/extras";
import { compose, noteColour, play, type Playing, type SkyStar } from "./ui/listen";

const DATA = "./data";
const ARRIVED = location.hash; // read before anything tidies the address
let trail: Trail | null = null; // where the visitor is, in the browser's history (see "where the visitor is" near the end)
const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

type View = ViewMode | "space" | "objects";
interface Settings { view: View; showDso: boolean; showLines: boolean; showNames: boolean; showGrid: boolean; showGaia: boolean; galactic: boolean; red: boolean; uhd: boolean; city: string }
const DEFAULTS: Settings = { view: "map", showDso: true, showLines: true, showNames: true, showGrid: false, showGaia: true, galactic: false, red: false, uhd: false, city: "12.9165,79.1325" };

/** Takes from what was saved only what still makes sense: an old version, or another page on this address, may have left anything there. */
function mergeSettings(base: Settings, saved: unknown): Settings {
  const out = { ...base } as Record<string, unknown>, j = (saved ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(base)) if (typeof j[k] === typeof out[k]) out[k] = j[k];
  if (!["map", "planetarium", "horizon", "space", "objects"].includes(out.view as string)) out.view = base.view;
  return out as unknown as Settings;
}
function loadSettings(): Settings {
  // On a phone the all-sky map is tiny, so start in the planetarium.
  const base = { ...DEFAULTS, view: (innerWidth < 720 ? "planetarium" : "map") as View };
  try { return mergeSettings(base, JSON.parse(localStorage.getItem("starmap.settings") ?? "{}")); } catch { return base; }
}
function saveSettings(s: Settings): void {
  try { localStorage.setItem("starmap.settings", JSON.stringify(s)); } catch { /* private mode: ignore */ }
}

const settings = loadSettings();
setUhd(settings.uhd);
const glCanvas = $<HTMLCanvasElement>("#gl");
const ovCanvas = $<HTMLCanvasElement>("#overlay");
const status = $<HTMLDivElement>("#status");

const spot0 = settings.city === "geo" ? savedSpot() : null;
if (settings.city === "geo" && !spot0) settings.city = DEFAULTS.city;
const [lat0, lon0] = spot0 ? [spot0.lat, spot0.lon] : settings.city.split(",").map(Number);
const cam = new Camera(innerWidth, innerHeight, { latDeg: lat0 || 12.9165, lonDeg: lon0 || 79.1325, date: new Date() });
let renderer!: StarRenderer;
let space!: SpaceRenderer;
const spaceCam = new SpaceCamera(innerWidth, innerHeight);
let near: NearStars | null = null;

let nearSelected = -1;
let flight: { f: Flight; start: number; to: number } | null = null;
let atStar = -1;          // the star the 3D camera has flown to (-1 = the Sun)
let warp = 0;
let hasGl = true;
function makeRenderers(): void {
  renderer = new StarRenderer(glCanvas);
  space = new SpaceRenderer(renderer.gl);
  space.tex = () => renderer.milkyWay;
}
try { makeRenderers(); } catch {
  hasGl = false;
  status.textContent = "Your browser doesn't support WebGL2, which Starloom needs to draw the stars. Try a recent Chrome, Edge, Firefox or Safari.";
}
const overlay = new Overlay(ovCanvas);
overlay.onPicture = () => { dirty = true; };

// A browser may take the map's WebGL context away: too many 3D canvases, low memory, or a phone that slept.
// Everything on the graphics card is gone then, so when it comes back all of it is built again.
let milkyWay: Parameters<StarRenderer["setMilkyWay"]>[0] | null = null;
let gaiaSky: ImageBitmap | null = null; // the same in colour, from all 1.8 billion Gaia stars
async function loadGaiaSky(): Promise<void> {
  const big = renderer.maxTexture >= 4096 && Math.max(innerWidth, innerHeight) * Math.min(2, devicePixelRatio || 1) > 1500;
  const r = await fetch(`./sky/milkyway-${big ? "4k" : "2k"}.webp`);
  if (!r.ok) return;
  gaiaSky = await createImageBitmap(await r.blob());
  renderer.setGaiaSky(gaiaSky);
  dirty = true;
}
let glLost = false;
glCanvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault(); // asks the browser to give it back
  glLost = true;
  setTimeout(() => { if (glLost && document.visibilityState === "visible") offerReload(); }, 3000);
});
glCanvas.addEventListener("webglcontextrestored", () => {
  try {
    makeRenderers();
    if (cat) renderer.setCatalog(cat);
    if (milkyWay) renderer.setMilkyWay(milkyWay);
    if (gaiaSky) renderer.setGaiaSky(gaiaSky);
    for (const [k, t] of loadedTiles) renderer.setChunk(k, t.cat);
    if (near) space.setStars(near);
    farSet = 0;
    glLost = false;
    status.textContent = "";
    dirty = true;
  } catch { offerReload(); }
});
document.addEventListener("visibilitychange", () => { if (glLost && document.visibilityState === "visible") setTimeout(() => { if (glLost) offerReload(); }, 2000); });
function offerReload(): void {
  status.innerHTML = `<p>The sky stopped drawing.</p><button class="status-btn">Bring it back</button>`;
  status.querySelector("button")!.addEventListener("click", () => location.reload());
}

let cat: Catalog | null = null;
let manifest: Manifest | null = null;
let namesJson: unknown = [];
let upgrading = false;
let markDataReady: () => void = () => {};
const dataReady = new Promise<void>((r) => { markDataReady = r; });
let index: SkyIndex | null = null;
let names: NameEntry[] = [];
let constellations: ConstellationFigure[] = [];
let selected = -1;                                  // index into the base catalogue
let selTile: { cat: Catalog; i: number } | null = null;
type VrStop = GuideStop & { ra: number; dec: number; picture: string | null; figure: string | null };
let vr: { risen: { title: string; at: number } | null; prev: { view: View; fov: number; names: boolean; lines: boolean }; tour: VrGuide<VrStop> | null; started: number; menu: { lon: number; on: string | null; since: number } | null; wake: { release: () => Promise<void> } | null;
  gaze: { key: string; since: number } | null; locked: { key: string; title: string; lines: string[]; at: Vec3 } | null; lostAt: number } | null = null;
let maker: { lines: [number, number][][]; lifted: boolean } | null = null;   // making your own constellation
let shown: MyFigure | null = null;      // a home-made constellation on the map (yours or a shared link)
let meteors: { shower: Shower; streaks: Streak[]; last: number } | null = null; // a meteor shower being watched
let pointing: { prev: View; fov: number } | null = null; // "point your phone at the sky"
let litConst: string | null = null;   // a constellation picked from search, drawn highlighted
let litVia = "";                      // ...and the star pattern the search named, e.g. "Big Dipper"   // or a star from a sky tile
interface LoadedTile { cat: Catalog; index: SkyIndex | null; entry: TileEntry }
let tileSet: TileSet | null = null;
const loadedTiles = new Map<string, LoadedTile>();
const loadingTiles = new Set<string>();
const TILE_BUDGET = innerWidth < 720 ? 600_000 : 1_500_000;
const tt = new TimeTravel();   // time-travel slider and playback
let lastFrame = performance.now();
let followNow = true;     // horizon clock follows real time
let evening = false;      // ...or was set to nightfall, because Tonight was opened by day
let dirty = true;
let bodies: SolarBody[] = [];
let bodiesFor = "";
let selectedBody = "";   // name of a selected Sun/Moon/planet
let tonightShown = "";   // HTML of the "What's up tonight?" panel while it is open
let helpShown = false;
let dso: DeepSky[] = [];
let selectedDso = "";
let gaia: GaiaExtras | null = null;   // black holes, planets and bright-star measurements from Gaia DR4
let selectedMark = "";                // "bh:<name>" or "planet:<name>"
let marksCache: { all: Marker[]; few: Marker[] } = { all: [], few: [] };
const visibleMarks = (): Marker[] => (!settings.showGaia || !gaia || (cam.effectiveFieldDeg() > 85 && !selectedMark) ? [] : cam.effectiveFieldDeg() < 40 ? marksCache.all : marksCache.few);

function updateBodies(): void {
  const key = `${cam.observer.date.getTime()}|${cam.observer.latDeg}|${cam.observer.lonDeg}`;
  if (key !== bodiesFor) { bodies = solarSystem(cam.observer); bodiesFor = key; }
}

function currentYear(d: Date): number {
  const start = Date.UTC(d.getUTCFullYear(), 0, 1), end = Date.UTC(d.getUTCFullYear() + 1, 0, 1);
  return d.getUTCFullYear() + (d.getTime() - start) / (end - start);
}
/** Years from the catalogue epoch to what is on screen. */
const selRef = (): { cat: Catalog; i: number } | null => (selected >= 0 && cat ? { cat, i: selected } : selTile);
/** Faintest magnitude available: the deepest tile level, or the base catalogue. */
const deepestMag = () => Math.max(cat?.gmax ?? 0, ...(tileSet?.levels.map((l) => l.gmax) ?? []));
const yearsOffset = () => (cat ? currentYear(cam.observer.date) - cat.refEpoch : 0) + tt.years;


let ready = false; // true once everything below has been set up
function resize(): void {
  const dpr = pixelRatio();
  const w = vr ? Math.round(innerWidth / 2) : innerWidth; // phone VR draws one eye, then shows it twice
  for (const c of [glCanvas, ovCanvas]) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(innerHeight * dpr);
  }
  if (vr) { vrCanvas.width = Math.round(innerWidth * dpr); vrCanvas.height = Math.round(innerHeight * dpr); }
  cam.resize(w, innerHeight);
  if (ready) fitPad(true);
  spaceCam.resize(innerWidth, innerHeight);
  dirty = true;
}

/** How bright the stars are: washed out by daylight and twilight. */
function twilight(): number {
  if (vr || cam.mode !== "horizon") return 1; // VR is a planetarium: always night
  const s = bodies[0];
  const alt = s ? altAz(radecToVec(s.ra, s.dec), cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date).alt : -90;
  const t = Math.max(0, Math.min(1, (alt + 18) / 18)); // 0 = full night, 1 = sunrise
  return alt > 0 ? Math.max(0.03, 0.25 * (1 - Math.min(1, alt / 10))) : 1 - 0.75 * t * t;
}

/** Tonight's air and land: where the Sun and Moon stand, and the time for the twinkling. */
let twinkles = !prefersReducedMotion();
function airNow(now: number): { sun: number[]; moon: number[]; moonLit: number; time: number; land: number } | undefined {
  if (cam.mode !== "horizon") return undefined;
  const base = cam.base(), at = (b: SolarBody | undefined) => (b ? mat3MulVec(base, radecToVec(b.ra, b.dec)) : [0, 0, -1]);
  const moon = bodies.find((b) => b.name === "Moon");
  if (vr) return { sun: [0, 0, -1], moon: [0, 0, -1], moonLit: 0, time: now / 1000, land: 0.6 }; // a planetarium: always night, and you can see through the ground
  return { sun: at(bodies[0]), moon: at(moon), moonLit: moon?.phase ?? 0, time: twinkles ? (now / 1000) % 3600 : 0, land: 1 };
}
let slowDraws = 0;
let lastSky: { opts: Parameters<StarRenderer["draw"]>[1]; at: number } | null = null;

/** Swap in a deeper catalogue, keeping the selection and name links. */
function useCatalog(next: Catalog): void {
  const keepId = cat && selected >= 0 ? cat.ids[selected] : null;
  cat = next;
  renderer.setCatalog(cat);
  index = new SkyIndex(cat.ra, cat.dec);
  names = parseNames(namesJson, cat);
  if (intro.open) intro.bootCount(cat.count);
  for (const f of constellations) {
    f.stars = f.lines.map((seg) => seg.map(([ra, dec]) => index!.nearest(ra, dec, 0.3, (i) => cat!.g[i] < 7)));
  }
  if (keepId !== null) selected = cat.ids.indexOf(keepId);
  dirty = true;
}

function maybeLoadDeeper(): void {
  if (upgrading || !cat || !manifest || cam.fieldDeg() > 40) return;
  const band = deeperBand(manifest, cat.gmax);
  if (!band) return;
  upgrading = true;
  loadCatalog(DATA, band.gmax, manifest)
    .then(useCatalog)
    .catch(() => { /* stay on the current band */ })
    .finally(() => { upgrading = false; });
}

/** Screen areas covered by controls, so labels can keep clear of them. */
let rectCache: { at: number; rects: { x: number; y: number; w: number; h: number }[] } = { at: -1e9, rects: [] };
let shooting = false;
/** The sky (or the nearby stars) as it is now, drawn again at 3840 × 2160, or 2160 × 3840 on an upright screen. */
async function skyPicture(): Promise<void> {
  const tall = innerHeight > innerWidth, w = tall ? 1080 : 1920, h = tall ? 1920 : 1080, k = UHD / 1920;
  const out = document.createElement("canvas"); out.width = w * k; out.height = h * k;
  await Promise.all([document.fonts.load("20px 'Unbounded Variable'"), document.fonts.load("20px 'DM Mono'")]);
  shooting = true;
  try {
    for (const c of [glCanvas, ovCanvas]) { c.width = w * k; c.height = h * k; }
    cam.resize(w, h); cam.pad = { l: 0, r: 0, t: 0, b: 0 }; spaceCam.resize(w, h); dirty = true;
    paint(performance.now());
    const x = out.getContext("2d")!;
    x.drawImage(glCanvas, 0, 0); x.drawImage(ovCanvas, 0, 0);
    x.scale(k, k); x.textBaseline = "alphabetic"; x.shadowColor = "rgba(2,4,10,.9)"; x.shadowBlur = 8;
    x.fillStyle = "#ecf3f7"; x.font = "20px 'Unbounded Variable', sans-serif"; x.fillText("STARLOOM", 36, h - 34);
    x.textAlign = "right"; x.fillStyle = "#9fb3c0"; x.font = "15px 'DM Mono', monospace"; x.fillText("Data: ESA/Gaia/DPAC", w - 36, h - 34);
  } finally { shooting = false; resize(); }
  const m = await import("./ui/uhd");
  m.save(await m.toBlob(out), m.fileName(settings.view === "space" ? "nearby stars" : "sky", "png"));
}
$<HTMLButtonElement>("#sky-shot").addEventListener("click", () => { showToastText("Making your picture…"); void skyPicture().then(() => showToastText("Picture saved to your downloads."), () => showToastText("Couldn't make the picture on this device.")); });

function uiRects(): { x: number; y: number; w: number; h: number }[] {
  // measuring the page forces layout, so do it at most a few times a second
  if (shooting) return [];
  const now = performance.now();
  if (now - rectCache.at < 150) return rectCache.rects;
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (const sel of [".topbar .brand", ".topbar .search", "#find", ".place-chips", ".rail", "#view-btn", ".rail .tools", ".pop:not([hidden])", ".finder", "#details", "#banner", "#space-hint", "#space-hud", "#tourcard:not([hidden])", "#huntcard:not([hidden])", "#locator"]) {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el || el.hidden || el.offsetParent === null) continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.height) out.push({ x: r.left - 4, y: r.top - 4, w: r.width + 8, h: r.height + 8 });
  }
  rectCache = { at: now, rects: out };
  return out;
}

function frame(): void {
  const now = performance.now();
  const dtMs = Math.min(64, now - lastFrame);
  if (tt.tick((now - lastFrame) / 1000)) { syncTravelUi(); dirty = true; }
  lastFrame = now;
  if (vr || pointing) { stepPad(1e4); vrHead(); } else stepMotion(now, dtMs);
  // on a tour: keep the spotlight on the stop, and push in very slowly while holding on it
  if (tours.tour) {
    if (tourLook && (tourLook.turning || tourLook.path) && !stage.shown) dirty = true; // lines that draw themselves, stars that turn
    if (tours.playing && !slew && !stage.shown && !prefersReducedMotion() && (settings.view === "planetarium" || settings.view === "horizon") && cam.fovDeg > 6) {
      cam.fovDeg *= 1 - dtMs * 0.000014; dirty = true;
    }
    placeSpotlight();
  }
  if (followNow && cam.mode === "horizon") {
    const now = new Date();
    if (Math.abs(now.getTime() - cam.observer.date.getTime()) > 30000) { cam.observer.date = now; syncWhen(); dirty = true; }
  }
  if (flight) {
    const st = flight.f.at((now - flight.start) / 1000);
    spaceCam.target = st.target;
    spaceCam.dist = st.dist;
    spaceCam.fovy = 55 + 25 * st.warp;
    warp = st.warp;
    dirty = true;
    if (st.done) { atStar = flight.to; flight = null; warp = 0; spaceCam.fovy = 55; updateHud(); renderDetails(); }
  }
  if (glLost || holo) { requestAnimationFrame(frame); return; }
  if (settings.view === "space") stepSpace(now, dtMs);
  if (settings.view === "objects") { requestAnimationFrame(frame); return; }
  paint(now);
  requestAnimationFrame(frame);
}

/** Draws what has changed onto the two canvases. */
function paint(now: number): void {
  if (dirty && settings.view === "space") {
    const dpr = glCanvas.width / Math.max(1, innerWidth);
    space.draw(spaceCam, dpr, settings.red, 7.5, !depth);
    const ctx = ovCanvas.getContext("2d")!;
    if (depth) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      drawDepth(ctx, spaceCam, depth.d, settings.red, depth.side, document.body.classList.contains("presenter") ? 1.6 : 1);
      if (depth.side > 0.02) { const s = spaceCam.project([0, 0, 0]); if (s) {
        ctx.globalAlpha = depth.side; ctx.fillStyle = settings.red ? "rgba(255,80,80,1)" : "#ffd36a";
        ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, 2 * Math.PI); ctx.fill(); ctx.font = "600 13px 'Geist Variable', system-ui, sans-serif"; ctx.fillText("Sun and Earth", s.x + 10, s.y + 4); ctx.globalAlpha = 1; } }
    } else drawSpaceOverlay(ctx, spaceCam, near, (i) => (settings.showNames ? nearName(i) : null), nearSelected, settings.red, dpr, uiRects(), warp);
    updateLocator();
    dirty = false;
  } else if (dirty && cat) {
    if (tileSet) updateTiles(); else maybeLoadDeeper();
    updateBodies();
    const limit = limitingMag(cam.effectiveFieldDeg(), deepestMag());
    lastSky = { opts: { limitMag: limit, years: yearsOffset(), dim: twilight(), red: settings.red, air: airNow(now) }, at: now };
    renderer.draw(cam, lastSky.opts);
    overlay.labelScale = document.body.classList.contains("presenter") ? overlay.labelScale : tourLook ? 1.25 : 1;
    overlay.draw(cam, {
      cat, names, constellations, years: yearsOffset(), selectedRef: selRef(), limitMag: limit,
      showGrid: settings.showGrid, showLines: settings.showLines, showNames: settings.showNames,
      showConstNames: settings.showLines && cam.fieldDeg() > 25 && !focusConst && !tourLook, red: settings.red, focusConst: focusConst ?? tourLook?.figure ?? vr?.tour?.stop?.figure ?? litConst,
      cast: tourLook?.cast ?? null,
      guide: tourLook && (tourLook.path || tourLook.turning) ? { path: tourLook.path ?? undefined, grown: Math.max(0, (now - tourLook.since - 2000) / 2600), turn: tourLook.turning ? Math.min(70, Math.max(0, (now - tourLook.since - 2000) / 110)) : undefined } : null,
      bodies: tt.years === 0 && !tourLook ? bodies : [], selectedBody, dso, showDso: settings.showDso && !focusConst, selectedDso,
      marks: tt.years === 0 && !focusConst && !tourLook && !vr ? visibleMarks() : [], selectedMark,
      highlights: finder.matches, avoid: uiRects(), selectedLabel: selRef() ? starLabel(selRef()!.i, selRef()!.cat, selRef()!.cat === cat ? names : []) : "",
    });
    drawExtras(now);
    if (pointing) updatePointLabel(now);
    updateLocator();
    dirty = false;
    if (meteors) dirty = true; // the shooting stars keep moving
    if (vr) vrComposite(now);
    else if (selRef() || selectedBody || tonightShown || selectedDso || selectedMark) renderDetails();
  } else if (vr && cat) vrComposite(now);
  else if (lastSky?.opts.air?.time && cam.mode === "horizon" && settings.view === "horizon" && !document.hidden && now - lastSky.at > 24 && lastSky.opts.dim > 0.3 && !document.body.classList.contains("intro-open")) {
    // the stars twinkle: only they are drawn again, not the names and lines over them
    // on a device that can't keep up they stop, and the sky stays still
    slowDraws = now - lastSky.at > 45 ? slowDraws + 1 : Math.max(0, slowDraws - 0.25);
    if (slowDraws > 5) { twinkles = false; lastSky.opts.air!.time = 0; return; }
    lastSky.at = now; lastSky.opts.air!.time = (now / 1000) % 3600;
    renderer.draw(cam, lastSky.opts);
  }
}

// ---------------------------------------------------------------- selection and details
function starNow(i: number, c: Catalog = cat!): { ra: number; dec: number } {
  return propagate(c.ra[i], c.dec[i], c.pmra[i], c.pmdec[i], NaN, NaN, yearsOffset());
}

// ---------------------------------------------------------------- sky tiles (faint stars, loaded for the view)
function viewCone(): { centre: Vec3; radius: number } | null {
  const centre = cam.unproject(cam.cx, cam.cy);
  if (!centre) return null;
  let radius = 0;
  for (const [x, y] of [[0, 0], [cam.width, 0], [0, cam.height], [cam.width, cam.height]]) {
    const v = cam.unproject(x, y);
    radius = Math.max(radius, v ? angSepDeg(centre, v) : cam.fieldDeg());
  }
  return { centre, radius };
}

function updateTiles(): void {
  if (!tileSet || settings.view === "space") return;
  const f = cam.effectiveFieldDeg();
  const cone = viewCone();
  if (!cone) return;
  const want: TileEntry[] = [];
  if (f < 70) want.push(...tileSet.wanted(1, cone.centre, cone.radius));
  if (f < 25) want.push(...tileSet.wanted(2, cone.centre, cone.radius));
  if (f < 4) want.push(...tileSet.wanted(3, cone.centre, cone.radius));
  // nearest the centre first
  want.sort((a, b) => angSepDeg(a.vec, cone.centre) - angSepDeg(b.vec, cone.centre));
  const keys = want.map((t) => t.key);
  tileSet.touch(keys);
  for (const t of want) {
    if (loadingTiles.size >= 6) break;
    if (!loadedTiles.has(t.key) && !loadingTiles.has(t.key)) void loadTile(t);
  }
  for (const k of tileSet.evict(keys)) {
    renderer.removeChunk(k);
    loadedTiles.delete(k);
    if (selTile && !([...loadedTiles.values()].some((t) => t.cat === selTile!.cat))) selTile = null;
  }
}

async function loadTile(t: TileEntry): Promise<void> {
  if (!tileSet) return;
  loadingTiles.add(t.key);
  try {
    const r = await fetch(`${DATA}/${t.file}`);
    if (!r.ok) throw new Error(String(r.status));
    const buf = t.file.endsWith(".json") ? decodeBase64Band(await r.json()) : await r.arrayBuffer();
    const tileCat = parseBand(buf, { release: tileSet.release, refEpoch: tileSet.refEpoch, bands: [], columns: tileSet.columns },
      { gmax: t.gmax, file: t.file, count: t.count, bytes: t.bytes });
    const t0 = performance.now();
    renderer.setChunk(t.key, tileCat);
    performance.measure("starmap:tile-upload", { start: t0, end: performance.now() });
    loadedTiles.set(t.key, { cat: tileCat, index: null, entry: t });
    tileSet.markLoaded(t.key, t.count);
    dirty = true;
  } catch {
    /* skip this tile; it is tried again when the view changes */
  } finally {
    loadingTiles.delete(t.key);
  }
}

function nearName(i: number): string | null {
  if (!near) return null;
  const hip = near.hip[i];
  if (hip > 0) {
    const e = (namesJson as { hip: number; name: string }[]).find?.((n) => n.hip === hip);
    if (e?.name) return e.name;
  }
  return null;
}

function nearPos(i: number): [number, number, number] {
  return [near!.xyz[3 * i], near!.xyz[3 * i + 1], near!.xyz[3 * i + 2]];
}

function nearLabel(i: number): string {
  const hip = near!.hip[i];
  return nearName(i) ?? (hip > 0 ? `HIP ${hip}` : `Star ${near!.ids[i]}`);
}

/** Fly the 3D camera to star i (or back to the Sun with -1). */
function flyTo(i: number): void {
  if (!near || flight) return;
  const to: [number, number, number] = i >= 0 ? nearPos(i) : [0, 0, 0];
  const dist = Math.hypot(to[0] - spaceCam.target[0], to[1] - spaceCam.target[1], to[2] - spaceCam.target[2]);
  const seconds = Math.min(6, 2.5 + Math.log10(1 + dist) * 1.5);
  flight = { f: new Flight([...spaceCam.target] as [number, number, number], spaceCam.dist, to, i >= 0 ? 0.45 : 70, seconds), start: performance.now(), to: i };
  $<HTMLElement>("#space-hud").hidden = true;
  document.getElementById("space-hint")?.remove();
}

function updateHud(): void {
  const hud = $<HTMLElement>("#space-hud");
  if (!near || atStar === -1) { hud.hidden = true; return; }
  const [x, y, z] = atStar >= 0 ? nearPos(atStar) : spaceCam.target;
  if (atStar === -2) {
    hud.querySelector("span")!.textContent = `Exploring, ${(Math.hypot(x, y, z) * 3.26156).toFixed(1)} light-years from the Sun`;
    hud.hidden = false;
    return;
  }
  const ly = Math.hypot(x, y, z) * 3.26156;
  hud.querySelector("span")!.textContent = `At ${nearLabel(atStar)}, ${ly < 100 ? ly.toFixed(1) : Math.round(ly)} light-years from the Sun`;
  hud.hidden = false;
}

/** The sky beyond the neighbourhood: the catalogue's naked-eye stars that are more than 50 parsecs away. */
let farSet = 0;
function setFarStars(): void {
  if (!cat || farSet === cat.count) return;
  farSet = cat.count;
  const pickd: number[] = [];
  for (let i = 0; i < cat.count; i++) if (cat.g[i] < 6.5 && !(cat.plx[i] > 20)) pickd.push(i);
  const dir = new Float32Array(3 * pickd.length), mag = new Float32Array(pickd.length), rgb = new Uint32Array(pickd.length);
  pickd.forEach((i, k) => { dir.set(mat3MulVec(EQ_TO_GAL, radecToVec(cat!.ra[i], cat!.dec[i])), 3 * k); mag[k] = cat!.g[i]; rgb[k] = cat!.rgb[i]; });
  space.setBackdrop(dir, mag, rgb);
}

// ---------------------------------------------------------------- constellations in depth
let depth: { d: Depth; side: number; from: DepthView; to: DepthView; sideTo: number; sideFrom: number; t0: number; ms: number; moving: boolean } | null = null;
let spaceTouched = 0; // when someone last moved the 3D view
const depthCard = $<HTMLElement>("#depthcard");
const viewOf = (): DepthView => ({ yaw: spaceCam.yaw, pitch: spaceCam.pitch, dist: spaceCam.dist, target: [...spaceCam.target] as Vec3, fovy: spaceCam.fovy, roll: spaceCam.roll });
function depthFor(id: string): Depth | null {
  const f = constellations.find((x) => x.id === id);
  if (!f?.stars || !cat) return null;
  const at = new Map<number, number>(), stars: Parameters<typeof buildDepth>[1] = [], edges: [number, number][] = [];
  const idx = (i: number) => {
    if (!at.has(i)) {
      at.set(i, stars.length);
      stars.push({ name: names.find((n) => n.index === i && n.name)?.name ?? "", ra: cat!.ra[i], dec: cat!.dec[i], // the brightest stars come from Hipparcos without an error estimate: use them, marked "about"
        pc: cat!.plx[i] > 0 && !(cat!.plxOverErr[i] > 0 && cat!.plxOverErr[i] < 4) ? 1000 / cat!.plx[i] : NaN, sure: cat!.plxOverErr[i] > 8, mag: cat!.g[i], rgb: cat!.rgb[i] });
    }
    return at.get(i)!;
  };
  for (const seg of f.stars) for (let k = 1; k < seg.length; k++) if (seg[k - 1] >= 0 && seg[k] >= 0 && seg[k - 1] !== seg[k]) edges.push([idx(seg[k - 1]), idx(seg[k])]);
  return buildDepth(f.name, stars, edges);
}
const DEPTH_FIRST = ["Ori", "UMa", "Cas", "Sco", "Leo", "Cyg", "Tau", "Gem", "Cru", "CMa", "Sgr", "And"];
function openDepth(id = "Ori"): void {
  const pickEl = $<HTMLSelectElement>("#depth-pick");
  if (!pickEl.options.length) {
    const ok = constellations.filter((f) => f.stars?.some((s) => s.length > 1)).sort((a, b) => a.name.localeCompare(b.name));
    const opt = (f: ConstellationFigure) => `<option value="${f.id}">${esc(f.name)}</option>`;
    pickEl.innerHTML = `<optgroup label="Good ones to start with">${DEPTH_FIRST.map((k) => ok.find((f) => f.id === k)).filter((f): f is ConstellationFigure => !!f).map(opt).join("")}</optgroup><optgroup label="All">${ok.filter((f) => !DEPTH_FIRST.includes(f.id)).map(opt).join("")}</optgroup>`;
  }
  const d = depthFor(id);
  if (!d) { showToastText("The distances for this constellation aren't loaded yet."); return; }
  if (settings.view !== "space") setView("space");
  flight = null; warp = 0; atStar = -1; nearSelected = -1; renderDetails();
  $<HTMLElement>("#space-hud").hidden = true; hideHint();
  pickEl.value = id;
  spaceCam.maxDist = 6000;
  const v = earthView(d, innerWidth, innerHeight);
  depth = { d, side: 0, from: v, to: v, sideFrom: 0, sideTo: 0, t0: performance.now(), ms: 1, moving: false };
  Object.assign(spaceCam, v);
  document.body.classList.add("in-depth"); depthCard.hidden = false;
  depthOffset();
  $<HTMLElement>("#depth-text").textContent = "This is how it looks from Earth. Now step to the side.";
  syncDepth(false); dirty = true;
}
/** Keeps the figure clear of the card: beside it on a wide screen, above it on a phone. */
function depthOffset(): void {
  const small = innerWidth <= 700;
  spaceCam.offX = depth && !small ? Math.min(170, innerWidth * 0.12) : 0;
  spaceCam.offY = depth && small ? -innerHeight * 0.1 : 0;
}
addEventListener("resize", () => depthOffset());
function syncDepth(side: boolean): void {
  $<HTMLElement>("#depth-earth").setAttribute("aria-pressed", String(!side)); $<HTMLElement>("#depth-side").setAttribute("aria-pressed", String(side));
  $<HTMLElement>("#depth-earth").classList.toggle("primary", !side); $<HTMLElement>("#depth-side").classList.toggle("primary", side);
}
function depthTo(side: boolean): void {
  if (!depth) return;
  const to = side ? sideView(depth.d, innerWidth, innerHeight) : earthView(depth.d, innerWidth, innerHeight), from = viewOf();
  from.yaw = to.yaw + ((((from.yaw - to.yaw) % 360) + 540) % 360) - 180; // the short way round
  from.roll = to.roll + ((((from.roll - to.roll) % 360) + 540) % 360) - 180;
  Object.assign(depth, { from, to, sideFrom: depth.side, sideTo: side ? 1 : 0, t0: performance.now(), ms: prefersReducedMotion() ? 1 : 3600, moving: true });
  glide.stop(); zoomPending = 0;
  $<HTMLElement>("#depth-text").textContent = side ? depthCaption(depth.d) + missingNote(depth.d) : "This is how it looks from Earth. Now step to the side.";
  if (side) { earn("depth"); count("depth5", depth.d.name); }
  syncDepth(side);
}
function closeDepth(): void {
  if (!depth) return;
  depth = null; depthCard.hidden = true; document.body.classList.remove("in-depth");
  Object.assign(spaceCam, { yaw: -60, pitch: 25, dist: 70, fovy: 55, roll: 0, maxDist: 200, target: [0, 0, 0] });
  depthOffset();
  atStar = -1; updateHud(); dirty = true;
}
$<HTMLSelectElement>("#depth-pick").addEventListener("change", (e) => openDepth((e.target as HTMLSelectElement).value));
$<HTMLButtonElement>("#depth-earth").addEventListener("click", () => depthTo(false));
$<HTMLButtonElement>("#depth-side").addEventListener("click", () => depthTo(true));
$<HTMLButtonElement>("#depth-exit").addEventListener("click", () => closeDepth());

/** Each frame in the 3D view: the depth view's moves, and a slow turn when nobody has touched it for a while. */
function stepSpace(now: number, dtMs: number): void {
  setFarStars();
  if (depth?.moving) {
    const u = Math.min(1, (now - depth.t0) / depth.ms), k = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, { from: a, to: b } = depth;
    const mix = (x: number, y: number) => x + (y - x) * k;
    Object.assign(spaceCam, { yaw: mix(a.yaw, b.yaw), pitch: mix(a.pitch, b.pitch), roll: mix(a.roll, b.roll), fovy: mix(a.fovy, b.fovy), dist: Math.exp(mix(Math.log(a.dist), Math.log(b.dist))),
      target: [0, 1, 2].map((i) => mix(a.target[i], b.target[i])) as Vec3 });
    depth.side = mix(depth.sideFrom, depth.sideTo);
    if (u >= 1) depth.moving = false; // only once the last step has been drawn, however slow the frames are
    dirty = true;
  } else if (!prefersReducedMotion() && !intro.open && !flight && !pages.current && !scale && pointers.size === 0 && nearSelected < 0 && now - spaceTouched > 7000 && (!depth || depth.sideTo === 1) && !pops.some(([, p]) => !p.hidden)) {
    spaceCam.yaw = (spaceCam.yaw + dtMs * 0.0016) % 360;
    dirty = true;
  }
}
for (const t of ["pointerdown", "wheel", "keydown", "pointermove"]) addEventListener(t, (e) => { if (t !== "pointermove" || (e as PointerEvent).buttons) spaceTouched = performance.now(); }, { passive: true });

let nearPromise: Promise<void> | null = null;
function ensureNear(): Promise<void> {
  if (near) return Promise.resolve();
  if (!nearPromise) {

    nearPromise = (async () => {
      try {
        const r = await fetch(`${DATA}/near.json`);
        if (r.ok) { near = parseNear(await r.json()); space.setStars(near); dirty = true; }
      } catch { /* the 3D view stays empty */ }

      if (!near) nearPromise = null;
    })();
  }
  return nearPromise;
}

// ---------------------------------------------------------------- picture and Wikipedia summary in the details panel
let mediaKey = "";
let stopAnim: (() => void) | null = null;
let detailViewer: { canvas: HTMLCanvasElement; labels: HTMLCanvasElement; viewer: ModelViewer } | null = null;

/** The details card's 3D viewer, made once (also ahead of time, while the page is idle). */
function ensureDetailViewer(): typeof detailViewer {
  if (detailViewer?.viewer.lost) { detailViewer.viewer.dispose(); detailViewer = null; }
  if (detailViewer || !webgl2Available()) return detailViewer;
  const canvas = document.createElement("canvas");
  canvas.className = "depict";
  const labels = document.createElement("canvas");
  labels.className = "depict-labels";
  try { detailViewer = { canvas, labels, viewer: new ModelViewer(canvas, { interactive: true, labels, red: settings.red }) }; } catch { detailViewer = null; }
  return detailViewer;
}
let genitives: Record<string, string> = {};
interface MediaSubject { key: string; depiction: Depiction | null; caption: string; wiki: { cands: string[]; kind: "star" | "planet" | "dso" } | null; scene?: () => Promise<Scene>; famous?: Famous }

function sizeText(r: number | null): string {
  if (r === null) return "";
  if (r >= 1.5) return ` · about ${r >= 100 ? Math.round(r / 10) * 10 : r >= 10 ? Math.round(r) : r.toFixed(1)} times the Sun's width (rough)`;
  if (r <= 0.7) return ` · about ${Math.max(1, Math.round(r * 100))}% of the Sun's width (rough)`;
  return " · about the Sun's size";
}

function setMedia(m: MediaSubject | null): void {
  if ((m?.key ?? "") === mediaKey) return;
  mediaKey = m?.key ?? "";
  stopAnim?.();
  stopAnim = null;
  const box = $<HTMLElement>("#details-media"), fig = $<HTMLElement>("#wiki");
  fig.hidden = true;
  box.hidden = !m?.depiction && !m?.scene;
  if (!m) return;
  const label = box.querySelector<HTMLElement>(".depict-label")!;
  label.textContent = m.caption;
  if (m.famous) {
    const b = document.createElement("button");
    b.className = "open3d"; b.dataset.action = "open3d"; b.dataset.id = m.famous.id; b.textContent = "Explore in 3D ⤢";
    label.append(" ", b);
  }
  const old = box.querySelector<HTMLCanvasElement>("canvas.depict")!;
  const key = m.key;
  let in3d = false;
  if (m.scene && webgl2Available()) {
    // one 3D viewer, kept and reused: making a new one per star meant compiling its shaders again each time
    const d = ensureDetailViewer();
    if (d) {
      if (old !== d.canvas) old.replaceWith(d.canvas);
      if (d.labels.previousElementSibling !== d.canvas) d.canvas.after(d.labels);
      box.classList.add("is3d");
      d.canvas.classList.add("loading");
      stopAnim = () => d.viewer.stop();
      void Promise.all([m.scene(), d.viewer.ready]).then(([sc]) => {
        if (mediaKey !== key) return;
        d.viewer.red = settings.red;
        d.viewer.setScene(sc);
        d.viewer.start();
        requestAnimationFrame(() => requestAnimationFrame(() => d.canvas.classList.remove("loading")));
      }).catch(() => {});
      in3d = true;
    }
  }
  if (!in3d) {
    // the 2D pictures need a plain canvas (a canvas cannot switch between 2D and WebGL)
    const canvas = document.createElement("canvas");
    canvas.className = "depict";
    old.replaceWith(canvas);
    box.querySelector(".depict-labels")?.remove();
    box.classList.remove("is3d");
    if (m.depiction) {
      const dep = m.depiction;
      requestAnimationFrame(() => { if (mediaKey === key) stopAnim = animate(canvas, dep); });
    }
  }
  // the words and photo from Wikipedia belong to both kinds of picture
  if (m.wiki?.cands.length) {
    void fetchWiki(m.wiki.cands, m.wiki.kind).then((w) => {
      if (!w || mediaKey !== key) return;
      const img = fig.querySelector("img")!;
      img.hidden = !w.image;
      if (w.image) { img.src = w.image; img.alt = w.title; }
      const text = w.extract.length > 420 ? `${w.extract.slice(0, w.extract.lastIndexOf(" ", 410))}…` : w.extract;
      fig.querySelector("figcaption")!.textContent = text;
      fig.querySelector("button")!.onclick = () => openArticle(w.title);
      fig.hidden = false;
    });
  }
}

function starMedia(c: Catalog, i: number): MediaSubject {
  const f = starFacts(c, i);
  const desc = describeStar(f);
  const n = c === cat ? names.find((e) => e.index === i) : undefined;
  const key = `star:${c.ids[i]}`;
  const famous = c.hip[i] > 0 ? findByHip(c.hip[i]) : undefined;
  // Gaia's own temperature and size, where it measured them, beat our estimate from colour and brightness
  const gp = gaia?.props(c.ids[i]);
  const teff = gp?.teff ?? f.teff, radius = gp?.r ?? desc.radius;
  return {
    key, caption: desc.label + (gp?.r ? ` · ${radius! >= 1.5 ? `${radius! >= 10 ? Math.round(radius!) : radius!.toFixed(1)} times the Sun's width` : radius! <= 0.7 ? `${Math.round(radius! * 100)}% of the Sun's width` : "about the Sun's size"} (Gaia)` : sizeText(desc.radius)), famous,
    scene: famous ? () => sceneFor(famous) : teff && radius ? () => Promise.resolve(starScene(teff, radius)) : undefined,
    depiction: { type: "star", rgb: (c.flags[i] & 1) ? c.rgb[i] : 0xfff4e8, kind: desc.kind, radius: desc.radius },
    wiki: n && (n.name || n.bayer) ? { cands: wikiCandidates({ name: n.name, bayer: n.bayer }, genitives), kind: "star" } : null,
  };
}

// details body: only rewritten when its content changes, keeping open explanations open
let lastBody = "";
const openTerms = new Set<string>();
let moreOpen = false;
function setBody(html: string): void {
  if (html === lastBody) return;
  lastBody = html;
  const body = $<HTMLElement>("#details-body");
  body.innerHTML = html;
  for (const t of openTerms) showTerm(t, true);
  const canvas = body.querySelector<HTMLCanvasElement>(".hr canvas");
  if (canvas) void drawStarTypes(canvas);
  const more = body.querySelector<HTMLDetailsElement>("details.more"); // stays as it was left, on the next star too
  if (more) { more.open = moreOpen; more.addEventListener("toggle", () => { moreOpen = more.open; }); }
}
function showTerm(key: string, open: boolean): void {
  const body = $<HTMLElement>("#details-body");
  const ex = body.querySelector<HTMLElement>(`.explain[data-for="${key}"]`);
  if (!ex) return;
  ex.hidden = !open;
  body.querySelectorAll(`.term[data-term="${key}"]`).forEach((b) => b.setAttribute("aria-expanded", String(open)));
}
async function drawStarTypes(canvas: HTMLCanvasElement): Promise<void> {
  let mark: { bpRp: number; absMag: number } | null = null;
  if (settings.view === "space" && near && nearSelected >= 0) mark = { bpRp: near.bpRp[nearSelected], absMag: near.absmag[nearSelected] };
  else {
    const r = selRef();
    if (r && r.cat.plx[r.i] > 0) mark = { bpRp: r.cat.bpRp[r.i], absMag: r.cat.g[r.i] + 5 + 5 * Math.log10(r.cat.plx[r.i] / 1000) };
  }
  drawHR(canvas, near, mark, settings.red);
  if (!near) { await ensureNear(); if (canvas.isConnected) drawHR(canvas, near, mark, settings.red); }
}

let lastSubject = "";
function renderDetails(): void {
  const panel = $<HTMLElement>("#details");
  const subject = `${helpShown}|${tonightShown ? 1 : 0}|${selected}|${selTile ? selTile.i : ""}|${selectedBody}|${selectedDso}|${nearSelected}|${selectedMark}|${litConst ?? ""}`;
  if (subject !== lastSubject) {
    lastSubject = subject;
    openTerms.clear();
    if (!prefersReducedMotion()) queueMicrotask(() => {
      if (!panel.hidden) for (const el of [$<HTMLElement>("#details-body"), $<HTMLElement>("#details-media")]) {
        el.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
      }
    });
  }
  queueMicrotask(() => document.body.classList.toggle("has-details", !panel.hidden));
  // the details card is hidden during the game and tours: don't build pictures nobody sees
  if (hunt || tours.tour) { setMedia(null); panel.hidden = true; return; }
  if (panel.hidden && !helpShown && !tonightShown && !selRef() && !selectedBody && !selectedDso && !selectedMark && !litConst && nearSelected < 0) setMedia(null);
  if (helpShown) {
    setMedia(null);
    setBody(helpHtml());
    panel.hidden = false;
    return;
  }
  if (settings.view === "objects") { setMedia(null); panel.hidden = true; return; }
  if (tonightShown && settings.view === "horizon") {
    setMedia(null);
    setBody(tonightShown);
    panel.hidden = false;
    return;
  }
  if (litConst && settings.view !== "space") {
    setMedia(null);
    setBody(constellationHtml(litConst));
    panel.hidden = false;
    return;
  }
  const d = dso.find((x) => x.id === selectedDso);
  if (d && settings.view !== "space") {
    const aa = cam.mode === "horizon" ? altAz(radecToVec(d.ra, d.dec), cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date) : null;
    const famousDso = findByDso(d.id);
    setMedia({ key: `dso:${d.id}`, depiction: { type: "dso", kind: d.kind }, caption: d.kind[0].toUpperCase() + d.kind.slice(1),
      famous: famousDso, scene: famousDso ? () => sceneFor(famousDso) : () => Promise.resolve(dsoScene(d.kind, Number(d.id.replace(/\D/g, "")) || 7)),
      wiki: { cands: wikiCandidates({ name: d.name, id: d.id, kind: "dso" }, genitives), kind: "dso" } });
    setBody(dsoHtml(d, aa));
    panel.hidden = false;
    return;
  }
  if (settings.view === "space") {
    if (!near || nearSelected < 0) { setMedia(null); panel.hidden = true; return; }
    const hip = near.hip[nearSelected];
    const label = nearName(nearSelected) ?? (hip > 0 ? `HIP ${hip}` : `Star ${near.ids[nearSelected]}`);
    const teff = temperatureFromBpRp(near.bpRp[nearSelected]);
    const desc = describeStar({ absMag: near.absmag[nearSelected], teff, cls: spectralClass(teff) });
    const nm = nearName(nearSelected);
    const entry = (namesJson as { hip: number; name: string; bayer: string }[]).find?.((e) => e.hip === hip);
    const famousNear = hip > 0 ? findByHip(hip) : undefined;
    setMedia({ key: `near:${near.ids[nearSelected]}`, caption: desc.label + sizeText(desc.radius), famous: famousNear,
      scene: famousNear ? () => sceneFor(famousNear) : teff && desc.radius ? () => Promise.resolve(starScene(teff, desc.radius!)) : undefined,
      depiction: { type: "star", rgb: near.rgb[nearSelected], kind: desc.kind, radius: desc.radius },
      wiki: nm ? { cands: wikiCandidates({ name: nm, bayer: entry?.bayer }, genitives), kind: "star" } : null });
    setBody(nearHtml(nearSelected, near, label, atStar === nearSelected && !flight));
    panel.hidden = false;
    return;
  }
  if (selectedMark && gaia) {
    const [kind, name] = [selectedMark.slice(0, selectedMark.indexOf(":")), selectedMark.slice(selectedMark.indexOf(":") + 1)];
    const bh = kind === "bh" ? gaia.blackHole(name) : undefined;
    const pl = kind === "planet" ? gaia.planet(name) : undefined;
    if (bh) {
      const teff = temperatureFromBpRp(bh.bp_rp ?? NaN) ?? 5000;
      const abs = bh.g !== null && bh.ly ? bh.g - 5 * Math.log10(bh.ly / 3.26156 / 10) : null;
      const rStar = Math.max(1, Math.min(8, radiusSun(abs, teff) ?? 2));
      setMedia({ key: selectedMark, depiction: null, caption: "A star circling an unseen black hole (illustration)", wiki: null,
        scene: () => Promise.resolve(blackHoleBinary({ teff, rStar, mStar: bh.m_star ?? 1, mBh: bh.m_bh ?? 10, ecc: bh.ecc ?? 0.3, a: 60, name: bh.name })) });
      setBody(blackHoleHtml(bh));
      panel.hidden = false;
      return;
    }
    if (pl) {
      setMedia({ key: selectedMark, depiction: null, caption: `How Gaia found it (illustration)`, wiki: null,
        scene: () => Promise.resolve(planetSystem({ teff: 5400, transit: pl.transit, name: pl.name })) });
      setBody(planetHtml(pl));
      panel.hidden = false;
      return;
    }
  }
  const body = bodies.find((b) => b.name === selectedBody);
  if (body && tt.years === 0) {
    const aa = cam.mode === "horizon" ? altAz(radecToVec(body.ra, body.dec), cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date) : null;
    const famousBody = findByBody(body.name);
    setMedia({ key: `body:${body.name}`, depiction: { type: "planet", name: body.name, phase: body.phase }, famous: famousBody,
      scene: famousBody ? () => sceneFor(famousBody) : undefined,
      caption: body.name === "Sun" ? "Our star" : body.name === "Moon" ? "The Moon, all of it lit" : `${body.name}, as a disc (not to scale)`,
      wiki: { cands: wikiCandidates({ name: body.name, kind: "planet" }, genitives), kind: "planet" } });
    setBody(bodyHtml(body, aa));
    panel.hidden = false;
    return;
  }
  const ref = selRef();
  if (!ref || !cat) { setMedia(null); panel.hidden = true; return; }
  setMedia(starMedia(ref.cat, ref.i));
  const p = starNow(ref.i, ref.cat);
  const aa = cam.mode === "horizon" ? altAz(radecToVec(p.ra, p.dec), cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date) : null;
  const yr = Math.round(currentYear(cam.observer.date) + tt.years);
  setBody(detailsHtml(ref.i, ref.cat, ref.cat === cat ? names : [], {
    altAz: aa, ra: p.ra, dec: p.dec, epochLabel: tt.years ? `year ${yr}` : "now", gaia: gaia?.props(ref.cat.ids[ref.i]),
  }));
  panel.hidden = false;
}

// ---------------------------------------------------------------- smooth camera motion
let slew: { s: Slew; map?: { k0: number; k1: number; y0: number; y1: number; t0: number; ms: number } } | null = null;
const glide = new Glide();
let zoomPending = 0; // natural log of the zoom still to apply
let zoomAnchor: { x: number; y: number } | undefined;

/** Glide the sky view to a direction; fov (degrees) only for planetarium-style views. */
function goTo(ra: number, dec: number, fov?: number, time = 1100): void {
  glide.stop(); zoomPending = 0;
  let to: { lon: number; lat: number };
  if (cam.mode === "horizon") {
    const aa = altAz(radecToVec(ra, dec), cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date);
    to = { lon: -aa.az, lat: Math.max(aa.alt, 10) };
  } else {
    const keep = { ...cam.centre }, off = cam.mapOffsetY;
    cam.lookAtRaDec(ra, dec);
    to = { ...cam.centre };
    cam.centre = keep; cam.mapOffsetY = off;
  }
  const fov0 = cam.mode === "map" ? 60 : cam.fovDeg;
  const fov1 = cam.mode === "map" ? 60 : fov ?? cam.fovDeg;
  const ms = prefersReducedMotion() ? 0 : time;
  const t0 = performance.now(), map = cam.mode === "map";
  slew = { s: new Slew(cam.centre, map ? { lon: to.lon, lat: 0 } : to, fov0, fov1, ms, t0) };
  if (map) { // looking for one thing: come close enough to see it, and bring it to the middle
    const k1 = fov ? Math.max(cam.mapScale, 2.6 * mapStart()) : cam.mapScale;
    slew.map = { k0: cam.mapScale, k1, y0: cam.mapOffsetY, y1: k1 > 1 ? mollweide(0, to.lat).y : 0, t0, ms };
  }
  pendingLook = map ? { ra, dec } : null;
  dirty = true;
}
let pendingLook: { ra: number; dec: number } | null = null;

// Panels cover parts of the sky. The view moves its middle to what they leave free, so that a star you looked up
// is not hidden behind its own card.
const padTo: Pad = { l: 0, r: 0, t: 0, b: 0 };
function fitPad(now = false): void {
  Object.assign(padTo, { l: 0, r: 0, t: 0, b: 0 });
  if (!vr && !pointing && !tours.tour && !intro.open && settings.view !== "space" && settings.view !== "objects") {
    const small = innerWidth <= 720, card = $<HTMLElement>("#details"), open = !card.hidden && !hunt && !quiz, map = cam.mode === "map";
    if (map) { if (small) { padTo.t = 56; padTo.b = 68; } else { padTo.l = 96; padTo.t = 44; } }
    if (open) { const c = card.getBoundingClientRect(); if (small) { padTo.t = 56; padTo.b = Math.min(innerHeight * 0.76, c.height + 78); } else padTo.r = Math.min(innerWidth * 0.45, c.width + 24); }
  }
  if (now || prefersReducedMotion()) { cam.pad = { ...padTo }; dirty = true; }
}
new ResizeObserver(() => { if (ready) fitPad(); }).observe($<HTMLElement>("#details")); // the card grows when its picture arrives
function stepPad(dtMs: number): void {
  const k = 1 - Math.exp(-dtMs / 110);
  for (const e of ["l", "r", "t", "b"] as const) {
    const d = padTo[e] - cam.pad[e]; if (!d) continue;
    cam.pad[e] = Math.abs(d) < 0.5 ? padTo[e] : cam.pad[e] + d * k; dirty = true;
  }
}
function stepMotion(now: number, dtMs: number): void {
  stepPad(dtMs);
  if (settings.view !== "space" && slew) {
    const st = slew.s.at(now);
    if (cam.mode === "map") {
      cam.centre.lon = st.centre.lon;
      const m = slew.map;
      if (m) { const t = m.ms ? easeInOut((now - m.t0) / m.ms) : 1; cam.mapScale = Math.exp(Math.log(m.k0) + (Math.log(m.k1) - Math.log(m.k0)) * t); cam.mapOffsetY = m.y0 + (m.y1 - m.y0) * t; }
    }
    else { cam.centre = st.centre; cam.fovDeg = st.fov; }
    if (st.done) { slew = null; if (pendingLook) cam.lookAtRaDec(pendingLook.ra, pendingLook.dec); pendingLook = null; }
    dirty = true;
  }
  if (glide.active) {
    const d = glide.step(dtMs);
    if (settings.view === "space") spaceCam.orbit(d.dx, d.dy); else cam.pan(d.dx, d.dy);
    dirty = true;
  }
  if (Math.abs(zoomPending) > 1e-4) {
    const part = zoomPending * (1 - Math.exp(-dtMs / 70));
    zoomPending -= part;
    if (settings.view === "space") spaceCam.zoom(Math.exp(part)); else cam.zoom(Math.exp(part), zoomAnchor);
    dirty = true;
  }
}

function select(i: number, centre = false): void {
  selected = i;
  selTile = null;
  litConst = null;
  selectedMark = "";
  helpShown = false;
  selectedBody = "";
  selectedDso = "";
  tonightShown = "";
  if (i >= 0 && centre) {
    const p = starNow(i);
    goTo(p.ra, p.dec, cam.mode === "horizon" ? undefined : Math.min(cam.fovDeg, 60));
  }
  dirty = true;
  renderDetails();
}

function pick(px: number, py: number): void {
  if (settings.view === "space") {
    if (depth) return;
    nearSelected = near ? pickNear(spaceCam, near, px, py) : -1;
    dirty = true;
    renderDetails();
    return;
  }
  if (!cat || !index) return;
  const v = cam.unproject(px, py);
  if (!v) { select(-1); return; }
  if (tt.years === 0 && !hunt && !maker) { // in the star hunt a planet next to the target must not steal the tap
    const hit = bodies.find((b) => {
      const p = cam.project(radecToVec(b.ra, b.dec));
      return p && Math.hypot(p.x - px, p.y - py) < 14;
    });
    if (hit) { selected = -1; selectedDso = ""; litConst = null; selectedBody = hit.name; tonightShown = ""; dirty = true; renderDetails(); return; }
  }

  const { ra, dec } = vecToRadec(v);
  const k = cam.scale();
  const radius = Math.min(5, (16 / k) * (cam.mode === "map" ? 1.2 : 2) * (180 / Math.PI));
  const limit = limitingMag(cam.effectiveFieldDeg(), deepestMag());
  // Search the base stars and every loaded tile in view. After a long time-travel jump stars may
  // have moved far from their catalogue spot, so then check them all.
  const far = Math.abs(yearsOffset()) > 100;
  const groups: { c: Catalog; idx: () => Iterable<number> }[] = [
    { c: cat, idx: () => (far ? Array.from({ length: cat!.count }, (_, i) => i) : index!.query(ra, dec, radius)) },
  ];
  for (const t of loadedTiles.values()) {
    if (t.entry.gmax - 2 > limit || angSepDeg(t.entry.vec, v) > t.entry.radius + radius + (far ? 180 : 0)) continue;
    groups.push({ c: t.cat, idx: () => {
      if (far) return Array.from({ length: t.cat.count }, (_, i) => i);
      t.index ??= new SkyIndex(t.cat.ra, t.cat.dec);
      return t.index.query(ra, dec, radius);
    } });
  }
  let best: { cat: Catalog; i: number } | null = null, bestD = Infinity, bestPx = Infinity;
  for (const { c, idx } of groups) {
    for (const i of idx()) {
      if (c.g[i] > limit) continue;
      const now = starNow(i, c);
      const p = cam.project(radecToVec(now.ra, now.dec));
      if (!p) continue;
      const px2 = Math.hypot(p.x - px, p.y - py);
      const d = px2 - Math.max(0, limit - c.g[i]) * 1.5;
      if (d < bestD && px2 < 22) { bestD = d; best = { cat: c, i }; bestPx = px2; }
    }
  }
  // A deep-sky marker wins only when it is clearly nearer the click than the best star.
  if (settings.showDso && tt.years === 0 && !maker) {
    let hitDso: DeepSky | null = null, dsoPx = 10;
    for (const d of dso) {
      const p = cam.project(radecToVec(d.ra, d.dec));
      const dist = p ? Math.hypot(p.x - px, p.y - py) : Infinity;
      if (dist < dsoPx) { dsoPx = dist; hitDso = d; }
    }
    if (hitDso && (!best || dsoPx + 3 < bestPx)) { select(-1); selectedDso = hitDso.id; dirty = true; renderDetails(); return; }
  }
  // A Gaia black hole or planet marker wins when it is clearly nearer the click than the best star.
  if (!hunt && !maker && tt.years === 0) {
    let hit: Marker | null = null, mPx = 9;
    for (const m of visibleMarks()) {
      const p = cam.project(radecToVec(m.ra, m.dec));
      const dd = p ? Math.hypot(p.x - px, p.y - py) : Infinity;
      if (dd < mPx) { mPx = dd; hit = m; }
    }
    if (hit && (!best || mPx + 3 < bestPx)) { select(-1); selectedMark = hit.key; dirty = true; renderDetails(); return; }
  }
  if (maker) { if (best) { const p = starNow(best.i, best.cat); makerAdd(p.ra, p.dec); } return; }
  if (hunt) { if (best && best.cat === cat) { select(best.i); huntGuess(best.i); } return; }
  if (!best || best.cat === cat) { select(best ? best.i : -1); return; }
  select(-1);
  selTile = best;
  dirty = true;
  renderDetails();
}

// ---------------------------------------------------------------- input
const pointers = new Map<number, { x: number; y: number }>();
let downAt: { x: number; y: number; t: number } | null = null;
let pinchDist = 0;

const hideHint = () => document.getElementById("space-hint")?.remove();
setTimeout(hideHint, 9000);
glCanvas.addEventListener("pointerdown", (e) => {
  if (settings.view === "space") setTimeout(hideHint, 1500);
  glCanvas.setPointerCapture(e.pointerId);
  slew = null; pendingLook = null; glide.stop(); zoomPending = 0;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchDist = Math.hypot(a.x - b.x, a.y - b.y); downAt = null; }
});
glCanvas.addEventListener("pointermove", (e) => {
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  const cur = { x: e.clientX, y: e.clientY };
  pointers.set(e.pointerId, cur);
  if (pointers.size === 1) {
    if (pointing) return; // the phone's own movement steers the view
    glide.track(cur.x - prev.x, cur.y - prev.y, performance.now());
    if (settings.view === "space") spaceCam.orbit(cur.x - prev.x, cur.y - prev.y);
    else cam.pan(cur.x - prev.x, cur.y - prev.y);
    dirty = true;
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist > 0) {
      if (settings.view === "space") spaceCam.zoom(d / pinchDist);
      else cam.zoom(d / pinchDist, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
    pinchDist = d;
    dirty = true;
  }
});
const endPointer = (e: PointerEvent) => {
  pointers.delete(e.pointerId);
  if (pointers.size === 0 && !prefersReducedMotion()) glide.release(performance.now()); else glide.stop();
  if (downAt && pointers.size === 0 && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6 && performance.now() - downAt.t < 500) {
    pick(e.clientX, e.clientY);
  }
  if (pointers.size < 2) pinchDist = 0;
  downAt = null;
};
glCanvas.addEventListener("pointerup", endPointer);
glCanvas.addEventListener("pointercancel", endPointer);
glCanvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  slew = null; pendingLook = null;
  const step = -Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode === 1 ? 33 : 1))) * 0.0018;
  if (prefersReducedMotion()) {
    if (settings.view === "space") spaceCam.zoom(Math.exp(step)); else cam.zoom(Math.exp(step), { x: e.clientX, y: e.clientY });
  } else { zoomPending += step; zoomAnchor = { x: e.clientX, y: e.clientY }; }
  dirty = true;
}, { passive: false });

// ---------------------------------------------------------------- UI wiring
// the Objects tab
const gallery = new Gallery((f) => showInSky(f), () => settings.red);
document.body.appendChild(gallery.el);
function showInSky(f: Famous): void {
  trail?.jump();
  setView("planetarium");
  const k = f.hip?.length ? hipIndex(f.hip[0]) : -1;
  if (k >= 0) { select(k); const p = starNow(k); goTo(p.ra, p.dec, 40); return; }
  if (f.dso) {
    const d = dso.find((o) => o.id === f.dso);
    if (d) { chooseDso(d); return; }
  }
  if (f.body) { const b = bodies.find((x) => x.name === f.body); if (b) { chooseBody(b); return; } }
  if (f.sky) goTo(f.sky[0], f.sky[1], 40);
}
function openObject(id: string): void {
  trail?.jump();
  setView("objects");
  void gallery.open(id);
}

const views = viewMenu($<HTMLElement>("#view-btn"), $<HTMLElement>("#views"));
const VIEW_NAMES: Record<View, string> = { map: "Sky map", planetarium: "Planetarium", horizon: "Tonight", space: "3D", objects: "Objects" };
const DEPTH_OF: Record<View, number> = { map: 0, horizon: 1, planetarium: 1, space: 2, objects: 3 };
let veil: Veil | null = null;
let lookedAt: { ra: number; dec: number; fov: number } | null = null; // where the planetarium was left
function setView(v: View): void {
  const from = settings.view;
  if (from === v || prefersReducedMotion() || !cat || intro.open || vr || from === "objects" || v === "objects" || pages.current) { changeView(v); return; }
  veil ??= new Veil([glCanvas, ovCanvas]);
  veil.cross(DEPTH_OF[v] - DEPTH_OF[from], () => { changeView(v); fitPad(true); if (!glLost) paint(performance.now()); });
}
/** The direction to open the planetarium on: the chosen star, what was on screen, where it was left, or else Orion. */
function planetariumStart(from: View): { ra: number; dec: number; fov: number } {
  if (selected >= 0 && cat) return { ...starNow(selected), fov: 60 };
  if (cam.mode === "horizon" && from === "horizon" && cat) return { ...vecToRadec(cam.centreVec()), fov: cam.fovDeg };
  if (cam.mode === "map" && from === "map" && cam.mapScale > 1.3 * mapStart()) { const c = cam.unproject(cam.cx, cam.cy); if (c) return { ...vecToRadec(c), fov: Math.max(20, Math.min(90, 200 / cam.mapScale)) }; }
  return lookedAt ?? { ra: 83.8, dec: 0, fov: 90 };
}
/** How far in the map opens: all of it, except on an upright screen, where that would be a small oval in a lot of black. */
function mapStart(): number {
  const free = innerHeight - cam.pad.t - cam.pad.b;
  return innerWidth < 720 && free > innerWidth ? Math.min(2.2, (free * 0.72) / (innerWidth * 0.48)) : 1;
}
function changeView(v: View): void {
  const from = settings.view;
  if (!listenBar.hidden) stopListening();
  if (from === "planetarium" && v !== from && cam.mode === "planetarium" && cat) lookedAt = { ...vecToRadec(cam.centreVec()), fov: cam.fovDeg };
  if (v === "objects" || settings.view === "objects") {
    gallery[v === "objects" ? "show" : "hide"]();
    document.body.classList.toggle("mode-objects", v === "objects");
  }
  slew = null; glide.stop(); zoomPending = 0;
  settings.view = v;
  if (!playPanel.hidden) togglePanel(playBtn, playPanel, false);
  settleSoon();
  document.body.classList.toggle("mode-space", v === "space");
  if (v !== "space") closeDepth(); else spaceTouched = performance.now();
  document.querySelectorAll<HTMLButtonElement>(".views button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === v)));
  views.name(VIEW_NAMES[v]);
  if (v === "objects" || v === "space") { stopMeteors(); stopMaker(); }
  if (v === "objects") {
    tours.stop();
    if (hunt) endHunt();
    document.body.classList.remove("mode-horizon");
    saveSettings(settings);
    renderDetails();
    return;
  }
  if (v === "space") {
    document.body.classList.remove("mode-horizon");
    void ensureNear();
    saveSettings(settings);
    dirty = true;
    renderDetails();
    return;
  }
  const start = v === "planetarium" ? planetariumStart(from) : null, was = v === "map" && from === "planetarium" && cat ? vecToRadec(cam.centreVec()) : null;
  cam.setMode(v);
  cam.frame = settings.galactic && v !== "horizon" ? "galactic" : "equatorial";
  if (start) { cam.lookAtRaDec(start.ra, start.dec); cam.fovDeg = start.fov; }
  if (v === "map") { fitPad(true); cam.mapScale = mapStart(); if (was) { cam.lookAtRaDec(was.ra, was.dec); cam.mapOffsetY *= 0.5; } }
  document.body.classList.toggle("mode-horizon", v === "horizon");
  if (v === "horizon") { if (!vr && !pointing) { toEvening(); void orientTonight(); } }
  else if (evening) { evening = false; followNow = true; cam.observer.date = new Date(); syncWhen(); }
  saveSettings(settings);
  dirty = true;
  renderDetails();
}
document.querySelectorAll<HTMLButtonElement>(".views button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view as View)));

type ToggleKey = "showLines" | "showNames" | "showGrid" | "galactic" | "red" | "showDso" | "showGaia" | "uhd";
function toggle(key: ToggleKey, value = !settings[key]): void {
  settings[key] = value;
  if (key === "galactic" && cam.mode !== "horizon" && settings.view !== "space") {
    const c = cam.centreVec();
    cam.frame = value ? "galactic" : "equatorial";
    const { ra, dec } = vecToRadec(c);
    cam.lookAtRaDec(ra, dec);
  }
  document.body.classList.toggle("red", settings.red);
  if (key === "red" && value) earn("night");
  if (key === "uhd") { setUhd(value); resize(); if (value) showToastText("4K quality is on. If things get slow, turn it off again."); }
  syncToggles();
  saveSettings(settings);
  dirty = true;
}
function syncToggles(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(settings[b.dataset.toggle as ToggleKey])));
}
document.querySelectorAll<HTMLButtonElement>("[data-toggle]").forEach((b) => b.addEventListener("click", () => toggle(b.dataset.toggle as ToggleKey)));

// "Find stars" panel
const finder = new Finder(() => cat, () => names, (i) => {
  if (settings.view === "space") setView("planetarium");
  select(i, true);
}, () => { document.body.classList.toggle("finder-open", !finder.el.hidden); dirty = true; });
document.body.appendChild(finder.el);
$<HTMLButtonElement>("#find").addEventListener("click", () => finder.toggle());

// pop-out panels: one open at a time; click outside or Escape closes
const pops: [HTMLButtonElement, HTMLElement][] = [];
// Dialogs opened from a tab go back to it when closed, and the keyboard's place goes in and out with them.
let fromTab: { tab: HubTab | null; el: HTMLElement | null; top: number } | null = null; // set while a card of a tab opens something
const dialogFrom = new WeakMap<HTMLElement, { tab: HubTab | null; el: HTMLElement | null; top: number }>();
function togglePanel(btn: HTMLButtonElement, panel: HTMLElement, open = panel.hidden): void {
  const dialog = panel.getAttribute("role") === "dialog", held = document.activeElement as HTMLElement | null;
  if (open && panel.hidden && (dialog || panel === playPanel)) dialogFrom.set(panel, dialog && fromTab ? fromTab : { tab: dialog && !playPanel.hidden ? hubTab : null, el: held && held !== document.body ? held : null, top: playPanel.scrollTop });
  for (const [b, p] of pops) if (p !== panel && !p.hidden) { p.hidden = true; b.setAttribute("aria-expanded", "false"); }
  panel.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
  syncHub();
  dirty = true;
  if (dialog && open) { if (!panel.querySelector(".pop-x")) addClose(panel); panel.tabIndex = -1; panel.focus({ preventScroll: true }); panel.scrollTop = 0; }
  else if (!open && (!document.activeElement || document.activeElement === document.body)) { const el = dialogFrom.get(panel)?.el; if (el?.isConnected && el.getClientRects().length) el.focus({ preventScroll: true }); else if (held && panel.contains(held)) btn.focus({ preventScroll: true }); }
}
function addClose(panel: HTMLElement): void {
  const x = document.createElement("button");
  x.className = "pop-x"; x.textContent = "✕"; x.setAttribute("aria-label", "Close");
  x.addEventListener("click", () => dismiss(panel));
  panel.prepend(x);
}
// on a phone these three cover the buttons that opened them, so they carry a cross too
for (const id of ["#layers", "#timepanel", "#placepanel"]) { addClose($<HTMLElement>(id)); $<HTMLElement>(`${id} .pop-x`).classList.add("phone-only"); }
/** Closes a panel the way a person does, with its cross or Escape: back to the tab it came from. */
function dismiss(panel: HTMLElement): void {
  const btn = pops.find(([, p]) => p === panel)?.[0]; if (!btn) return;
  const from = dialogFrom.get(panel);
  togglePanel(btn, panel, false);
  if (from?.tab) { openHub(from.tab); playPanel.scrollTop = from.top; if (from.el?.isConnected) from.el.focus({ preventScroll: true }); }
}
const layersBtn = $<HTMLButtonElement>("#layers-btn"), layersPanel = $<HTMLElement>("#layers");
const timeBtn = $<HTMLButtonElement>("#time-btn"), timePanel = $<HTMLElement>("#timepanel");
const placeBtn = $<HTMLButtonElement>("#place-btn"), placePanel = $<HTMLElement>("#placepanel");
pops.push([layersBtn, layersPanel], [timeBtn, timePanel], [placeBtn, placePanel]);
for (const [b, p] of pops) b.addEventListener("click", () => togglePanel(b, p));
document.addEventListener("pointerdown", (e) => {
  if (insideOpen()) return; // a tap in a window on top is not a tap beside the panel under it
  const t = e.target as Node;
  for (const [b, p] of pops) if (!p.hidden && !p.contains(t) && !b.contains(t) && p !== timePanel) togglePanel(b, p, false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") for (const [, p] of pops) if (!p.hidden) { dismiss(p); e.preventDefault(); break; } // one thing at a time: the handler below leaves it at that
});

// place and time
const when = $<HTMLInputElement>("#when");
function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function syncWhen(): void { when.value = toLocalInput(cam.observer.date); syncPlaceChip(); }
function syncPlaceChip(): void {
  const c = document.querySelector<HTMLSelectElement>("#city");
  const place = !c ? "" : c.value === "geo" ? spotName({ lat: cam.observer.latDeg, lon: cam.observer.lonDeg }, CITIES).replace(/^near /, "Near ") : c.options[c.selectedIndex]?.text ?? "";
  const d = cam.observer.date;
  const t = followNow ? "now" : evening ? `tonight ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : d.toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  $<HTMLSpanElement>("#place-text").textContent = `${place} · ${t}`;
  $<HTMLElement>("#gps-btn").setAttribute("aria-pressed", String(c?.value === "geo"));
}
when.addEventListener("change", () => {
  const d = new Date(when.value);
  if (!Number.isNaN(d.getTime())) { cam.observer.date = d; followNow = false; evening = false; syncPlaceChip(); dirty = true; }
});
$<HTMLButtonElement>("#now").addEventListener("click", () => { cam.observer.date = new Date(); followNow = true; evening = false; syncWhen(); dirty = true; });
$<HTMLButtonElement>("#tonight").addEventListener("click", () => {
  const d = new Date(); d.setHours(21, 0, 0, 0);
  cam.observer.date = d; followNow = false; evening = false; syncWhen(); dirty = true;
});
$<HTMLButtonElement>("#whatsup").addEventListener("click", () => {
  const noon = new Date(cam.observer.date);
  if (noon.getHours() < 12) noon.setDate(noon.getDate() - 1);  // after midnight: still "tonight"
  noon.setHours(12, 0, 0, 0);
  const place = city.value === "geo" ? "your location" : city.options[city.selectedIndex].text;
  const fmt = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  tonightShown = tonightHtml(tonight(cam.observer.latDeg, cam.observer.lonDeg, noon), place, fmt);
  selected = -1; selectedBody = ""; litConst = null;
  dirty = true;
  renderDetails();
});
const gpsBtn = $<HTMLButtonElement>("#gps-btn");
gpsBtn.addEventListener("click", () => { void useGps(true); });
$<HTMLButtonElement>("#compass-btn").addEventListener("click", () => { void startPointing(); });
const city = $<HTMLSelectElement>("#city");
city.value = settings.city;
city.addEventListener("change", () => {
  if (city.value === "geo") { void useGps(true); return; }
  const [la, lo] = city.value.split(",").map(Number);
  cam.observer.latDeg = la; cam.observer.lonDeg = lo;
  settings.city = city.value; saveSettings(settings); syncPlaceChip(); dirty = true;
  refreshCalendarSoon();
});
const CITIES = [...city.options].filter((o) => o.value !== "geo").map((o) => { const [lat, lon] = o.value.split(",").map(Number); return { name: o.text, lat, lon }; });
/** The sky for where you stand: the GPS position, and on a phone the way you're facing too. `asked`: from a tap, so questions are fine. */
let gpsBusy = false;
async function useGps(asked: boolean): Promise<void> {
  if (gpsBusy) return;
  gpsBusy = true; gpsBtn.classList.add("busy");
  const turn = settings.view === "horizon" ? heading(asked) : Promise.resolve(null); // first, while the tap still counts
  try {
    const at = keepSpot(await gps());
    cam.observer.latDeg = at.lat; cam.observer.lonDeg = at.lon;
    city.value = "geo"; settings.city = "geo"; saveSettings(settings);
    refreshCalendarSoon();
    if (asked) showToastText(`Your sky, ${spotName(at, CITIES)}`);
  } catch (e) {
    if (settings.city !== "geo") city.value = settings.city;
    if (asked) showToastText((e as GeolocationPositionError).code === 1 ? "Location is off for this site. Allow it in your browser, or pick a city." : "Your position could not be found. Pick a city instead.");
  } finally { gpsBusy = false; gpsBtn.classList.remove("busy"); syncPlaceChip(); dirty = true; }
  if (evening) toEvening(); // dark comes at another time there
  const az = await turn;
  if (az !== null && settings.view === "horizon" && !vr && !pointing) slew = { s: new Slew(cam.centre, { lon: -az, lat: cam.centre.lat }, cam.fovDeg, cam.fovDeg, prefersReducedMotion() ? 0 : 1100, performance.now()) };
}
/** Tonight means tonight: opened by day, it shows the sky once it gets dark. "Now" is a tap away, and leaving goes back to it. */
let toldEvening = false; // said once is enough
function toEvening(): void {
  if (settings.view !== "horizon" || vr || pointing || (!followNow && !evening)) return;
  const d = firstDark(cam.observer.latDeg, cam.observer.lonDeg, new Date());
  if (!d) { if (evening) { evening = false; followNow = true; cam.observer.date = new Date(); syncWhen(); dirty = true; } return; }
  if (!evening && !intro.open && !toldEvening) { toldEvening = true; showToastText(`It's still light, so this is your sky at ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} tonight`); }
  evening = true; followNow = false; cam.observer.date = d; syncWhen(); dirty = true;
}
/** Opening Tonight: use the position at once where it is allowed, and ask for it once where it isn't settled. */
async function orientTonight(): Promise<void> {
  const st = await gpsState();
  let before = false; try { before = localStorage.getItem("starmap.gpsAsked") === "1"; } catch { /* private mode */ }
  if (settings.view !== "horizon" || intro.open || st === "denied" || (st === "prompt" && before) || (st === "granted" && before && settings.city !== "geo")) return; // a city picked by hand stays
  try { localStorage.setItem("starmap.gpsAsked", "1"); } catch { /* private mode */ }
  await useGps(false);
}
const placeName = () => (city.value === "geo" ? "your location" : city.options[city.selectedIndex]?.text ?? "your place");
let calTimer: ReturnType<typeof setTimeout> | null = null;
function refreshCalendarSoon(): void {
  if (calTimer) clearTimeout(calTimer);
  calTimer = setTimeout(() => { calCache = null; renderLpCalendar(); if (!calPanel.hidden) renderCalendar($<HTMLElement>("#cal-list"), "all", 40); }, 300);
}

// time travel
const travelInput = $<HTMLInputElement>("#travel");
function syncTravelUi(): void {
  const label = $<HTMLSpanElement>("#travel-label");
  const years = Math.round(tt.years);
  if (Math.abs(years) >= MAX_YEARS) queueMicrotask(() => earn("deep-time")); // later: a link can start here, before the logbook is ready
  if (!years) label.textContent = "Today";
  else {
    const yr = Math.round(currentYear(cam.observer.date) + years);
    label.textContent = `${years > 0 ? "+" : "−"}${Math.abs(years).toLocaleString("en")} yr · ${yr <= 0 ? `${(1 - yr).toLocaleString("en")} BCE` : `${yr.toLocaleString("en")} CE`}`;
  }
  // never fight the user's thumb: only move the slider when they are not dragging it
  if (document.activeElement !== travelInput || tt.playing) travelInput.value = String(tt.sliderPosition());
  $<HTMLButtonElement>("#play").textContent = tt.playing && tt.direction > 0 ? "❚❚" : "▶";
  $<HTMLButtonElement>("#play-back").textContent = tt.playing && tt.direction < 0 ? "❚❚" : "◀";
  const tb = document.querySelector<HTMLButtonElement>("#time-btn");
  if (tb) { tb.classList.toggle("active", !!years); tb.title = years ? `Time travel: ${label.textContent}` : "Time travel (t)"; }
}
travelInput.addEventListener("input", () => { tt.setFromSlider(Number(travelInput.value)); syncTravelUi(); dirty = true; });
$<HTMLButtonElement>("#play").addEventListener("click", () => {
  if (tt.playing && tt.direction > 0) tt.pause(); else tt.play(1);
  syncTravelUi();
});
$<HTMLButtonElement>("#play-back").addEventListener("click", () => {
  if (tt.playing && tt.direction < 0) tt.pause(); else tt.play(-1);
  syncTravelUi();
});
$<HTMLSelectElement>("#speed").addEventListener("change", (e) => { tt.speed = Number((e.target as HTMLSelectElement).value); });
$<HTMLButtonElement>("#travel-reset").addEventListener("click", () => { tt.reset(); syncTravelUi(); dirty = true; });

// search
const searchBox = $<HTMLInputElement>("#search");
const results = $<HTMLUListElement>("#results");
function bodyHits(q: string): SolarBody[] {
  const t = q.trim().toLowerCase();
  return t.length >= 2 ? bodies.filter((b) => b.name.toLowerCase().startsWith(t)) : [];
}
/** Planets and deep-sky objects live in the sky views, not 3D or Objects. */
function toSkyView(): void { if (settings.view === "space" || settings.view === "objects") setView("planetarium"); }
function chooseBody(b: SolarBody, fov?: number): void {
  toSkyView();
  results.hidden = true;
  searchBox.blur();
  select(-1);
  selectedBody = b.name;
  goTo(b.ra, b.dec, fov);
  dirty = true;
  renderDetails();
}
function chooseDso(d: DeepSky): void {
  toSkyView();
  results.hidden = true;
  searchBox.blur();
  select(-1);
  selectedDso = d.id;
  if (!settings.showDso) toggle("showDso", true);
  goTo(d.ra, d.dec, cam.mode === "horizon" ? undefined : Math.min(cam.fovDeg, 40));
  dirty = true;
  renderDetails();
}
function chooseMark(m: Marker): void {
  toSkyView();
  results.hidden = true;
  searchBox.blur();
  select(-1);
  selectedMark = m.key;
  if (!settings.showGaia) toggle("showGaia", true);
  goTo(m.ra, m.dec, cam.mode === "horizon" ? undefined : Math.min(cam.fovDeg, 30));
  renderDetails();
}
// The big NGC/IC list is ~200 kB, so it loads the first time someone uses the search box.
let deepSky: DeepSky[] = [];
let deepSkyLoad: Promise<void> | null = null;
function ensureDeepSky(): Promise<void> {
  deepSkyLoad ??= fetch(`${DATA}/deepsky.json`).then((r) => (r.ok ? r.json() : null))
    .then((j) => prepareDeepSky(parseDeepSky(j))).then((l) => { deepSky = l; for (const b of boxes) if (document.activeElement === b.input && b.input.value.trim()) b.show(); })
    .catch(() => { deepSkyLoad = null; });
  return deepSkyLoad;
}

function chooseDeep(d: DeepSky): void {
  if (!dso.includes(d) && !dso.some((x) => x.id === d.id)) dso.push(d); // drawn and described like the Messier objects
  chooseDso(dso.find((x) => x.id === d.id) ?? d);
}

/** A constellation picked from search: the figure lights up and its card lists its named stars. */
function chooseConstellation(c: Constellation, via?: string): void {
  toSkyView();
  results.hidden = true;
  searchBox.blur();
  select(-1);
  litConst = c.id;
  litVia = via ?? "";
  if (!settings.showLines) toggle("showLines", true);
  if (c.label) goTo(c.label[0], c.label[1], constellationSpan(c));
  dirty = true;
  renderDetails();
}

function constellationHtml(id: string): string {
  const figs = constellations.filter((f) => f.id === id);
  const f = figs[0] as (ConstellationFigure & { genitive?: string; english?: string }) | undefined;
  if (!f) return "";
  const name = figs.length > 1 ? f.name.replace(/\s+\S+$/, "") : f.name;
  const abbr = fold(id);
  const stars = names.filter((e) => bayerOf(e.bayer).endsWith(` ${abbr}`) && cat && e.index < cat.count)
    .sort((a, b) => cat!.g[a.index] - cat!.g[b.index]).slice(0, 8);
  const sub = [litVia ? `${litVia} is part of it` : f.english && f.english !== name ? `“${f.english}”` : "", `Constellation · ${id}`, f.genitive ? `genitive ${f.genitive}` : ""].filter(Boolean).join(" · ");
  const esc = (t: string) => t.replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]!);
  const list = stars.length ? `<div class="const-stars">${stars.map((e) => `<button data-star="${e.index}"><b>${esc(e.name || e.bayer)}</b><span>${esc(e.bayer)} · mag ${cat!.g[e.index].toFixed(1)}</span></button>`).join("")}</div>` : "";
  return `<h2>${esc(name)}</h2><div class="sub${sub.startsWith("“") ? " hangs" : ""}">${esc(sub)}</div>
${stars.length ? `<p>Its brightest named stars:</p>${list}` : `<p>None of its stars has a common name.</p>`}
<div class="links"><button data-read="${esc(name)} (constellation)">Read about ${esc(name)}</button><button data-share-con="${esc(name)}">Share</button></div>`;
}
$<HTMLElement>("#details-body").addEventListener("click", (e) => {
  const read = (e.target as HTMLElement).closest<HTMLElement>("[data-read]");
  if (read) { openArticle(read.dataset.read!.replace(/ \(constellation\)$/, ""), read.dataset.read); return; }
  const con = (e.target as HTMLElement).closest<HTMLElement>("[data-share-con]")?.dataset.shareCon;
  if (con) { void shareLink(con, constellationPage(con)); return; }
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-star]");
  if (b) select(Number(b.dataset.star), true);
});

/** Faint Gaia stars live in tiles that load on demand: go to where the id says the star is, then pick it out. */
let gaiaLookup = 0;
function findGaiaStar(id: bigint): boolean {
  const pos = gaiaIdPosition(id);
  if (!pos || !cat) return false;
  for (let i = 0; i < cat.count; i++) if (cat.ids[i] === id) { choose(i); return true; }
  toSkyView();
  results.hidden = true;
  searchBox.blur();
  select(-1);
  goTo(pos.ra, pos.dec, cam.mode === "planetarium" || cam.mode === "horizon" ? 1.5 : 3);
  const ticket = ++gaiaLookup, t0 = performance.now();
  const look = () => {
    if (ticket !== gaiaLookup) return;
    for (const t of loadedTiles.values()) {
      const c = t.cat;
      for (let i = 0; i < c.count; i++) if (c.ids[i] === id) { selTile = { cat: c, i }; dirty = true; renderDetails(); return; }
    }
    if (performance.now() - t0 < 15000) setTimeout(look, 400);
    else {
      const el = document.getElementById("toast");
      if (el) { el.textContent = `Gaia ${id} isn't in this map, which shows stars to G 13. This is where its id puts it.`; el.hidden = false; setTimeout(() => (el.hidden = true), 6000); }
    }
  };
  setTimeout(look, 600);
  return true;
}

/** Every name that can be found, for a word that matches nothing as it is spelt. */
function* everyName(): Generator<string> {
  for (const n of ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"]) yield n;
  for (const e of names) if (e.name) yield e.name;
  for (const c of constellations as Constellation[]) yield c.name;
  for (const f of FAMOUS) yield f.name;
  for (const d of dso) if (d.name) yield d.name;
}
/** What was typed, on the sky and on the site; then an offer to read about it. */
function gather(q: string): Found[] {
  const sky = gatherSky(q), site = thingHits(q);
  // the best of the site's own things first when the words fit them better than anything in the sky
  const all = [...sky.map((f, i) => ({ f, k: (f.note === "did you mean this?" ? 5 : f.score) + i * 0.001 })), ...site.map((f) => ({ f, k: f.score }))].sort((a, b) => a.k - b.k).map((x) => x.f);
  const t = q.trim(), out = all.slice(0, 11);
  if (t.length > 2 && /\p{L}{3}/u.test(t) && !/^(gaia|hip|ngc|ic|m)\s*\d/i.test(t)) out.push({ label: `Read about “${t}”`, note: "Wikipedia", score: 9, group: 9, icon: "read", act: () => openArticle(t[0].toUpperCase() + t.slice(1), t) });
  return out;
}
/** What it is in the sky, then what it is also called, then the nearest spelling. */
function gatherSky(q: string): Found[] {
  const also = alsoKnown(q), hits = gatherAs(q);
  if (also) { const l = gatherAs(also.name).slice(0, 3); return [...l.map((f, i) => (i ? f : { ...f, label: `${f.label}: ${also.via}` })), ...hits.filter((h) => !l.some((x) => x.label === h.label))].slice(0, 10); }
  if (hits.length || !cat) return hits;
  return nearest(q, everyName()).flatMap((n) => gatherAs(n).slice(0, 1)).filter((f, i, l) => l.findIndex((x) => x.label === f.label) === i).map((f) => ({ ...f, note: "did you mean this?" }));
}
function gatherAs(q: string): Found[] {
  if (!cat) return [];
  const t = q.trim();
  if (!t) return [];
  const out: Found[] = [];
  for (const b of bodyHits(t)) out.push({ label: b.name, note: b.name === "Sun" || b.name === "Moon" ? "" : "planet", score: fold(b.name) === fold(t) ? 0 : 1, group: 0, icon: "sky", act: () => chooseBody(b) });
  for (const h of searchConstellations(t, constellations as Constellation[])) {
    const name = h.c.name.replace(/^Serpens \S+$/, "Serpens");
    if (out.some((o) => o.label === name && o.group === 1)) continue;
    out.push({ label: h.via ? `${h.via} (${name})` : name, note: h.via ? "star pattern" : "constellation", score: h.score, group: 1, act: () => chooseConstellation(h.c, h.via) });
  }
  // stars: common names, then Bayer names ("alpha centauri"), HIP numbers and coordinates
  const key = bayerKey(t, constellations as Constellation[]);
  const starIdx = new Set<number>();
  if (key) for (const e of names) if (bayerOf(e.bayer) === key && starIdx.size < 4) {
    starIdx.add(e.index);
    out.push({ label: e.name ? `${e.name} (${e.bayer})` : e.bayer, note: `mag ${cat.g[e.index].toFixed(1)}`, score: 0, group: 2, act: () => choose(e.index) });
  }
  const gid = gaiaIdFromQuery(t);
  if (gid !== null && gid > 1_000_000n) {
    out.push({ label: `Gaia DR4 ${gid}`, note: "find this star", score: 0, group: 2, act: () => { findGaiaStar(gid); } });
  } else {
    for (const h of search(t, cat, names)) {
      if (starIdx.has(h.index)) continue;
      starIdx.add(h.index);
      const n = names.find((e) => e.index === h.index);
      const exact = !!n && (fold(n.name) === fold(t) || fold(n.bayer) === fold(t));
      const inside = !!n && !exact && ![n.name, n.bayer].some((x) => fold(x).startsWith(fold(t))); // "iss" is in Meissa, but is not what it starts with
      out.push({ label: h.label, note: `mag ${cat.g[h.index].toFixed(1)}`, score: exact ? 0 : inside ? 2 : 1, group: 2, act: () => choose(h.index) });
    }
  }
  for (const h of searchDeepSky(t, [dso, deepSky])) out.push({ label: h.d.name === h.d.id ? h.d.id : `${h.d.name} (${h.d.id})`, note: h.d.kind, score: h.score, group: 3, act: () => chooseDeep(h.d) });
  // famous objects with a 3D model ("Proxima Centauri", "Sagittarius A*", the simulations…)
  const ft = fold(t);
  if (ft.length >= 3) for (const f of FAMOUS) {
    const n = fold(f.name.replace(/^The /, ""));
    const sc = n === ft ? 0 : n.startsWith(ft) ? 1 : ft.length >= 4 && n.includes(ft) ? 3 : 9;
    if (sc < 9) out.push({ label: f.name, note: "3D model", score: sc + 0.5, group: 5, icon: "page", act: () => { results.hidden = true; searchBox.blur(); openObject(f.id); } });
  }
  for (const m of gaia?.search(t) ?? []) out.push({ label: m.label, note: m.kind === "bh" ? "black hole (Gaia)" : "planet (Gaia)", score: fold(m.label) === fold(t) ? 0 : 1.5, group: 4, act: () => chooseMark(m) });
  return out.sort((a, b) => a.score - b.score || a.group - b.group).slice(0, 10);
}

function choose(i: number): void {
  if (settings.view === "objects") setView("planetarium");
  results.hidden = true;
  searchBox.blur();
  if (settings.view === "space" && near && cat) {
    const id = cat.ids[i];
    const j = near.ids.indexOf(id);
    if (j >= 0) { nearSelected = j; dirty = true; renderDetails(); return; }
    setView("planetarium");
  }
  select(i, true);
}
/** Things on the site, for a word typed: tours, lessons, games, pages, settings, films, badges and cities. */
const ICON_OF: Record<string, string> = { view: "sky", tour: "tour", lesson: "tour", game: "game", tool: "page", page: "page", setting: "setting", film: "tour", place: "place", badge: "star" };
let moreThings: Thing[] | null = null;
function siteThings(): Thing[] {
  moreThings ??= [
    ...TOURS.map((t): Thing => ({ kind: "tour", label: t.title, go: `tour:${t.id}`, words: `guided tour ${t.blurb} ${t.steps.map((x) => x.title).join(" ")}` })),
    ...LESSONS.map((t): Thing => ({ kind: "lesson", label: t.title, go: `tour:${t.id}`, words: `lesson sky school ${t.blurb}` })),
    ...BADGES.map((b): Thing => ({ kind: "badge", label: b.name, go: `badge:${b.id}`, words: "badge medal" })),
    ...[...city.querySelectorAll("option")].filter((o) => o.value !== "geo").map((o): Thing => ({ kind: "place", label: o.text, go: `city:${o.value}`, words: "sky over tonight city" })),
    ...THINGS,
  ];
  return moreThings;
}
function thingFound(t: Thing, score: number): Found {
  return { label: t.label, note: t.kind === "setting" && t.go.startsWith("toggle:") ? (settings[t.go.slice(7) as ToggleKey] ? "turn off" : "turn on") : t.kind === "place" ? "sky from here" : KIND_NOTE[t.kind], score, group: 6, icon: ICON_OF[t.kind], act: () => goThing(t.go) };
}
function thingHits(q: string): Found[] {
  const out: Found[] = [];
  const of = q.trim().toLowerCase().replace(/s$/, ""); // "tours", "games": all of that kind
  for (const t of siteThings()) { const s = of === t.kind && of.length > 3 ? 0.5 : fits(q, t.label, t.words, translateNow(t.label)); if (s !== null) out.push(thingFound(t, s + (t.kind === "badge" ? 2.6 : t.kind === "place" ? 0.6 : 0.2))); }
  return out.sort((a, b) => a.score - b.score).slice(0, 6);
}
function goThing(go: string): void {
  const [what, arg = ""] = go.split(/:(.*)/s);
  if (what === "view") setView(arg as View);
  else if (what === "game") startGame(arg);
  else if (what === "page") { openPage(arg as PageName); }
  else if (what === "hub") openHub(arg as HubTab);
  else if (what === "tour") { if (hunt) endHunt(); tours.start(arg); }
  else if (what === "toggle") { toggle(arg as ToggleKey); const t = THINGS.find((x) => x.go === go); showToastText(`${t?.label ?? ""}: ${settings[arg as ToggleKey] ? "on" : "off"}`); }
  else if (what === "panel") { if (arg === "place") { if (settings.view !== "horizon") setView("horizon"); togglePanel(placeBtn, placePanel, true); } else if (arg === "time") { toSkyView(); togglePanel(timeBtn, timePanel, true); } else togglePanel(layersBtn, layersPanel, true); }
  else if (what === "city") { if (settings.view !== "horizon") setView("horizon"); city.value = arg; city.dispatchEvent(new Event("change")); }
  else if (what === "gps") { if (settings.view !== "horizon") setView("horizon"); void useGps(true); }
  else if (what === "tonight") { if (settings.view !== "horizon") setView("horizon"); $<HTMLButtonElement>("#whatsup").click(); }
  else if (what === "vr") openVrSheet();
  else if (what === "finder") { toSkyView(); if (!finder.open) finder.toggle(); }
  else if (what === "badge") { badgeShown = arg; openHub("badges"); renderBadges(); }
  else if (what === "shot") { if (settings.view === "objects") setView("planetarium"); $<HTMLButtonElement>("#sky-shot").click(); }
  else if (what === "help") { if (!helpShown) showHelp(); }
  else if (what === "intro") openIntro();
}
const OFFERS = ["tour:highlights", "tour:deep", "view:horizon", "page:satellites", "game:daily", "vr"];
const searchDeps: SearchDeps = {
  gather, offers: () => OFFERS.flatMap((g) => { const t = siteThings().find((x) => x.go === g); return t ? [thingFound(t, 0)] : []; }),
  wake: () => { updateBodies(); void ensureDeepSky(); },
  leave: () => {
    if (searchAll.open) searchAll.close();
    if (pages.current) { hubBack = null; pages.close(); }
    if (intro.open) intro.hide();
    for (const [b, p] of pops) if (!p.hidden) togglePanel(b, p, false);
    if (tours.tour) tours.stop();
    if (scale) closeScale();
  },
};
const searchAll = $<HTMLDialogElement>("#searchall");
const boxes = [new SearchBox(searchBox, results, searchDeps), new SearchBox($<HTMLInputElement>("#intro-search"), $<HTMLElement>("#intro-results"), searchDeps), new SearchBox($<HTMLInputElement>("#all-search"), $<HTMLElement>("#all-results"), searchDeps)];
/** The search window, over whatever is open. */
function openSearch(): void {
  if (searchAll.open || vr) return;
  if (intro.open) { boxes[1].open(); boxes[1].input.scrollIntoView({ block: "center" }); return; }
  boxes[2].input.value = "";
  searchAll.showModal(); boxes[2].open();
}
searchAll.addEventListener("click", (e) => { if (e.target === searchAll || (e.target as HTMLElement).closest(".sa-close")) searchAll.close(); });
document.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("[data-search]")) openSearch(); });
document.addEventListener("keydown", (e) => {
  const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement;
  const bar = !intro.open && !pages.current && playPanel.hidden && !tours.tour && $<HTMLElement>(".topbar").offsetParent !== null;
  if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey) || (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) { e.preventDefault(); if (insideOpen()) return; if (bar) boxes[0].open(); else openSearch(); }
}, true);

$<HTMLElement>("#details-media").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-action=open3d]");
  if (b?.dataset.id) openObject(b.dataset.id);
});
$<HTMLElement>("#details-body").addEventListener("click", (e) => {
  const read = (e.target as HTMLElement).closest<HTMLElement>("[data-read]");
  if (read) { openArticle(read.dataset.read!.replace(/ \(constellation\)$/, ""), read.dataset.read); return; }
  const term = (e.target as HTMLElement).closest<HTMLElement>(".term");
  if (term?.dataset.term) {
    const key = term.dataset.term, open = term.getAttribute("aria-expanded") !== "true";
    if (open) openTerms.add(key); else openTerms.delete(key);
    showTerm(key, open);
    return;
  }
  if ((e.target as HTMLElement).closest("[data-action=fly]") && nearSelected >= 0) flyTo(nearSelected);
});
$<HTMLButtonElement>("#home").addEventListener("click", () => flyTo(-1));
glCanvas.addEventListener("dblclick", (e) => {
  if (settings.view !== "space" || !near) return;
  const i = pickNear(spaceCam, near, e.clientX, e.clientY);
  if (i >= 0) { nearSelected = i; renderDetails(); flyTo(i); }
});
const detailsFold = foldable($<HTMLElement>("#details"), { onChange: () => { dirty = true; }, onPullAway: () => $<HTMLButtonElement>("#close-details").click() });
$<HTMLElement>("#details-media").addEventListener("click", (e) => { if (!detailsFold.open && innerWidth <= 720) { e.stopPropagation(); detailsFold.set(true); } }, true);
foldable($<HTMLElement>("#tourcard"), { open: true, onChange: () => { dirty = true; } });
$<HTMLButtonElement>("#close-details").addEventListener("click", () => { select(-1); nearSelected = -1; tonightShown = ""; helpShown = false; renderDetails(); });
function showHelp(): void { helpShown = !helpShown; renderDetails(); }
$<HTMLButtonElement>("#help").addEventListener("click", showHelp);
$<HTMLButtonElement>("#help-2").addEventListener("click", () => { togglePanel(layersBtn, layersPanel, false); showHelp(); });

/** Escape leaves whatever is going on over the sky; true if there was something to leave. */
function leaveActivity(): boolean {
  if (vr) exitVr();
  else if (pointing) stopPointing();
  else if (tours.tour) tours.stop();
  else if (quiz) endQuiz();
  else if (hunt) endHunt();
  else if (!listenBar.hidden) stopListening();
  else if (meteors) stopMeteors();
  else if (maker) { if (!maker.lines.some((l) => l.length)) stopMaker(); } // never throw away a drawing
  else if (depth) closeDepth();
  else return false;
  return true;
}
addEventListener("keydown", (e) => {
  if (intro.open || pages.current) return; // the title screen and the full-screen pages handle their own keys
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return; // Ctrl+C is copy, not "constellation lines"
  const k = e.key;
  if (k === " " && (e.target as HTMLElement).closest?.("button, a, summary, [role=tab]")) return; // Space presses the focused button
  if (k === "/" || searchAll.open) return; // search has its own keys
  if (k === "1") setView("map");
  else if (k === "2") setView("planetarium");
  else if (k === "3") setView("horizon");
  else if (k === "4") setView("space");
  else if (k === "5") setView("objects");
  else if (k === "c") toggle("showLines");
  else if (k === "m") toggle("showDso");
  else if (k === "?") showHelp();
  else if (k === "f") finder.toggle();
  else if (k === "l") togglePanel(layersBtn, layersPanel);
  else if (k === "t") togglePanel(timeBtn, timePanel);
  else if (k === "n") toggle("showNames");
  else if (k === "g") toggle("showGrid");
  else if (k === "r") toggle("red");
  else if (k === " ") { tt.toggle(); syncTravelUi(); e.preventDefault(); }
  else if (k === "Escape" && (e.defaultPrevented || leaveActivity())) return;
  else if (k === "Escape") { select(-1); nearSelected = -1; tonightShown = ""; helpShown = false; renderDetails(); }
  else if (settings.view === "objects") return; // the keys below move the sky, which is hidden here
  else if (k === "+" || k === "=") { if (settings.view === "space") spaceCam.zoom(1.25); else cam.zoom(1.25); dirty = true; }
  else if (k === "-") { if (settings.view === "space") spaceCam.zoom(0.8); else cam.zoom(0.8); dirty = true; }
  else if ((k === "w" || k === "s") && settings.view === "space" && !flight) {
    const { f } = spaceCam.basis();
    const step = Math.max(0.2, spaceCam.dist * 0.08) * (k === "w" ? 1 : -1);
    spaceCam.target = [spaceCam.target[0] + f[0] * step, spaceCam.target[1] + f[1] * step, spaceCam.target[2] + f[2] * step];
    atStar = -2; updateHud(); dirty = true;
  }
  else if (k.startsWith("Arrow") && settings.view === "space") {
    spaceCam.orbit(k === "ArrowLeft" ? 20 : k === "ArrowRight" ? -20 : 0, k === "ArrowUp" ? 20 : k === "ArrowDown" ? -20 : 0);
    dirty = true; e.preventDefault();
  }
  else if (k.startsWith("Arrow")) {
    const s = 40;
    cam.pan(k === "ArrowLeft" ? s : k === "ArrowRight" ? -s : 0, k === "ArrowUp" ? s : k === "ArrowDown" ? -s : 0);
    dirty = true; e.preventDefault();
  }
});
addEventListener("resize", resize);

// ---------------------------------------------------------------- full-screen pages: satellites, planetary systems, news
let hubBack: HubTab | null = null;
const pages = new Pages({
  data: DATA,
  place: () => ({ lat: cam.observer.latDeg, lon: cam.observer.lonDeg, name: placeName() }),
  backdrop: () => {
    if (!cat) return null;
    const pick: number[] = [];
    for (let i = 0; i < cat.count; i++) if (cat.g[i] < 6.5) pick.push(i);
    const dir = new Float32Array(3 * pick.length), mag = new Float32Array(pick.length), rgb = new Uint32Array(pick.length);
    pick.forEach((i, k) => { dir.set(radecToVec(cat!.ra[i], cat!.dec[i]), 3 * k); mag[k] = cat!.g[i]; rgb[k] = cat!.rgb[i]; });
    return { dir, mag, rgb };
  },
  goTo: (ra, dec, label) => { trail?.jump(); togglePanel(playBtn, playPanel, false); if (settings.view === "objects" || settings.view === "space") setView("planetarium"); goTo(ra, dec, 25); showToastText(label); },
  opened: (p) => { if (p !== "films") earn(p === "news" ? "reader" : p); },
  did: (badge, item) => { if (item === undefined) earn(badge); else count(badge, item); },
  closed: () => { dirty = true; if (hubBack) { const t = hubBack; hubBack = null; openHub(t, true); } },
});
function openPage(p: PageName): void {
  if (intro.open) intro.hide();
  tours.stop(); if (hunt) endHunt(); endQuiz(); stopMaker(); stopMeteors(); narrator.stop();
  for (const [b, pop] of pops) if (!pop.hidden) togglePanel(b, pop, false);
  void pages.open(p);
}
document.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-page]"); if (b) openPage(b.dataset.page as PageName); });
$<HTMLElement>("#deep [data-game-open]").addEventListener("click", () => openScale());
$<HTMLElement>("#deep [data-depth]").addEventListener("click", () => openDepth());
$<HTMLElement>("#deep [data-intro-space]").addEventListener("click", () => { if (depth) closeDepth(); else if (near) flyTo(-1); });

// ---------------------------------------------------------------- guided tours
const tourCard = $<HTMLElement>("#tourcard");
const hipIndex = (hip: number): number => names.find((n) => n.hip === hip)?.index ?? (cat ? cat.hip.indexOf(hip) : -1);
let tourStep = 0; // bumps on every step, so a slow step that finishes late does nothing
// cinematic touches: letterbox, a spotlight on the stop, a title card, a progress bar and optional narration
const cine = $<HTMLElement>("#cine");
const stage = new TourStage($<HTMLElement>("#tourstage"), () => settings.red);
let tourLook: { cast: Set<number>; figure: string | null; path: Vec3[] | null; turning: boolean; since: number } | null = null; // what the sky shows for this stop
let dive: ReturnType<typeof setTimeout> | null = null;
let tourTarget: { ra: number; dec: number } | null = null;
let lastSpot = "";
// Narration: phrase by phrase with pauses, the caption following along, the tour moving on when the voice finishes.
const narrator = new Narrator();
const ambience = new Ambience();
const canSpeak = narrator.can;
let narrate = canSpeak && narrator.settings.on;
const voiceBtn = $<HTMLButtonElement>("#tour-voice");
voiceBtn.hidden = !canSpeak;
voiceBtn.setAttribute("aria-pressed", String(narrate));
let stepPhrases: Phrase[] = [];
let afterVoice: ReturnType<typeof setTimeout> | null = null;
voiceBtn.addEventListener("click", () => {
  narrate = !narrate;
  narrator.settings.on = narrate;
  saveVoiceSettings(narrator.settings);
  voiceBtn.setAttribute("aria-pressed", String(narrate));
  tours.manual = narrate;
  if (!narrate) { narrator.stop(); markPhrase(-1); tours.reschedule(); }
  else if (tours.tour) speakStep();
});
/** Estimated reading time of the stop at the chosen speed, for the progress bar. */
const phraseSeconds = (ps: Phrase[]) => ps.reduce((t, p) => t + p.text.length / (14.5 * p.rate * narrator.settings.speed) + p.pause / 1000, 0) + 1.3;
function markPhrase(i: number): void {
  document.querySelectorAll<HTMLElement>("#tour-text [data-p]").forEach((el) => el.classList.toggle("now", Number(el.dataset.p) === i));
}
function speakStep(): void {
  if (afterVoice) { clearTimeout(afterVoice); afterVoice = null; }
  if (!narrate || !canSpeak || !tours.tour) return;
  const mine = tourStep, st = tours.tour.steps[tours.step];
  stepPhrases = phrases(st.title, st.text);
  // the first stop opens with the tour's name, as a presenter would
  const lead = tours.step === 0 ? phrases(tours.tour.title, "").map((p) => ({ ...p, pause: 900, rate: 0.92 })) : [];
  restartProgress(phraseSeconds([...lead, ...stepPhrases]));
  ambience.duck(true);
  narrator.say([...lead, ...stepPhrases], (i) => markPhrase(i - lead.length), () => {
    ambience.duck(false);
    markPhrase(-1);
    // a breath after the last word, then on to the next stop
    afterVoice = setTimeout(() => { if (mine === tourStep && tours.playing && tours.tour) tours.next(); }, 1300);
  });
}
function renderTourText(text: string): void {
  // one span per spoken phrase (after the title), so the caption can follow the voice
  const el = $<HTMLElement>("#tour-text");
  const ps = phrases("", text);
  if (!narrate || ps.length < 2) { el.textContent = text; return; }
  el.textContent = "";
  ps.forEach((p, k) => {
    const s = document.createElement("span");
    s.dataset.p = String(k + 1); // phrase 0 is the title
    s.textContent = p.shown + (k < ps.length - 1 ? " " : "");
    el.appendChild(s);
  });
}
function restartProgress(seconds: number): void {
  const bar = $<HTMLElement>(".tour-progress i");
  bar.style.animation = "none";
  void bar.offsetWidth;
  bar.style.animation = `tour-fill ${seconds}s linear forwards`;
  bar.style.animationPlayState = tours.playing ? "running" : "paused";
}
function showTitleCard(title: string, blurb: string): void {
  cine.querySelector(".cine-name")!.textContent = title;
  cine.querySelector(".cine-blurb")!.textContent = blurb;
  cine.classList.remove("titled"); void cine.offsetWidth; cine.classList.add("titled");
}
/** Where the stop should sit: in the part of the screen the words leave free. */
function tourOffset(): { dx: number; dy: number } {
  return innerWidth <= 720 ? { dx: 0, dy: -innerHeight * 0.2 } : { dx: Math.min(330, innerWidth * 0.17), dy: 0 };
}
/** The direction to point the camera so that a place on the sky lands off the middle by that much. */
function aimBeside(ra: number, dec: number, fov: number): { ra: number; dec: number } {
  if (cam.mode !== "planetarium") return { ra, dec };
  const { dx, dy } = tourOffset(), keep = { ...cam.centre }, f = cam.fovDeg;
  cam.lookAtRaDec(ra, dec); cam.fovDeg = fov;
  const v = cam.unproject(cam.cx - dx, cam.cy - dy);
  cam.centre = keep; cam.fovDeg = f;
  return v ? vecToRadec(v) : { ra, dec };
}
/** Once the sky has settled on a stop, dive in: its model comes up from that very point. */
function diveTo(model: string, wait: number): void {
  const mine = tourStep, still = prefersReducedMotion();
  stage.prepare(model);
  dive = setTimeout(() => {
    dive = null;
    if (mine !== tourStep || !tours.tour) return;
    let at = { x: innerWidth / 2 + tourOffset().dx, y: innerHeight / 2 + tourOffset().dy };
    if (tourTarget && settings.view === "planetarium") {
      const p = cam.project(radecToVec(tourTarget.ra, tourTarget.dec));
      if (p) at = p;
      const near = Math.max(2.5, cam.fovDeg * 0.22), to = aimBeside(tourTarget.ra, tourTarget.dec, near);
      if (!still) goTo(to.ra, to.dec, near, 1900);
    }
    void stage.show(model, at, still).then((ok) => { if (ok && mine === tourStep) { document.body.classList.add("tour-close"); cine.classList.remove("spot"); } });
  }, still ? 200 : wait);
}
function renderFacts(facts: [string, string][] | undefined): void {
  $<HTMLElement>("#tour-facts").innerHTML = (facts ?? []).slice(0, 3).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
}
/** Keep the ring on the stop as the camera moves. */
function placeSpotlight(): void {
  let x = cam.cx, y = cam.cy, on = settings.view !== "space" && !stage.shown;
  if (tourTarget && settings.view !== "space") {
    const p = cam.project(radecToVec(tourTarget.ra, tourTarget.dec));
    if (p) { x = p.x; y = p.y; } else on = false;
  } else if (settings.view !== "space") on = false;
  const key = `${Math.round(x)},${Math.round(y)},${on}`;
  if (key === lastSpot) return;
  lastSpot = key;
  cine.style.setProperty("--sx", `${x}px`);
  cine.style.setProperty("--sy", `${y}px`);
  cine.classList.toggle("spot", on);
}

const tours = new TourPlayer(async (step, i, t) => {
  const mine = ++tourStep;
  if (!document.body.classList.contains("touring")) showTitleCard(t.title, t.blurb);
  document.body.classList.add("touring");
  tours.manual = narrate;
  tours.secondsPerStep = step.model ? 14 : 11; // time to arrive, look and read
  if (narrate) {
    if (i > 0) ambience.chime();
    if (narrator.settings.ambience) ambience.start();
    speakStep();
  } else restartProgress(tours.secondsPerStep);
  tourTarget = null;
  if (dive) { clearTimeout(dive); dive = null; }
  stage.hide();
  document.body.classList.remove("tour-close");
  const hips = (l: number[] | undefined) => (l ?? []).map(hipIndex).filter((k) => k >= 0);
  tourLook = { cast: new Set(hips(step.cast)), figure: step.figure ?? null, turning: !!step.turning, since: performance.now(),
    path: step.path ? hips(step.path).map((k) => { const p = starNow(k); return radecToVec(p.ra, p.dec); }) : null };
  tourCard.hidden = false;
  tourCard.classList.remove("fresh"); void tourCard.offsetWidth; tourCard.classList.add("fresh");
  $<HTMLElement>("#tour-name").textContent = t.title;
  $<HTMLElement>("#tour-count").textContent = `${i + 1} of ${t.steps.length}`;
  $<HTMLElement>("#tour-title").textContent = step.title;
  renderTourText(step.text);
  renderFacts(step.facts ?? (step.model ? stageModel(step.model)?.facts : undefined));
  $<HTMLElement>("#tour-dots").innerHTML = t.steps.map((st, k) => `<button data-stop="${k}" class="${k === i ? "on" : k < i ? "past" : ""}" aria-label="${esc(st.title)}" title="${esc(st.title)}"${k === i ? ' aria-current="step"' : ""}></button>`).join("");
  $<HTMLElement>("#tour-next span").textContent = i === t.steps.length - 1 ? "Finish" : "Next";
  $<HTMLButtonElement>("#tour-back").disabled = i === 0;
  syncTourPlay();
  if (settings.view !== step.view) setView(step.view);
  setTimeout(() => { if (mine === tourStep && tours.tour) stage.prepare(t.steps[i + 1]?.model); }, 6000);
  const tg = step.target;
  if (!tg) return;
  if ("fly" in tg) {
    await ensureNear();
    if (!near || mine !== tourStep || !tours.tour) return;
    const j = tg.fly === "sun" ? -1 : Array.from(near.hip).indexOf(tg.fly);
    flight = null;
    nearSelected = j;
    flyTo(j);
    if (step.model) diveTo(step.model, 3300);
    return;
  }
  // swing over to the stop, set beside the words, with its constellation picked out
  const swing = (ra: number, dec: number) => {
    const fov = step.model ? 56 : step.fov ?? 50; // wide enough to know the constellation before the dive
    tourTarget = { ra, dec };
    const to = aimBeside(ra, dec, fov);
    goTo(to.ra, to.dec, fov, 1700);
    if (step.model) diveTo(step.model, i === 0 ? 4200 : 3100);
  };
  if ("look" in tg) { select(-1); swing(tg.look[0], tg.look[1]); return; }
  if ("star" in tg) {
    const k = hipIndex(tg.star);
    if (k < 0) return;
    select(-1);
    const p = starNow(k);
    swing(p.ra, p.dec);
    return;
  }
  const d = dso.find((o) => o.id === tg.dso);
  if (d) {
    select(-1);
    swing(d.ra, d.dec);
  }
}, (finished, t) => {
  tourStep++;
  tourCard.hidden = true;
  if (finished) {
    const lesson = LESSONS.find((l) => l.id === t.id);
    if (lesson) {
      logbook.unlock(`lesson:${lesson.id}`);
      earn("student");
      if (LESSONS.every((l) => logbook.has(`lesson:${l.id}`))) earn("scholar");
      if (lesson.check) setTimeout(() => startQuiz("lesson", lesson.check, `${lesson.title} · quick check`), 400);
    } else { earn("first-tour"); count("grand-tour", t.id); }
  }
  tourTarget = null; tourLook = null; dirty = true;
  if (dive) { clearTimeout(dive); dive = null; }
  stage.close();
  document.body.classList.remove("touring", "tour-close");
  cine.classList.remove("titled", "spot");
  lastSpot = "";
  narrator.stop();
  ambience.stop();
  if (afterVoice) { clearTimeout(afterVoice); afterVoice = null; }
});
function syncTourPlay(): void {
  const b = $<HTMLButtonElement>("#tour-play");
  b.classList.toggle("paused", !tours.playing);
  b.setAttribute("aria-label", tours.playing ? "Pause" : "Play");
}
// narration settings: voice, speed, ambience, and a sample
function renderNarration(): void {
  const sel = $<HTMLSelectElement>("#narr-voice");
  const list = narrator.list();
  const cur = narrator.voice();
  sel.replaceChildren(...list.slice(0, 40).map((v, k) => new Option(`${v.name} · ${v.lang}${k === 0 ? " (best here)" : ""}`, v.voiceURI, false, v === cur))); // names come from the device: text, never markup
  $<HTMLElement>("#narr").hidden = !canSpeak || !list.length;
  $<HTMLInputElement>("#narr-speed").value = String(narrator.settings.speed);
  $<HTMLElement>("#narr-speed-out").textContent = `${narrator.settings.speed.toFixed(2)}×`;
  $<HTMLInputElement>("#narr-amb").checked = narrator.settings.ambience;
}
$<HTMLSelectElement>("#narr-voice").addEventListener("change", (e) => { narrator.settings.voice = (e.target as HTMLSelectElement).value; saveVoiceSettings(narrator.settings); });
$<HTMLInputElement>("#narr-speed").addEventListener("input", (e) => {
  narrator.settings.speed = Number((e.target as HTMLInputElement).value);
  $<HTMLElement>("#narr-speed-out").textContent = `${narrator.settings.speed.toFixed(2)}×`;
  saveVoiceSettings(narrator.settings);
});
$<HTMLInputElement>("#narr-amb").addEventListener("change", (e) => {
  narrator.settings.ambience = (e.target as HTMLInputElement).checked;
  saveVoiceSettings(narrator.settings);
  if (!narrator.settings.ambience) ambience.stop(); else if (tours.tour && narrate) ambience.start();
});
$<HTMLButtonElement>("#narr-test").addEventListener("click", () => {
  if (narrator.settings.ambience) ambience.chime();
  narrator.say(phrases("Betelgeuse", "A red supergiant in Orion, about 550 light-years away. If it sat where the Sun is, it would swallow Mars!"));
});
if (canSpeak) speechSynthesis.addEventListener?.("voiceschanged", () => { if (!playPanel.hidden) renderNarration(); });
$<HTMLElement>("#tour-list").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tour]");
  if (!b) return;
  togglePanel(playBtn, playPanel, false);
  if (hunt) endHunt();
  tours.start(b.dataset.tour!);
});
// ---------------------------------------------------------------- phone VR
// The sky drawn once for one eye (half the screen), then shown under both lenses of a VR box,
// turned by the phone's motion sensors. Look at something for a moment to learn about it;
// a VR tour points you to each stop and reads it out.
const vrCanvas = $<HTMLCanvasElement>("#vr-canvas");
const vrLayer = $<HTMLElement>("#vr");
const vrSheet = $<HTMLElement>("#vrsheet");
const vrOpenBtn = $<HTMLButtonElement>("#vr-open");
pops.push([vrOpenBtn, vrSheet]);
const vrLensCanvas = $<HTMLCanvasElement>("#vr-lens-canvas");
let lensWarp: LensWarp | null | undefined;
const tracker = new HeadTracker();
const vrSettings = loadVrSettings();
let vrMode = "free";

const VR_TOURS = TOURS;
/** Pictures that rise out of the sky at a tour's stops, in VR (black is see-through). */
const VR_PICTURES = new Set(["betelgeuse", "rigel", "sirius", "pleiades", "m31", "alphacen", "barnard", "vega", "arcturus", "m42", "m57", "m1", "m16", "etacar", "m13", "sgra", "m51", "m104", "m87star"]);
const vrPictures = new Map<string, HTMLImageElement>();
function vrPicture(id: string | null): HTMLImageElement | null {
  if (!id) return null;
  let i = vrPictures.get(id);
  if (!i) { i = new Image(); i.src = `./sky/vr/${id}.webp`; vrPictures.set(id, i); }
  return i.complete && i.naturalWidth ? i : null;
}
function renderVrSheet(): void {
  $<HTMLElement>("#vr-modes").innerHTML = [
    `<label><input type="radio" name="vrmode" value="free"${vrMode === "free" ? " checked" : ""}><span><b>Look around</b><span>Tonight's sky from your place, all around you</span></span></label>`,
    ...VR_TOURS.map((t) => `<label><input type="radio" name="vrmode" value="${t.id}"${vrMode === t.id ? " checked" : ""}><span><b>Tour: ${t.title}</b><span>${t.blurb}</span></span></label>`),
  ].join("");
  const same = (a: typeof vrSettings) => a.eyeMm === vrSettings.eyeMm && a.fov === vrSettings.fov && a.lens === vrSettings.lens;
  $<HTMLElement>("#vr-viewers").innerHTML = VIEWERS.map((v) => `<button data-viewer="${v.id}" aria-pressed="${same(v.set)}">${v.name}</button>`).join("");
  $<HTMLElement>("#vr-eye").textContent = `${vrSettings.eyeMm} mm`;
  $<HTMLElement>("#vr-fov").textContent = `${vrSettings.fov}°`;
  $<HTMLElement>("#vr-lens").textContent = LENS_NAMES[vrSettings.lens];
  void import("./ui/webxr").then((m) => m.headsetReady()).then((ok) => { $<HTMLElement>("#vr-headset").hidden = !ok; }).catch(() => { /* no headset */ });
  const touch = matchMedia("(pointer: coarse)").matches;
  const iphone = /iP(hone|ad|od)/.test(navigator.userAgent);
  $<HTMLElement>("#vr-note").textContent = !touch
    ? "Open this page on your phone to use it in a headset. Here you can try it with the mouse: drag to look around."
    : iphone ? "Your iPhone will ask to use motion sensors: tap Allow. Turn the sound up for the tour voice." : "Turn the sound up for the tour voice.";
}
vrOpenBtn.addEventListener("click", () => { renderVrSheet(); togglePanel(vrOpenBtn, vrSheet, true); });
$<HTMLElement>("#vr-modes").addEventListener("change", (e) => { vrMode = (e.target as HTMLInputElement).value; });
vrSheet.addEventListener("click", (e) => {
  const viewer = VIEWERS.find((v) => v.id === (e.target as HTMLElement).closest<HTMLElement>("[data-viewer]")?.dataset.viewer);
  if (viewer) { Object.assign(vrSettings, viewer.set); saveVrSettings(vrSettings); renderVrSheet(); return; }
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-vr]");
  if (!b) return;
  const d = Number(b.dataset.d);
  if (b.dataset.vr === "eye") vrSettings.eyeMm = Math.max(54, Math.min(74, vrSettings.eyeMm + d));
  else if (b.dataset.vr === "lens") vrSettings.lens = Math.max(0, Math.min(3, vrSettings.lens + d));
  else vrSettings.fov = Math.max(60, Math.min(110, vrSettings.fov + d));
  saveVrSettings(vrSettings);
  renderVrSheet();
});
$<HTMLButtonElement>("#vr-start").addEventListener("click", () => { void enterVr(vrMode); });
$<HTMLButtonElement>("#vr-exit").addEventListener("click", () => exitVr());
document.addEventListener("fullscreenchange", () => { if (vr && !document.fullscreenElement && vr.started < performance.now() - 1500) exitVr(); });

function vrSay(text: string, onEnd?: () => void): void {
  if (!canSpeak) { if (onEnd) setTimeout(onEnd, Math.max(4000, text.length * 65)); return; }
  narrator.say(phrases("", text), undefined, onEnd);
}

async function enterVr(mode: string): Promise<void> {
  if (!cat || vr) return;
  // started straight from the tap: speech, full screen and the sensor question all need one
  narrator.unlock();
  const fs = document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
  const allowed = await HeadTracker.permission();
  await fs;
  try { await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.("landscape"); } catch { /* not every phone allows it */ }
  togglePanel(vrOpenBtn, vrSheet, false);
  tours.stop();
  if (hunt) endHunt();
  if (quiz) endQuiz();
  if (intro.open) intro.hide();
  vr = { risen: null, prev: { view: settings.view, fov: cam.fovDeg, names: settings.showNames, lines: settings.showLines }, tour: null, started: performance.now(), gaze: null, locked: null, lostAt: 0, menu: null, wake: null };
  void (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then((w) => { if (vr) vr.wake = w; else void w.release(); }).catch(() => { /* the screen may dim */ });
  select(-1);
  if (settings.view !== "horizon") setView("horizon");
  cam.perspective = true;
  cam.roll = 0;
  cam.fovDeg = vrSettings.fov;
  if (!settings.showLines) toggle("showLines", true);
  document.body.classList.add("in-vr");
  vrLayer.hidden = false;
  resize();
  if (allowed) tracker.start(cam.centre.lon);
  const t = VR_TOURS.find((x) => x.id === mode);
  if (t) startVrTour(t);
  else vrSay("Look around. Hold your gaze on a star to learn about it. Look down for the menu.");
  dirty = true;
}

function exitVr(): void {
  if (!vr) return;
  const prev = vr.prev;
  void vr.wake?.release().catch(() => {});
  tracker.stop();
  narrator.stop();
  vr = null;
  cam.perspective = false;
  cam.roll = 0;
  vrLayer.hidden = true;
  document.body.classList.remove("in-vr");
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  try { (screen.orientation as unknown as { unlock?: () => void }).unlock?.(); } catch { /* fine */ }
  if (prev.lines !== settings.showLines) toggle("showLines", prev.lines);
  resize();
  setView(prev.view);
  if (prev.view !== "objects" && prev.view !== "space") cam.fovDeg = prev.view === "horizon" ? HORIZON_FOV : prev.fov;
  dirty = true;
}

/** Point the camera where the head is looking. */
function vrHead(): void {
  if (tracker.live) {
    const r = viewFromLook(tracker.look, tracker.up, (c) => lookAt(c));
    cam.centre = { lon: r.lon, lat: r.lat };
    cam.roll = r.roll;
  }
  dirty = true; // the eye pictures are copied every frame, so the sky is redrawn every frame
}
// ---------------------------------------------------------------- the scale of the universe
// A full-screen zoom from Earth to the edge of the observable universe, in guided steps (read aloud)
// or freely with the slider.
const scaleView = $<HTMLElement>("#scaleview"), scaleCanvas = $<HTMLCanvasElement>("#scale-canvas");
const scaleSlider = $<HTMLInputElement>("#scale-slider");
let scale: { t: number; from: number; to: number; t0: number; dur: number; stop: number; playing: boolean; raf: number; after: ReturnType<typeof setTimeout> | null } | null = null;
function openScale(): void {
  if (intro.open) intro.hide();
  tours.stop(); stopMaker(); stopMeteors();
  loadScalePictures();
  scaleView.hidden = false;
  document.body.classList.add("in-scale");
  scale = { t: 0, from: 0, to: 0, t0: 0, dur: 1, stop: -1, playing: true, raf: 0, after: null };
  sizeScale();
  goScaleStop(0);
  const loop = (now: number) => {
    if (!scale) return;
    if (scale.t0) {
      const k = Math.min(1, (now - scale.t0) / scale.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      scale.t = scale.from + (scale.to - scale.from) * e;
      if (k >= 1) scale.t0 = 0;
      if (document.activeElement !== scaleSlider) scaleSlider.value = String(Math.round(scale.t * 1000));
    }
    const ctx = scaleCanvas.getContext("2d")!;
    const dpr = scaleCanvas.width / Math.max(1, scaleView.clientWidth);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = scaleView.clientWidth, H = scaleView.clientHeight, narrow = W < 700;
    // on a phone the card covers the bottom, so the scale bar and width go at the top
    ctx.clearRect(0, 0, W, H);
    const cardH = narrow ? (scaleView.querySelector<HTMLElement>(".scale-card")?.offsetHeight ?? 0) + 10 : 0;
    drawScale(ctx, W, H - cardH, viewAt(scale.t), now, narrow ? 46 : H - 30);
    ctx.fillStyle = "rgba(223,232,240,.8)"; ctx.font = "400 12px 'DM Mono', monospace"; ctx.textAlign = narrow ? "left" : "right";
    ctx.fillText(`VIEW: ${describeLength(viewAt(scale.t)).toUpperCase()} ACROSS`, narrow ? 24 : W - 24, narrow ? 72 : H - 40);
    ctx.textAlign = "start";
    scale.raf = requestAnimationFrame(loop);
  };
  scale.raf = requestAnimationFrame(loop);
}
function sizeScale(): void {
  const dpr = pixelRatio();
  scaleCanvas.width = Math.round(scaleView.clientWidth * dpr);
  scaleCanvas.height = Math.round(scaleView.clientHeight * dpr);
}
addEventListener("resize", () => { if (scale) sizeScale(); });
function goScaleStop(i: number): void {
  if (!scale) return;
  i = Math.max(0, Math.min(SCALE_STOPS.length - 1, i));
  const st = SCALE_STOPS[i];
  if (scale.after) { clearTimeout(scale.after); scale.after = null; }
  scale.stop = i;
  scale.from = scale.t; scale.to = tAt(st.view); scale.t0 = performance.now();
  scale.dur = Math.min(4500, 900 + Math.abs(scale.to - scale.from) * 9000);
  $<HTMLElement>("#scale-title").textContent = st.title;
  $<HTMLElement>("#scale-text").textContent = st.text;
  $<HTMLElement>("#scale-count").textContent = `${i + 1} of ${SCALE_STOPS.length}`;
  $<HTMLButtonElement>("#scale-next").textContent = i === SCALE_STOPS.length - 1 ? "Back to Earth" : "Zoom out ▶";
  $<HTMLButtonElement>("#scale-back").disabled = i === 0;
  if (i === SCALE_STOPS.length - 1) earn("scale");
  const mine = i;
  const next = () => { if (scale && scale.playing && scale.stop === mine && mine < SCALE_STOPS.length - 1) scale.after = setTimeout(() => goScaleStop(mine + 1), 1200); };
  if (narrate && canSpeak) narrator.say(phrases(st.title, st.text), undefined, next);
  else scale.after = setTimeout(next, Math.max(5000, st.text.length * 60) - 1200);
}
function closeScale(): void {
  if (!scale) return;
  cancelAnimationFrame(scale.raf);
  if (scale.after) clearTimeout(scale.after);
  scale = null;
  narrator.stop();
  scaleView.hidden = true;
  document.body.classList.remove("in-scale");
}
$<HTMLButtonElement>("#scale-next").addEventListener("click", () => { if (!scale) return; goScaleStop(scale.stop === SCALE_STOPS.length - 1 ? 0 : scale.stop + 1); });
$<HTMLButtonElement>("#scale-back").addEventListener("click", () => { if (scale) goScaleStop(scale.stop - 1); });
$<HTMLButtonElement>("#scale-exit").addEventListener("click", () => closeScale());
$<HTMLButtonElement>("#scale-play").addEventListener("click", () => {
  if (!scale) return;
  scale.playing = !scale.playing;
  const b = $<HTMLButtonElement>("#scale-play");
  b.textContent = scale.playing ? "❚❚" : "▶"; b.setAttribute("aria-label", scale.playing ? "Pause" : "Play");
  if (!scale.playing) { narrator.stop(); if (scale.after) clearTimeout(scale.after); }
  else goScaleStop(scale.stop + (scale.stop < SCALE_STOPS.length - 1 ? 1 : 0));
});
scaleSlider.addEventListener("input", () => {
  if (!scale) return;
  scale.playing = false; $<HTMLButtonElement>("#scale-play").textContent = "▶";
  narrator.stop(); if (scale.after) clearTimeout(scale.after);
  scale.t0 = 0; scale.t = Number(scaleSlider.value) / 1000;
  // show the step nearest this zoom
  let best = 0;
  SCALE_STOPS.forEach((st, k) => { if (Math.abs(tAt(st.view) - scale!.t) < Math.abs(tAt(SCALE_STOPS[best].view) - scale!.t)) best = k; });
  if (best !== scale.stop) { scale.stop = best; $<HTMLElement>("#scale-title").textContent = SCALE_STOPS[best].title; $<HTMLElement>("#scale-text").textContent = SCALE_STOPS[best].text; $<HTMLElement>("#scale-count").textContent = `${best + 1} of ${SCALE_STOPS.length}`; }
});
scaleView.addEventListener("wheel", (e) => {
  if (!scale) return;
  e.preventDefault();
  scale.t0 = 0; scale.t = Math.min(1, Math.max(0, scale.t + e.deltaY * 0.0006));
  scaleSlider.value = String(Math.round(scale.t * 1000));
}, { passive: false });
addEventListener("keydown", (e) => { if (scale && e.key === "Escape") closeScale(); });

// ---------------------------------------------------------------- point your phone at the sky
// The same head tracking as phone VR, full screen: hold the phone up and the map shows what's behind it.
async function startPointing(): Promise<void> {
  if (pointing || vr || !cat) return;
  const allowed = await HeadTracker.permission();
  if (!allowed) { showToastText("This needs the phone's motion sensors. Allow them and try again."); return; }
  tours.stop(); stopMaker(); stopMeteors();
  if (hunt) endHunt();
  endQuiz();
  pointing = { prev: settings.view, fov: cam.fovDeg };
  if (settings.view !== "horizon") setView("horizon");
  cam.observer.date = new Date(); followNow = true; syncWhen();
  cam.perspective = true;
  cam.roll = 0;
  cam.fovDeg = 70;
  tracker.start(cam.centre.lon);
  document.body.classList.add("pointing");
  $<HTMLElement>("#pointbar").hidden = false;
  setTimeout(() => { if (pointing && !tracker.live) { showToastText("No motion sensor found. This works on a phone or tablet."); stopPointing(); } }, 2500);
  dirty = true;
}
function stopPointing(): void {
  if (!pointing) return;
  const prev = pointing;
  pointing = null;
  tracker.stop();
  cam.perspective = false;
  cam.roll = 0;
  document.body.classList.remove("pointing");
  $<HTMLElement>("#pointbar").hidden = true;
  setView(prev.prev);
  cam.fovDeg = prev.prev === "horizon" ? HORIZON_FOV : prev.fov;
  dirty = true;
}
$<HTMLButtonElement>("#pointbar-stop").addEventListener("click", () => stopPointing());
let pointLabelAt = 0;
function updatePointLabel(now: number): void {
  if (!pointing || now - pointLabelAt < 250) return;
  pointLabelAt = now;
  const g = vrGazeTarget();
  const c = cam.unproject(cam.cx, cam.cy);
  const dir = c ? altAz(c, cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date) : null;
  const compass = dir ? `${["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(((dir.az % 360) + 360) % 360 / 45) % 8]} · ${Math.round(dir.alt)}° up` : "";
  if (tracker.live && !tracker.north) { $<HTMLElement>("#pointbar-text").textContent = "Hold the phone flat for a second to find north"; return; }
  $<HTMLElement>("#pointbar-text").textContent = g ? `${g.title} · ${compass}` : compass || "Hold your phone up to the sky";
}

// no motion sensors (a computer): drag to look around
vrLayer.addEventListener("pointermove", (e) => {
  if (!vr || tracker.live || !(e.buttons & 1)) return;
  cam.pan(e.movementX * 2, e.movementY * 2);
});
vrLayer.addEventListener("click", (e) => { // the button on many VR boxes taps the screen: pick what's in the middle now
  if (!vr || (e.target as HTMLElement).id === "vr-exit") return;
  const g = vrGazeTarget();
  if (g) vr.locked = g;
});

/** What sits at the centre of view: the nearest planet, named star or deep-sky object within a few degrees. */
function vrGazeTarget(): { key: string; title: string; lines: string[]; at: Vec3 } | null {
  if (!cat) return null;
  const c = cam.unproject(cam.cx, cam.cy);
  if (!c) return null;
  let best: { key: string; title: string; lines: string[]; at: Vec3 } | null = null, bestD = 3;
  const consider = (d: number, make: () => { key: string; title: string; lines: string[]; at: Vec3 }) => { if (d < bestD) { bestD = d; best = make(); } };
  for (const b of bodies) {
    const v = radecToVec(b.ra, b.dec);
    consider(angSepDeg(c, v) - 0.8, () => ({ key: `b:${b.name}`, title: b.name, at: v,
      lines: [b.name === "Sun" ? "Our star" : b.name === "Moon" ? "Earth's Moon" : "Planet", `Magnitude ${b.mag.toFixed(1)}`] }));
  }
  for (const n of names) {
    if (n.index >= cat.count) continue;
    const p = starNow(n.index), v = radecToVec(p.ra, p.dec);
    const mag = cat.g[n.index];
    consider(angSepDeg(c, v) - Math.max(0, (3 - mag) * 0.25), () => {
      const plx = cat!.plx[n.index];
      const ly = plx > 0 && cat!.plxOverErr[n.index] > 5 ? 3261.56 / plx : NaN;
      const lines = [`Magnitude ${mag.toFixed(1)}${n.bayer ? ` · ${n.bayer}` : ""}`];
      if (Number.isFinite(ly)) {
        const year = Math.round(new Date().getFullYear() - ly);
        lines.push(`${ly < 100 ? ly.toFixed(1) : Math.round(ly).toLocaleString("en-GB")} light-years away`);
        lines.push(year > 0 ? `The light you see left it around ${year} AD` : `The light you see left it around ${Math.abs(year).toLocaleString("en-GB")} BC`);
      }
      return { key: `s:${n.index}`, title: n.name || n.bayer, lines, at: v };
    });
  }
  for (const d of dso) {
    const v = radecToVec(d.ra, d.dec);
    consider(angSepDeg(c, v) - 0.5, () => ({ key: `d:${d.id}`, title: d.name === d.id ? d.id : `${d.name}`, at: v,
      lines: [`${d.kind[0].toUpperCase()}${d.kind.slice(1)} · ${d.id}${d.mag != null ? ` · mag ${d.mag}` : ""}`] }));
  }
  return best;
}

/** A tour's stops that can be shown on the sky around you. */
function vrStops(t: Tour): VrStop[] {
  const out: VrStop[] = [];
  for (const { target: tg, title, text, model, figure } of t.steps) {
    if (!tg || ("fly" in tg && tg.fly === "sun")) continue; // the Sun is where you stand
    const base = { title, text, picture: model && VR_PICTURES.has(model) ? model : null, figure: figure ?? null };
    if ("look" in tg) out.push({ ...base, ra: tg.look[0], dec: tg.look[1] });
    else if ("dso" in tg) { const d = dso.find((o) => o.id === tg.dso); if (d) out.push({ ...base, ra: d.ra, dec: d.dec }); }
    else { const k = hipIndex("star" in tg ? tg.star : (tg.fly as number)); if (k >= 0) { const p = starNow(k); out.push({ ...base, ra: p.ra, dec: p.dec }); } }
  }
  return out;
}
function startVrTour(t: Tour): void {
  if (!vr) return;
  const stops = vrStops(t);
  vr.tour = new VrGuide(t.title, stops, vrSay, performance.now());
  vrPicture(stops[0]?.picture ?? null);
}
function vrTourTick(now: number, centre: Vec3 | null): void {
  const s = vr?.tour?.stop;
  if (!vr?.tour || !centre) return;
  if (!s) { vr.tour.tick(now, 0, false); return; }
  const v = radecToVec(s.ra, s.dec);
  vr.tour.tick(now, angSepDeg(centre, v), altAz(v, cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date).alt < 0);
}

/** The menu on the floor: look down and hold your gaze on an item. */
function vrMenuItems(): MenuItem[] {
  const t = vr?.tour && vr.tour.phase !== "done";
  return [
    ...(t ? [{ id: "next", label: "Next stop" }, { id: "stop", label: "Stop the tour" }] : VR_TOURS.slice(0, 2).map((x) => ({ id: `tour:${x.id}`, label: x.title }))),
    { id: "later", label: "3 hours later" }, { id: "lines", label: settings.showLines ? "Hide the lines" : "Show the lines" }, { id: "names", label: settings.showNames ? "Hide the names" : "Show the names" }, { id: "exit", label: "Leave VR" },
  ];
}
function vrMenuDo(id: string): void {
  if (!vr) return;
  if (id === "exit") { exitVr(); return; }
  if (id === "lines") toggle("showLines", !settings.showLines);
  else if (id === "names") toggle("showNames", !settings.showNames);
  else if (id === "later") { followNow = false; cam.observer.date = new Date(cam.observer.date.getTime() + 3 * 3600e3); syncWhen(); }
  else if (id === "next") vr.tour?.next(performance.now());
  else if (id === "stop") { vr.tour = null; narrator.stop(); }
  else { const t = VR_TOURS.find((x) => `tour:${x.id}` === id); if (t) startVrTour(t); }
  dirty = true;
}
/** Places the menu, tracks which item is being looked at, and returns what to draw. */
function vrMenu(now: number): { items: { label: string; at: { x: number; y: number }; part: number }[]; busy: boolean } {
  const none = { items: [], busy: false };
  if (!vr) return none;
  const { lon, lat } = cam.centre, stop = vr.tour?.stop;
  // a tour can lead below the horizon: there the menu stays away, unless the person looks well past the stop
  if (stop && !vr.menu && angSepDeg(cam.centreVec(), radecToVec(stop.ra, stop.dec)) < 35) return none;
  if (lat > MENU_BELOW + (vr.menu ? 8 : 0)) { vr.menu = null; return none; }
  vr.menu ??= { lon, on: null, since: now };
  const view = cam.view(), gaze = radecToVec(lon, lat), items = gazeMenu(vrMenuItems(), vr.menu.lon);
  let best: string | null = null, close = 8.5;
  for (const it of items) { const a = angSepDeg(gaze, radecToVec(it.lon, it.lat)); if (a < close) { close = a; best = it.id; } }
  if (best !== vr.menu.on) { vr.menu.on = best; vr.menu.since = now; }
  const part = best ? Math.min(1, (now - vr.menu.since) / 1300) : 0;
  if (best && part >= 1) { vr.menu.on = null; vr.menu.since = now + 700; vrMenuDo(best); if (!vr) return none; }
  return { busy: true, items: items.flatMap((it) => { const at = cam.projectView(mat3MulVec(view, radecToVec(it.lon, it.lat))); return at ? [{ label: it.label, at, part: it.id === best ? Math.max(0, part) : 0 }] : []; }) };
}

/** Copy the one-eye picture under both lenses and draw the reticle, the info card and the tour guide on top. */
function vrComposite(now: number): void {
  if (!vr) return;
  const ctx = vrCanvas.getContext("2d")!;
  const dpr = vrCanvas.width / Math.max(1, innerWidth);
  const H = innerHeight, half = cam.width;
  const eyes = eyeLayout(innerWidth, H, vrSettings.eyeMm);
  const centre = cam.unproject(cam.cx, cam.cy);
  const menu = vrMenu(now);
  if (!vr) return;
  // what the person is looking at: hold still on it for a second to open its card
  const g = menu.busy ? null : vrGazeTarget();
  if (g && vr.gaze?.key === g.key) { if (now - vr.gaze.since > 1100) vr.locked = g; }
  else vr.gaze = g ? { key: g.key, since: now } : null;
  if (vr.locked && centre) {
    if (angSepDeg(centre, vr.locked.at) > 7) { if (!vr.lostAt) vr.lostAt = now; else if (now - vr.lostAt > 600) { vr.locked = null; vr.lostAt = 0; } }
    else vr.lostAt = 0;
  }
  vrTourTick(now, centre);
  const vt = vr.tour, stop = vt?.stop ?? null;
  const stopPx = stop ? cam.project(radecToVec(stop.ra, stop.dec)) : null;
  // the stop's picture grows out of the sky while its story is told
  if (stop && vt?.telling) { if (vr.risen?.title !== stop.title) { vr.risen = { title: stop.title, at: now }; vrPicture(vt.stops[vt.i + 1]?.picture ?? null); } } else vr.risen = null;
  const pic = stop && vt?.telling ? vrPicture(stop.picture) : null, up = vr.risen ? Math.min(1, (now - vr.risen.at - 500) / 1700) : 0, grown = up <= 0 ? 0 : 1 - (1 - up) ** 3;
  const accent = settings.red ? "#ff5a4a" : "#7fe3ff";

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, vrCanvas.width, vrCanvas.height);
  for (const [k, cx] of [[0, eyes.left], [1, eyes.right]] as const) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.rect(k * eyes.half, 0, eyes.half, H);
    ctx.clip();
    const x0 = cx - half / 2;
    ctx.drawImage(glCanvas, x0, 0, half, H);
    ctx.drawImage(ovCanvas, x0, 0, half, H);
    ctx.translate(x0, 0);
    const mx = half / 2, my = H / 2;
    if (pic && grown > 0 && stopPx) {
      ctx.fillStyle = `rgba(2,4,8,${0.74 * grown})`; ctx.fillRect(0, 0, half, H);
      const w = Math.min(half * 0.86, H * 0.78) * (0.12 + 0.88 * grown), h = (w * pic.naturalHeight) / pic.naturalWidth;
      ctx.globalAlpha = Math.min(1, grown * 1.6);
      // each eye sees it a little nearer the nose, so it hangs in front of the stars
      ctx.drawImage(pic, stopPx.x - w / 2 + (k === 0 ? 1 : -1) * 7 * grown, stopPx.y - h / 2 - H * 0.09 * grown, w, h);
      ctx.globalAlpha = 1;
    }
    // reticle, filling up while the gaze holds
    ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(mx, my, 7, 0, Math.PI * 2); ctx.stroke();
    if (vr.gaze && !vr.locked) {
      const f = Math.min(1, (now - vr.gaze.since) / 1100);
      ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(mx, my, 11, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // the tour stop: a ring when it's in view, an arrow at the edge when it isn't
    if (stop) {
      if (stopPx && stopPx.x > 10 && stopPx.x < half - 10 && stopPx.y > 10 && stopPx.y < H - 10) {
        ctx.strokeStyle = "#ffc46b"; ctx.lineWidth = 2;
        const r = (26 + 3 * Math.sin(now / 300)) * (1 + grown);
        ctx.globalAlpha = 1 - grown;
        ctx.beginPath(); ctx.arc(stopPx.x, stopPx.y, r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      } else if (centre) {
        const m = cam.matrix(), v = radecToVec(stop.ra, stop.dec);
        const w = [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2]];
        const ang = Math.atan2(-w[1], -w[0]); // screen x is mirrored, screen y points down
        const R = Math.min(half, H) * 0.36;
        ctx.save();
        ctx.translate(mx + Math.cos(ang) * R, my + Math.sin(ang) * R);
        ctx.rotate(ang);
        ctx.fillStyle = "#ffc46b";
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-8, -12); ctx.lineTo(-3, 0); ctx.lineTo(-8, 12); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    // cards: what you're looking at, and the tour caption
    // on a tour, the stop's story replaces the gaze card while it's being told
    if (menu.busy) for (const it of menu.items) drawButton(ctx, it.at.x, it.at.y, it.label, it.part, accent);
    else if (stop && vt?.telling) drawCard(ctx, mx, my + (pic ? H * 0.2 : 34), Math.min(340, half - 24), stop.title, [stop.text], "#ffc46b");
    else if (vr.locked) drawCard(ctx, mx, my + 26, Math.min(300, half - 30), vr.locked.title, vr.locked.lines, accent);
    if (vt) {
      const title = vt.phase === "done" ? "Tour complete" : stop ? (vt.phase === "find" ? `Find: ${stop.title}` : stop.title) : "";
      const sub = vt.phase === "done" ? "Keep looking around" : `${vt.title} · stop ${vt.i + 1} of ${vt.stops.length}`;
      if (title) {
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffc46b"; ctx.font = "600 16px 'Geist Variable', system-ui, sans-serif";
        ctx.fillText(title, mx, 34);
        ctx.fillStyle = "rgba(220,230,240,.75)"; ctx.font = "400 11px 'DM Mono', monospace";
        ctx.fillText(sub, mx, 52);
        ctx.textAlign = "start";
      }
    } else if (now - vr.started < 6000) {
      ctx.textAlign = "center"; ctx.fillStyle = "rgba(220,230,240,.85)"; ctx.font = "500 14px 'Geist Variable', system-ui, sans-serif";
      ctx.fillText("Hold your gaze on a star · look down for the menu", mx, 34);
      ctx.textAlign = "start";
    }
    ctx.restore();
  }
  // the gap between the lenses
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#000";
  ctx.fillRect(innerWidth / 2 - 1, 0, 2, H);
  // bend the finished picture for the lenses
  if (vrSettings.lens && lensWarp !== null) {
    try {
      lensWarp ??= new LensWarp(vrLensCanvas);
      lensWarp.draw(vrCanvas, innerWidth, H, eyes, vrSettings.lens);
      vrLensCanvas.hidden = false;
    } catch { lensWarp = null; vrLensCanvas.hidden = true; }
  } else vrLensCanvas.hidden = true;
}

// ---------------------------------------------------------------- VR headsets (WebXR)
let headset: { end: () => void; act: (id: string) => void; state: () => Record<string, unknown> } | null = null;
$<HTMLButtonElement>("#vr-xr").addEventListener("click", async () => {
  if (!cat || headset) return;
  const note = $<HTMLElement>("#vr-note");
  narrator.unlock(); // speech needs the tap that started this
  try {
    const m = await import("./ui/webxr");
    const c = cat, { latDeg: lat, lonDeg: lon } = cam.observer, at: number[] = [];
    for (let i = 0; i < c.count; i++) if (c.g[i] < 6.6) at.push(i);
    const dir = new Float32Array(3 * at.length);
    at.forEach((i, k) => dir.set(radecToVec(c.ra[i], c.dec[i]), 3 * k));
    const lines: number[] = [], spans = new Map<string, [number, number]>();
    for (const f of constellations) { const at0 = lines.length / 3; for (const seg of f.lines) for (let k = 1; k < seg.length; k++) lines.push(...radecToVec(seg[k - 1][0], seg[k - 1][1]), ...radecToVec(seg[k][0], seg[k][1])); spans.set(f.id, [at0, lines.length / 3 - at0]); }
    const middle = (f: ConstellationFigure): [number, number, number] => { const v = f.lines.flat().reduce<Vec3>((a, [ra, dec]) => { const u = radecToVec(ra, dec); return [a[0] + u[0], a[1] + u[1], a[2] + u[2]]; }, [0, 0, 0]); const d = Math.hypot(...v) || 1; return [v[0] / d, v[1] / d, v[2] / d]; };
    headset = await m.startHeadset({
      stars: { dir, mag: Float32Array.from(at, (i) => c.g[i]), rgb: Uint32Array.from(at, (i) => c.rgb[i]) },
      named: names.filter((n) => n.name && n.index < c.count && c.g[n.index] < 5).map((n) => {
        const ly = c.plx[n.index] > 0 && !(c.plxOverErr[n.index] > 0 && c.plxOverErr[n.index] < 4) ? 3261.56 / c.plx[n.index] : NaN;
        return { name: n.name!, dir: radecToVec(c.ra[n.index], c.dec[n.index]), mag: c.g[n.index], note: `${n.bayer ? `${n.bayer} · ` : ""}magnitude ${c.g[n.index].toFixed(1)}${Number.isFinite(ly) ? `\n${ly < 100 ? ly.toFixed(1) : Math.round(ly).toLocaleString("en-GB")} light-years away` : ""}` };
      }),
      lines: Float32Array.from(lines),
      constellations: constellations.filter((f) => f.lines.length).map((f) => ({ name: f.name, dir: middle(f), from: spans.get(f.id)![0], count: spans.get(f.id)![1] })),
      tours: VR_TOURS.map((t) => ({ title: t.title, stops: vrStops(t).map((s) => ({ title: s.title, text: s.text, dir: radecToVec(s.ra, s.dec), picture: s.picture ? `./sky/vr/${s.picture}.webp` : null })) })),
      say: vrSay, hush: () => narrator.stop(),
      sky: gaiaSky, hills: Array.from({ length: 361 }, (_, a) => landHeight(a)),
      glow: milkyWay ? { width: milkyWay.width, height: milkyWay.height, px: Uint8Array.from(atob(milkyWay.data), (ch) => ch.charCodeAt(0)) } : null,
      near: async () => {
        await ensureNear();
        if (!near) return [];
        const out: { xyz: [number, number, number]; rgb: number; absmag: number; name: string }[] = [{ xyz: [0, 0, 0], rgb: 0xffe9b8, absmag: 4.8, name: "The Sun" }];
        for (let i = 0; i < near.count; i++) { const [x, y, z] = nearPos(i); if (Math.hypot(x, y, z) < 12) out.push({ xyz: [x, y, z], rgb: near.rgb[i], absmag: near.absmag[i], name: nearName(i) ?? "" }); }
        return out.sort((a, b) => Math.hypot(...a.xyz) - Math.hypot(...b.xyz));
      },
      locale: dateLocale(),
      toHorizon: (d) => skyToHorizonMatrix(lat, lon, d),
      bodies: (d) => solarSystem({ latDeg: lat, lonDeg: lon, date: d }).map((b) => ({ name: b.name, dir: radecToVec(b.ra, b.dec), mag: b.name === "Sun" ? -5 : b.name === "Moon" ? -4 : -1, note: b.name === "Sun" ? "Our star, 8 light-minutes away" : b.name === "Moon" ? "Our companion, 384,400 km away" : "A planet of our Solar System",
        colour: b.name === "Sun" ? "#ffe9a8" : b.name === "Moon" ? "#e8edf2" : b.name === "Mars" ? "#ff9a6b" : "#ffe2b0", size: b.name === "Sun" || b.name === "Moon" ? 2.6 : 1.1 })),
      start: cam.observer.date, place: placeName(),
      onEnd: () => { headset = null; showToastText("Welcome back from the stars."); dirty = true; },
    });
    togglePanel(vrOpenBtn, vrSheet, false);
    earn("vr");
  } catch (e) { console.warn("headset", e); headset = null; note.textContent = "The headset didn't start. Put it on, wake it up, and try again."; }
});

$<HTMLButtonElement>("#tour-next").addEventListener("click", () => tours.next());
$<HTMLButtonElement>("#tour-back").addEventListener("click", () => tours.back());
$<HTMLElement>("#tour-dots").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-stop]"); if (b) tours.go(Number(b.dataset.stop)); });
$<HTMLButtonElement>("#tour-play").addEventListener("click", () => {
  tours.toggle(); syncTourPlay();
  if (narrate) {
    if (afterVoice) { clearTimeout(afterVoice); afterVoice = null; }
    if (!tours.playing) narrator.pause();
    else if (narrator.speaking) narrator.resume();
    else tours.next(); // the stop had already been read out: carry on
  }
  $<HTMLElement>(".tour-progress i").style.animationPlayState = tours.playing ? "running" : "paused";
});
$<HTMLButtonElement>("#tour-exit").addEventListener("click", () => tours.stop());
/** The VR window, with a tour (or free looking) chosen. */
function openVrSheet(mode = "free"): void {
  vrMode = VR_TOURS.some((t) => t.id === mode) ? mode : "free";
  if (tours.tour) tours.stop();
  renderVrSheet(); togglePanel(vrOpenBtn, vrSheet, true);
}
$<HTMLButtonElement>("#tour-vr").addEventListener("click", () => openVrSheet(tours.tour?.id));
document.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-vr-tour]"); if (b) openVrSheet(b.dataset.vrTour); });

// ---------------------------------------------------------------- star hunt game
let hunt: StarHunt | null = null;
let huntNamesWere = true;
let huntTimer: ReturnType<typeof setTimeout> | null = null;
/** Move to the next round after a pause; only one pending move at a time. */
function huntNextAfter(ms: number): void {
  if (huntTimer) clearTimeout(huntTimer);
  huntTimer = setTimeout(() => { huntTimer = null; if (!hunt) return; hunt.nextRound(); select(-1); showHuntRound("Tap the star on the sky."); }, ms);
}
const huntCard = $<HTMLElement>("#huntcard");
function huntBest(): number { try { return Number(localStorage.getItem("starmap.huntBest") ?? 0); } catch { return 0; } }
function startHunt(): void {
  if (!cat) return;
  tours.stop();
  if (huntTimer) { clearTimeout(huntTimer); huntTimer = null; }
  const pool = quizPool(names, (i) => cat!.g[i]);
  if (pool.length < 3) return;
  hunt = new StarHunt(pool, 8);
  huntNamesWere = settings.showNames;
  if (settings.showNames) toggle("showNames", false);
  if (!settings.showLines) toggle("showLines", true);
  if (settings.view !== "map") setView("map");
  select(-1);
  document.body.classList.add("hunting");
  huntCard.hidden = false;
  showHuntRound("Tap the star on the sky.");
}
function endHunt(): void {
  hunt = null;
  if (huntTimer) { clearTimeout(huntTimer); huntTimer = null; }
  huntCard.hidden = true;
  huntCard.classList.remove("over", "right", "wrong");
  document.body.classList.remove("hunting");
  if (huntNamesWere && !settings.showNames) toggle("showNames", true);
}
function showHuntRound(msg: string): void {
  if (!hunt) return;
  huntCard.classList.remove("right", "wrong", "over");
  $<HTMLElement>("#hunt-score").textContent = `Score ${hunt.score}`;
  if (hunt.done) {
    const best = Math.max(huntBest(), hunt.score);
    if (hunt.score > 0) earn("hunter");
    if (hunt.score >= 600) earn("eagle");
    try { localStorage.setItem("starmap.huntBest", String(best)); } catch { /* private mode */ }
    huntCard.classList.add("over");
    $<HTMLElement>("#hunt-round").textContent = "Game over";
    $<HTMLElement>("#hunt-prompt").textContent = `${hunt.score} points`;
    $<HTMLElement>("#hunt-msg").textContent = hunt.score >= best && hunt.score > 0 ? "A new best score!" : `Your best: ${best}`;
    $<HTMLButtonElement>("#hunt-hint").textContent = "Play again";
    $<HTMLButtonElement>("#hunt-skip").hidden = true;
    return;
  }
  $<HTMLButtonElement>("#hunt-hint").textContent = "Hint";
  $<HTMLButtonElement>("#hunt-skip").hidden = false;
  $<HTMLElement>("#hunt-round").textContent = `Round ${hunt.round} of ${hunt.rounds}`;
  $<HTMLElement>("#hunt-prompt").innerHTML = `Find <b>${esc(hunt.target!.name)}</b>`;
  $<HTMLElement>("#hunt-msg").textContent = msg;
}
function revealHunt(text: string): void {
  if (!hunt?.target) return;
  const k = hipIndex(hunt.target.hip);
  if (k >= 0) { select(k); const p = starNow(k); goTo(p.ra, p.dec); }
  $<HTMLElement>("#hunt-msg").textContent = text;
  huntNextAfter(2200);
}
function huntGuess(i: number): void {
  if (!hunt?.target || !cat || i < 0) return;
  const r = hunt.guess(cat.hip[i]);
  const here = names.find((n) => n.index === i)?.name || "a fainter star";
  if (r.result === "right") {
    huntCard.classList.remove("wrong"); huntCard.classList.add("right");
    $<HTMLElement>("#hunt-score").textContent = `Score ${hunt.score}`;
    $<HTMLElement>("#hunt-msg").textContent = `Yes! +${r.points}${hunt.streak > 1 ? ` · ${hunt.streak} in a row` : ""}`;
    huntNextAfter(1400);
  } else if (r.result === "wrong") {
    huntCard.classList.remove("right"); huntCard.classList.add("wrong");
    void huntCard.offsetWidth;
    if (r.reveal) revealHunt(`That was ${here}. Here's ${hunt.target.name}.`);
    else $<HTMLElement>("#hunt-msg").textContent = `That's ${here}. Try again (${3 - r.tries} left).`;
  }
}
// ---------------------------------------------------------------- play & learn: lessons, quizzes, daily challenge, logbook
const playBtn = $<HTMLButtonElement>("#hunt-btn"), playPanel = $<HTMLElement>("#playpanel");
pops.push([playBtn, playPanel]);
// The tabs beside the sky. A second tap on the open one, the Sky tab or Escape goes back to the map.
let hubTab: HubTab = "games";
const HUB_TITLES: Record<HubTab, string> = { discover: "Discover", learn: "Learn", games: "Games", badges: "Badges" };
const hubTop = new Map<HubTab, number>(); // how far down each tab was, for coming back to it
playPanel.addEventListener("scroll", () => { if (!playPanel.hidden) hubTop.set(hubTab, playPanel.scrollTop); }, { passive: true });
playPanel.addEventListener("click", () => hubTop.set(hubTab, playPanel.scrollTop), true); // a scroll is only reported with the next picture; a tap can come sooner
function openHub(tab: HubTab, back = false): void {
  const was = playPanel.hidden ? null : hubTab;
  if (quiz) endQuiz();
  if (intro.open) intro.hide();
  hubTab = tab;
  refreshPlayPanel();
  if (tab === "learn") renderNarration();
  document.querySelectorAll<HTMLElement>("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== tab; });
  $<HTMLElement>("#hub-title").textContent = HUB_TITLES[tab];
  togglePanel(playBtn, playPanel, true);
  if (was !== tab && !prefersReducedMotion()) { // the tabs lie side by side: come in from the side the new one is on
    const x = was ? 26 * Math.sign(HUB_TABS.indexOf(tab) - HUB_TABS.indexOf(was)) : 0;
    for (const el of playPanel.children) el.animate([{ opacity: 0, transform: x ? `translateX(${x}px)` : "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.23, 1, .32, 1)" });
  }
  playPanel.scrollTop = back ? hubTop.get(tab) ?? 0 : 0;
  playPanel.tabIndex = -1; playPanel.focus({ preventScroll: true }); // the next Tab goes into the page, not along the bar
}
/** Keeps the tab buttons, the page's class and the address in step with whether the page is open. */
let hubShown = false;
function syncHub(): void {
  const open = !playPanel.hidden;
  if (document.body.classList.toggle("in-hub", open) !== hubShown) gallery.rest(hubShown = open);
  document.querySelectorAll<HTMLElement>(".rail [data-hub]").forEach((b) => { const on = open && b.dataset.hub === hubTab; b.setAttribute("aria-expanded", String(on)); if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  $<HTMLElement>("#sky-btn").toggleAttribute("aria-current", !open);
}
document.querySelectorAll<HTMLElement>(".rail [data-hub]").forEach((b) => b.addEventListener("click", () => {
  const tab = b.dataset.hub as HubTab;
  if (hunt) { endHunt(); if (tab === "games") return; }
  if (!playPanel.hidden && hubTab === tab) togglePanel(playBtn, playPanel, false); else openHub(tab);
}));
for (const id of ["#sky-btn", "#hub-close"]) $<HTMLButtonElement>(id).addEventListener("click", () => togglePanel(playBtn, playPanel, false));
syncHub();
playPanel.querySelectorAll<HTMLElement>("[data-game], [data-icon], [data-goview]").forEach((b) => {
  b.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 24 24" aria-hidden="true">${CARD_ICONS[b.dataset.game ?? b.dataset.icon ?? b.dataset.goview!] ?? ""}</svg>`);
});
const logbook = new Logbook();
const toastEl = $<HTMLElement>("#toast");
let toastTimer: ReturnType<typeof setTimeout> | null = null;
const medalQueue: string[] = [];
function earn(id: string): void {
  if (!logbook.unlock(id)) return;
  if (!BADGES.some((x) => x.id === id)) return;
  medalQueue.push(id);
  if (medalQueue.length === 1) showMedal();
  renderLpMedals(); if (!playPanel.hidden) renderBadges();
  account?.refresh();
  if (id !== "collector" && badgeState(logbook, "collector").done >= COLLECTOR) earn("collector");
  thankLater();
}
/** Shows new badges one after another, so that none is missed when two arrive together. */
function showMedal(): void {
  const b = BADGES.find((x) => x.id === medalQueue[0]);
  if (!b) return;
  toastEl.innerHTML = `<span class="toast-medal">${medalSvg(b.id, true)}</span><span><b>${b.rare ? "Rare badge earned" : "Badge earned"}</b><span class="toast-name">${b.name}</span></span>`;
  toastEl.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; medalQueue.shift(); showMedal(); }, 3800);
}
/** Counts one more thing towards a badge that takes several. */
function count(id: string, item: string): void { if (logbook.toward(id, item)) earn(id); }
gallery.onOpen = (id) => count("explorer", id);
gallery.onShare = (f) => void shareLink(f.name, objectPage(f.id));
gallery.onHolo = (id) => void openHologramMode(id);
gallery.onSimEnd = (id) => count("witness", id);

const nums = (list: [number | string, string][]): string => list.map(([n, t]) => `<div><dd>${n}</dd><dt>${t}</dt></div>`).join("");
const TOUR_PICTURE: Record<string, string> = { highlights: "m31", deep: "m16", neighbours: "sirius", lifecycle: "m1" };
function refreshPlayPanel(): void {
  const toured = new Set(logbook.items("tours"));
  $<HTMLElement>("#tour-list").innerHTML = TOURS.map((t) => `<article class="tour-card"><button class="tour-item" data-tour="${t.id}"><img src="./thumbs/${TOUR_PICTURE[t.id]}.webp" alt="" loading="lazy"><b>${t.title}${toured.has(t.id) ? ' <i class="pp-done" aria-label="done">✓</i>' : ""}</b><span>${t.blurb} · ${t.steps.length} stops</span></button><button class="tour-vr" data-vr-tour="${t.id}" aria-label="${t.title} in VR"><svg viewBox="0 0 24 24" aria-hidden="true">${CARD_ICONS.vr}</svg>In VR</button></article>`).join("");
  $<HTMLElement>("#learn-nums").innerHTML = nums([[`${toured.size}/${TOURS.length}`, "tours finished"], [`${LESSONS.filter((l) => logbook.has(`lesson:${l.id}`)).length}/${LESSONS.length}`, "lessons finished"]]);
  $<HTMLElement>("#game-nums").innerHTML = nums([[logbook.counted("days"), "daily challenges"], [bestStreak(logbook.items("days")), "days in a row"], [huntBest(), "best star hunt"]]);
  $<HTMLElement>("#lesson-list").innerHTML = LESSONS.map((l, i) => `<button class="tour-item" data-lesson="${l.id}"><b>${i + 1}. ${l.title}${logbook.has(`lesson:${l.id}`) ? ' <i class="pp-done" aria-label="done">✓</i>' : ""}</b><span>${l.blurb}</span></button>`).join("");
  const today = dailyBest();
  $<HTMLElement>("#daily-status").textContent = today === null ? "Five questions, new every day" : `Today: ${today}/5 · new questions tomorrow`;
  renderBadges();
  const next = upcomingShowers(new Date())[0];
  $<HTMLElement>("#meteor-status").textContent = next.days === 0 ? `${next.shower.name} peak tonight!` : `Next: ${next.shower.name} in ${next.days} day${next.days === 1 ? "" : "s"}`;
  const moonNow = moonAt(new Date());
  $<HTMLElement>("#moon-status").textContent = `${phaseName(moonNow.phase)}, ${Math.round(moonNow.lit * 100)}% lit`;
  const mine = loadMine();
  $<HTMLElement>("#mine-list").innerHTML = mine.length ? `<p class="pp-label">My constellations</p>${mine.map((f, k) => `<span class="mine-item"><button data-mine="${k}">${esc(f.name)}</button><button data-mine-share="${k}" aria-label="Share a picture of ${esc(f.name)}">⤴</button><button data-mine-del="${k}" aria-label="Delete ${esc(f.name)}">✕</button></span>`).join("")}` : "";
}
const medalButton = (b: Badge): string => {
  const st = badgeState(logbook, b.id);
  return `<button data-badge="${b.id}" aria-label="${b.name}: ${b.how}${st.got ? ", earned" : ""}" title="${b.name}: ${b.how}">${medalSvg(b.id, st.got)}<b>${b.name}</b>${!st.got && st.done && st.goal > 1 ? `<span class="medal-bar"><i style="width:${(100 * st.done) / st.goal}%"></i></span>` : ""}</button>`;
};
/** One line about a badge: how to earn it and how far along you are. */
function badgeLine(id: string): string {
  const b = BADGES.find((x) => x.id === id)!, st = badgeState(logbook, id);
  return `<b>${b.name}</b>${b.rare ? ' <em class="rare">Rare</em>' : ""} <span>${b.how}</span>${st.got ? " <em>Earned</em>" : st.goal > 1 ? ` <em>${st.done} of ${st.goal}</em>` : ""}`;
}
let badgeShown: string | null = null;
function renderBadges(): void {
  const got = BADGES.filter((b) => logbook.has(b.id)).length;
  $<HTMLElement>("#badge-count").textContent = String(got);
  $<HTMLElement>("#badge-total").textContent = String(BADGES.length);
  $<HTMLElement>("#badge-bar").style.width = `${(100 * got) / BADGES.length}%`;
  $<HTMLButtonElement>("#badge-share").hidden = got === 0;
  const near = nextBadge(logbook);
  $<HTMLElement>("#badge-say").innerHTML = badgeShown ? badgeLine(badgeShown) : near ? `<i>Closest:</i> ${badgeLine(near.id)}` : "Tap a badge to see how to earn it.";
  $<HTMLElement>("#badge-list").innerHTML = BADGE_GROUPS.map((g) => `<li class="medal-group">${g.name}</li>${BADGES.filter((b) => b.group === g.id).map((b) => `<li class="${logbook.has(b.id) ? "got" : ""}${b.id === badgeShown ? " on" : ""}">${medalButton(b)}</li>`).join("")}`).join("");
}
$<HTMLElement>("#badge-list").addEventListener("click", (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>("[data-badge]")?.dataset.badge;
  if (!id) return;
  badgeShown = badgeShown === id ? null : id;
  renderBadges();
  $<HTMLElement>(`#badge-list [data-badge="${id}"]`).focus({ preventScroll: true });
});
/** A short row on the title page: the last few badges earned, then the next ones to go for. */
function renderLpMedals(): void {
  const got = BADGES.filter((b) => logbook.has(b.id)).length;
  $<HTMLElement>("#lp-badge-count").textContent = String(got);
  $<HTMLElement>("#lp-badge-total").textContent = String(BADGES.length);
  $<HTMLElement>("#lp-medal-row").innerHTML = [...BADGES.filter((b) => logbook.has(b.id)).slice(-5), ...BADGES.filter((b) => !logbook.has(b.id) && !b.rare)].slice(0, 8).map((b) => `<div class="lp-medal${logbook.has(b.id) ? " got" : ""}">${medalButton(b)}</div>`).join("");
}
$<HTMLElement>("#lp-medal-row").addEventListener("click", (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>("[data-badge]")?.dataset.badge;
  if (id) $<HTMLElement>("#lp-badge-say").innerHTML = badgeLine(id);
});
renderLpMedals();
const esc = (t: string) => t.replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]!);
const todayKey = () => `starmap.daily.${daySeed(new Date())}`;
function dailyBest(): number | null { try { const v = localStorage.getItem(todayKey()); return v === null ? null : Number(v); } catch { return null; } }

playPanel.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const v = t.closest<HTMLElement>("[data-goview]");
  if (v) { togglePanel(playBtn, playPanel, false); setView(v.dataset.goview as View); return; }
  const l = t.closest<HTMLElement>("[data-lesson]");
  const g = t.closest<HTMLElement>("[data-game]");
  const m = t.closest<HTMLElement>("[data-mine]"), md = t.closest<HTMLElement>("[data-mine-del]"), ms = t.closest<HTMLElement>("[data-mine-share]");
  if (ms) { const f = loadMine()[Number(ms.dataset.mineShare)]; if (f) void sendCard({ kind: "constellation", kicker: "A constellation I made", title: f.name, lines: ["Drawn star by star in the real sky. Open Starloom to make your own."], figure: figureShape(f.lines) }, `My constellation "${f.name}" on Starloom`); return; }
  if (md) { const all = loadMine(); all.splice(Number(md.dataset.mineDel), 1); saveMine(all); refreshPlayPanel(); return; }
  if (m) { togglePanel(playBtn, playPanel, false); showFigure(loadMine()[Number(m.dataset.mine)]); return; }
  if (!l && !g) return;
  const from = hubTab;
  fromTab = { tab: from, el: g ?? l, top: playPanel.scrollTop };
  togglePanel(playBtn, playPanel, false);
  if (g && pageFromHash(`#${g.dataset.game}`)) hubBack = from; // closing Satellites, Planets or News comes back here
  if (l) { if (hunt) endHunt(); endQuiz(); fromTab = null; tours.start(l.dataset.lesson!); return; }
  startGame(g!.dataset.game!);
  fromTab = null;
});
/** Open any game, lesson list or explore feature by name (from the Play menu or the title page). */
function startGame(game: string): void {
  if (game !== "listen" && !listenBar.hidden) stopListening();
  if (game === "lessons" || HUB_TABS.includes(game as HubTab)) { openHub(game === "lessons" ? "learn" : game as HubTab); return; }
  if (game === "birthday") { togglePanel(playBtn, birthPanel, true); renderBirth(); return; }
  if (game === "meteors") { togglePanel(playBtn, meteorPanel, true); renderMeteors(); return; }
  if (game === "maker") { startMaker(); return; }
  if (game === "moon") { const d = new Date(); moonView = { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() }; togglePanel(playBtn, moonPop, true); renderMoon(); return; }
  if (game === "worlds") { togglePanel(playBtn, worldsPop, true); renderWorlds(); return; }
  if (game === "listen") { startListening(); return; }
  if (game === "hologram") { void openHologramMode(); return; }
  if (game === "offline") { openOffline(); return; }
  if (game === "point") { void startPointing(); return; }
  if (game === "scale") { openScale(); return; }
  if (game === "depth") { openDepth(); return; }
  if (game === "vr") { openVrSheet(); return; }
  if (game === "satellites" || game === "planets" || game === "news" || game === "films") { openPage(game); return; }
  if (game === "teach") { togglePanel(playBtn, teachPanel, true); renderTeach(); return; }
  if (game === "calendar") { togglePanel(playBtn, calPanel, true); renderCalendar($<HTMLElement>("#cal-list"), "all", 40); return; }
  if (game === "hunt") { endQuiz(); startHunt(); return; }
  startQuiz(game as QuizGame);
}

// ---------------------------------------------------------------- take it offline
const offPanel = $<HTMLElement>("#offlinepanel");
pops.push([playBtn, offPanel]);
const offline = setupOffline($<HTMLElement>("#offline-body"), { toast: (t) => showToastText(t), done: () => earn("offline"), status: (t) => { $<HTMLElement>("#offline-status").textContent = t; } });
const openOffline = () => { togglePanel(playBtn, offPanel, true); offline.open(); };
$<HTMLButtonElement>("#offline-open").addEventListener("click", openOffline);

// ---------------------------------------------------------------- hologram mode
let holo: { close: () => void; state: () => Record<string, unknown> } | null = null;
/** The whole sky as a glass globe: the brighter stars and the constellation lines, seen from outside. */
function skyGlobe(): Scene {
  const pos: number[] = [], col: number[] = [], size: number[] = [], R = 10;
  const put = (ra: number, dec: number, c: [number, number, number], s: number) => { const v = radecToVec(ra, dec); pos.push(v[0] * R, v[2] * R, -v[1] * R); col.push(...c); size.push(s); };
  for (let i = 0; cat && i < cat.count; i++) { const m = cat.g[i]; if (m < 5.2) { const k = Math.min(1, 0.35 + (5.2 - m) * 0.16), c = cat.rgb[i]; put(cat.ra[i], cat.dec[i], [(((c >> 16) & 255) / 255) * k, (((c >> 8) & 255) / 255) * k, ((c & 255) / 255) * k], 0.12 + 0.07 * (5.2 - m)); } }
  for (const f of constellations) for (const seg of f.lines) for (let k = 1; k < seg.length; k++) {
    const a = radecToVec(seg[k - 1][0], seg[k - 1][1]), b = radecToVec(seg[k][0], seg[k][1]), n = Math.max(2, Math.ceil(angSepDeg(a, b) / 0.7));
    for (let j = 1; j < n; j++) { const v: Vec3 = [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n, a[2] + ((b[2] - a[2]) * j) / n], q = vecToRadec(v); put(q.ra, q.dec, [0.1, 0.38, 0.43], 0.13); }
  }
  return { spheres: [], clouds: [{ pos: Float32Array.from(pos), col: Float32Array.from(col), size: Float32Array.from(size) }], rings: [], dist: 34, pitch: 12 };
}
/** The stars within 40 light-years, around the Sun. */
async function nearbyModel(): Promise<Scene> {
  await ensureNear();
  const pos: number[] = [], col: number[] = [], size: number[] = [];
  for (let i = 0; near && i < near.count; i++) { const [x, y, z] = nearPos(i); if (Math.hypot(x, y, z) < 12.3) { pos.push(x, z, -y); const c = near.rgb[i]; col.push(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); size.push(Math.max(0.16, 0.62 - 0.034 * near.absmag[i])); } }
  return { spheres: [{ pos: [0, 0, 0], r: 0.35, teff: 5772 }], clouds: [{ pos: Float32Array.from(pos), col: Float32Array.from(col), size: Float32Array.from(size) }], rings: [{ radius: 3.066, rgb: [0.2, 0.6, 0.7] }, { radius: 9.2, rgb: [0.2, 0.6, 0.7] }], dist: 36, pitch: 14 };
}
async function openHologramMode(first = "globe"): Promise<void> {
  if (holo) return;
  try {
    const m = await import("./ui/hologram");
    gallery.hide(); // its model would go on being drawn underneath
    const word: Record<string, string> = { star: "Stars", system: "Star systems", blackhole: "Black holes", cluster: "Clusters", nebula: "Nebulae", galaxy: "Galaxies", simulation: "Simulations" };
    holo = m.openHologram($<HTMLElement>("#hologram"), {
      first,
      subjects: [{ id: "globe", name: "The whole sky as a globe", group: "The sky", scene: async () => skyGlobe() }, { id: "nearby", name: "Stars near the Sun", group: "The sky", scene: nearbyModel },
        ...["blackhole", "galaxy", "nebula", "cluster", "star", "system", "simulation"].flatMap((k) => FAMOUS.filter((f) => f.kind === k).map((f) => ({ id: f.id, name: f.name, group: word[k], scene: () => sceneFor(f) })))],
      closed: () => { holo = null; if (settings.view === "objects") gallery.show(); document.body.classList.remove("in-holo"); dirty = true; },
      started: () => earn("hologram"),
      toast: (t) => showToastText(t),
    });
    document.body.classList.add("in-holo");
  } catch (e) { console.warn("hologram", e); showToastText("Hologram mode could not be loaded. Check your connection."); }
}

// ---------------------------------------------------------------- your birthday star
const birthPanel = $<HTMLElement>("#birthpanel");
pops.push([playBtn, birthPanel]);
const BIRTH_KEY = "starmap.birthday";
function renderBirth(): void {
  const input = $<HTMLInputElement>("#birth-date");
  input.max = new Date().toISOString().slice(0, 10);
  try { if (!input.value) input.value = localStorage.getItem(BIRTH_KEY) ?? ""; } catch { /* private mode */ }
  if (input.value) findBirthStar();
}
function findBirthStar(): void {
  const input = $<HTMLInputElement>("#birth-date");
  const out = $<HTMLElement>("#birth-out");
  const birth = new Date(`${input.value}T12:00:00`);
  if (!cat || Number.isNaN(birth.getTime())) { out.innerHTML = ""; return; }
  try { localStorage.setItem(BIRTH_KEY, input.value); } catch { /* private mode */ }
  const all = names.filter((n) => n.index < cat!.count && cat!.g[n.index] < 6 && cat!.plx[n.index] > 0 && cat!.plxOverErr[n.index] > 10)
    .map((n) => ({ name: n.name || n.bayer, ly: 3261.56 / cat!.plx[n.index], mag: cat!.g[n.index], index: n.index, proper: /^[A-Z][a-z' -]+$/.test(n.name ?? "") }));
  // stars with real names first ("Vega" beats "82 G. Eri"); catalogue names only when no named star is near enough
  const named = birthdayStars(all.filter((x) => x.proper), birth, new Date());
  const hits = named.length >= 2 ? named : birthdayStars(all, birth, new Date());
  if (!hits.length) { out.innerHTML = `<p class="vr-intro">No named star is close enough for that date. Try another.</p>`; return; }
  const fmt = (d: Date) => d.toLocaleDateString(dateLocale(), { month: "long", year: "numeric" });
  out.innerHTML = `<div class="birth-hero">${medalSvg("birthday", true)}<div><b>${esc(hits[0].name)}</b><span>${hits[0].ly.toFixed(1)} light-years away. The light reaching you tonight left it around ${fmt(hits[0].leftOn)}${hits[0].before ? ", just before you were born" : ", just after you were born"}.</span></div></div>
<div class="pp-list">${hits.map((h) => `<button class="tour-item" data-bstar="${h.index}"><b>Show me ${esc(h.name)}</b><span>Light left ${fmt(h.leftOn)} · mag ${h.mag.toFixed(1)}</span></button>`).join("")}
<button class="tour-item" data-bshare><b>Share a picture of it</b><span>A card to post or send, with your star on it</span></button>
<button class="tour-item" data-bsky><b>The sky the night you were born</b><span>Your place, 9 pm on ${birth.toLocaleDateString(dateLocale(), { day: "numeric", month: "long", year: "numeric" })}</span></button></div>`;
  earn("birthday");
}
$<HTMLButtonElement>("#birth-go").addEventListener("click", () => findBirthStar());
$<HTMLInputElement>("#birth-date").addEventListener("keydown", (e) => { if (e.key === "Enter") findBirthStar(); });
$<HTMLElement>("#birth-out").addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const b = t.closest<HTMLElement>("[data-bstar]");
  if (b) { togglePanel(playBtn, birthPanel, false); toSkyView(); select(Number(b.dataset.bstar), true); return; }
  if (t.closest("[data-bshare]")) {
    const hero = $<HTMLElement>("#birth-out .birth-hero");
    const name = hero.querySelector("b")?.textContent ?? "", about = hero.querySelector("span")?.textContent ?? "";
    void sendCard({ kind: "birthday", kicker: "My birthday star", title: name, lines: [about, "Find yours on Starloom."] }, `My birthday star is ${name}.`);
    return;
  }
  if (t.closest("[data-bsky]")) {
    const d = new Date(`${$<HTMLInputElement>("#birth-date").value}T21:00:00`);
    if (Number.isNaN(d.getTime())) return;
    togglePanel(playBtn, birthPanel, false);
    if (settings.view !== "horizon") setView("horizon");
    cam.observer.date = d; followNow = false; evening = false; syncWhen(); select(-1);
    cam.lookAtAltAz(HORIZON_ALT, 180); cam.fovDeg = HORIZON_FOV;
    dirty = true;
  }
});

// ---------------------------------------------------------------- account and profile (src/account/config.ts switches sign-in on)
const profilePanel = $<HTMLElement>("#profilepanel");
pops.push([playBtn, profilePanel]);
const account = setupAccount({
  settled: dataReady,
  logbook,
  constellations: () => constellations.filter((c) => c.name).map((c) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name)),
  show: (id) => { if (intro.open) intro.hide(); const c = constellations.find((x) => x.id === id); if (c) chooseConstellation(c as Constellation); },
  share: (c, text) => void sendCard(c, text),
  merged: (p) => { logbook.adopt(p.badges, p.tallies); refreshPlayPanel(); renderLpMedals(); },
  open: (on) => { if (on && intro.open) intro.hide(); togglePanel(playBtn, profilePanel, on); },
  locale: dateLocale,
});
$("#lp-privacy-more").addEventListener("click", openPrivacy);

// ---------------------------------------------------------------- teacher mode
const teachPanel = $<HTMLElement>("#teachpanel");
pops.push([playBtn, teachPanel]);
const CLASS_KEY = "starmap.className";
let teachPlan: LessonPlan | null = null;
function renderTeach(): void {
  const body = $<HTMLElement>("#teach-body");
  const proj = document.body.classList.contains("presenter");
  if (!teachPlan) {
    body.innerHTML = `<p class="vr-intro">Ready-made lessons for a class with a projector. Each plan has timings, things to open in Starloom, and a worksheet with answers to print.</p>
<button class="tour-item${proj ? " on" : ""}" data-teach-proj><b>Projector mode: ${proj ? "on" : "off"}</b><span>Bigger text and labels that read from the back of the room</span></button>
<p class="pp-label">Lesson plans</p>
<div class="pp-list">${LESSON_PLANS.map((p) => `<button class="tour-item" data-plan="${p.id}"><b>${esc(p.title)}</b><span>Ages ${esc(p.ages)} · ${p.minutes} minutes</span></button>`).join("")}</div>`;
    return;
  }
  const p = teachPlan;
  let cls = ""; try { cls = localStorage.getItem(CLASS_KEY) ?? ""; } catch { /* private mode */ }
  body.innerHTML = `<button class="link-btn teach-back" data-teach-back>← All plans</button>
<h4 class="teach-h">${esc(p.title)}</h4>
<p class="teach-meta">Ages ${esc(p.ages)} · ${p.minutes} minutes</p>
<p class="teach-goals"><b>Goals:</b> ${p.goals.map(esc).join("; ")}.</p>
<ol class="teach-steps">${p.steps.map((st, k) => `<li><span class="teach-min">${st.minutes} min</span><p>${esc(st.text)}</p>${st.open ? `<button class="link-btn" data-teach-open="${k}">Open: ${esc(st.open.label)} →</button>` : ""}</li>`).join("")}</ol>
<label class="narr-row">Class name <input id="teach-class" maxlength="40" value="${esc(cls)}" placeholder="e.g. 7B (optional)"></label>
<div class="card-actions"><button class="primary" data-teach-print>Print worksheet</button><button data-teach-proj>${proj ? "Projector mode: on" : "Projector mode: off"}</button></div>`;
}
function setPresenter(on: boolean): void {
  document.body.classList.toggle("presenter", on);
  overlay.labelScale = on ? 1.6 : 1;
  $<HTMLElement>("#teachbar").hidden = !on;
  try { localStorage.setItem("starmap.presenter", on ? "1" : "0"); } catch { /* private mode */ }
  dirty = true;
}
function printWorksheet(p: LessonPlan): void {
  const cls = ($<HTMLInputElement>("#teach-class")?.value ?? "").trim();
  try { localStorage.setItem(CLASS_KEY, cls); } catch { /* private mode */ }
  // three tick-box questions from the quiz, different each time
  const extra: Question[] = [];
  const st = quizStars(), r = seeded(Date.now() % 100000);
  for (const what of ["farther", "hotter", "bigger"] as const) { const q = compareQuestion(st, what, r); if (q) extra.push(q); }
  const lq = lightQuestion(st, EVENTS, new Date().getFullYear(), r); if (lq) extra.push(lq);
  const html = worksheetHtml(p, extra, cls);
  const w = open("", "_blank");
  if (w) { w.document.open(); w.document.write(html.replace(' onclick="print()"', "")); w.document.close(); w.document.querySelector?.(".print")?.addEventListener("click", () => w.print()); } // the site's security policy bars scripts written into markup
  else {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    a.download = `starloom-worksheet-${p.id}.html`; document.body.append(a); a.click(); a.remove();
    showToastText("Pop-ups are blocked, so the worksheet was downloaded instead.");
  }
}
teachPanel.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const plan = t.closest<HTMLElement>("[data-plan]");
  if (plan) { teachPlan = LESSON_PLANS.find((x) => x.id === plan.dataset.plan) ?? null; renderTeach(); teachPanel.scrollTop = 0; return; }
  if (t.closest("[data-teach-back]")) { teachPlan = null; renderTeach(); return; }
  if (t.closest("[data-teach-proj]")) { setPresenter(!document.body.classList.contains("presenter")); renderTeach(); return; }
  if (t.closest("[data-teach-print]") && teachPlan) { printWorksheet(teachPlan); return; }
  const o = t.closest<HTMLElement>("[data-teach-open]");
  if (o && teachPlan) {
    const step = teachPlan.steps[Number(o.dataset.teachOpen)];
    if (!step?.open) return;
    togglePanel(playBtn, teachPanel, false);
    if (step.open.kind === "game") startGame(step.open.id);
    else { if (hunt) endHunt(); endQuiz(); toSkyView(); tours.start(step.open.id); }
  }
});
$<HTMLButtonElement>("#teachbar-plan").addEventListener("click", () => { togglePanel(playBtn, teachPanel, true); renderTeach(); });
$<HTMLButtonElement>("#teachbar-off").addEventListener("click", () => { setPresenter(false); if (!teachPanel.hidden) renderTeach(); });
try { if (localStorage.getItem("starmap.presenter") === "1") setPresenter(true); } catch { /* private mode */ }

// ---------------------------------------------------------------- space calendar
// Worked out once for the place (in the background), shown on the title page and in Play → Explore.
const calPanel = $<HTMLElement>("#calpanel");
pops.push([playBtn, calPanel]);
let calCache: { key: string; events: SkyEvent[] } | null = null;
function calEvents(): SkyEvent[] {
  const o = cam.observer;
  const key = `${o.latDeg.toFixed(1)},${o.lonDeg.toFixed(1)},${new Date().toDateString()}`;
  if (calCache?.key !== key) {
    const from = new Date(); from.setHours(0, 0, 0, 0);
    calCache = { key, events: skyEvents(from, 366, o.latDeg, o.lonDeg).filter((e) => e.date >= from) };
  }
  return calCache.events;
}
const CAL_ICON: Record<string, string> = { eclipse: "◐", moon: "○", planet: "♃", meeting: "☌", meteor: "☄", season: "☀" };
const CAL_NAME: Record<string, string> = { eclipse: "Eclipse", moon: "Moon", planet: "Planet", meeting: "Close meeting", meteor: "Meteors", season: "Season" };
function renderCalendar(list: HTMLElement, filter: string, limit: number): number {
  const all = calEvents().filter((e) => filter === "all" ? e.kind !== "moon" || /Full|New/.test(e.title) : e.kind === filter);
  const shown = all.slice(0, limit);
  let month = "";
  list.innerHTML = shown.map((e) => {
    const m = e.date.toLocaleDateString(dateLocale(), { month: "long", year: "numeric" });
    const head = m !== month ? `<li class="cal-month">${m}</li>` : "";
    month = m;
    const days = Math.round((new Date(e.date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400e3);
    const soon = days === 0 ? "Today" : days === 1 ? "Tomorrow" : days < 8 ? `In ${days} days` : "";
    return `${head}<li class="cal-item cal-${e.kind}${e.visible === false ? " cal-away" : ""}">
<div class="cal-date"><b>${e.date.getDate()}</b><span>${e.date.toLocaleDateString(dateLocale(), { weekday: "short" })}</span></div>
<div class="cal-body"><span class="cal-tag"><i aria-hidden="true">${CAL_ICON[e.kind]}</i>${CAL_NAME[e.kind]}${soon ? ` · <em>${soon}</em>` : ""}</span><b>${esc(e.title)}</b><span class="cal-detail">${esc(e.detail)}</span>
<span class="cal-actions"><button data-cal-see="${e.id}">See it in the sky</button><button data-cal-ics="${e.id}">Add to calendar</button></span></div><button class="cal-fold" aria-expanded="false" aria-label="${esc(e.title)}"></button></li>`;
  }).join("") || `<li class="cal-wait">Nothing of this kind in the next year.</li>`;
  return all.length;
}
function seeEvent(id: string): void {
  const e = calEvents().find((x) => x.id === id);
  if (!e) return;
  if (intro.open) intro.hide();
  togglePanel(playBtn, calPanel, false);
  tours.stop(); stopMeteors(); stopMaker();
  // show it at a time it can be seen: meteors after midnight, Mercury and Venus in twilight, the rest at the moment itself
  const d = new Date(e.date);
  if (e.kind === "meteor") { d.setDate(d.getDate() + 1); d.setHours(2, 0, 0, 0); }
  else if (/morning sky/.test(e.title)) d.setHours(5, 30, 0, 0);
  else if (/evening sky/.test(e.title)) d.setHours(19, 0, 0, 0);
  else if (e.kind === "planet" || (e.kind === "meeting" && d.getHours() > 6 && d.getHours() < 18)) d.setHours(21, 0, 0, 0);
  cam.observer.date = d; followNow = false; evening = false; syncWhen();
  bodies = solarSystem(cam.observer);
  select(-1);
  let ra = e.look?.ra, dec = e.look?.dec;
  const b = e.look?.body ? bodies.find((x) => x.name === e.look!.body) : undefined;
  if (b) { ra = b.ra; dec = b.dec; }
  const up = ra !== undefined && dec !== undefined && altAz(radecToVec(ra, dec), cam.observer.latDeg, cam.observer.lonDeg, d).alt > 0;
  setView(up || ra === undefined ? "horizon" : "planetarium");
  if (ra !== undefined && dec !== undefined) goTo(ra, dec, settings.view === "horizon" ? 90 : 60);
  if (b) { selectedBody = b.name; renderDetails(); }
  if (e.kind === "meteor") { const s = upcomingShowers(new Date(e.date.getTime() - 86400e3)).find((x) => e.id.startsWith(`meteor-${x.shower.id}`)); if (s) watchShower(s.shower, s.peak); }
  showToastText(`${e.title} · ${d.toLocaleString(dateLocale(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}${up || ra === undefined ? "" : " · below your horizon then"}`);
  dirty = true;
}
function downloadIcs(id: string): void {
  const e = calEvents().find((x) => x.id === id);
  if (!e) return;
  const url = URL.createObjectURL(new Blob([icsFor(e)], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${e.title.replace(/[^\w ]+/g, "").trim().replace(/ +/g, "-")}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  earn("planner");
}
for (const list of ["#cal-list", "#lp-cal-list"]) $<HTMLElement>(list).addEventListener("click", (ev) => {
  const t = ev.target as HTMLElement;
  const see = t.closest<HTMLElement>("[data-cal-see]"), ics = t.closest<HTMLElement>("[data-cal-ics]");
  const fold = t.closest<HTMLElement>(".cal-fold"); // on a phone each event is one line until you tap it
  if (fold) { ev.stopPropagation(); fold.setAttribute("aria-expanded", String(fold.parentElement!.classList.toggle("open"))); }
  else if (see) { ev.stopPropagation(); seeEvent(see.dataset.calSee!); }
  else if (ics) { ev.stopPropagation(); downloadIcs(ics.dataset.calIcs!); }
});
const LP_EVENTS = 4;
let lpFilter = "all", lpLimit = LP_EVENTS;
function renderLpCalendar(): void {
  const total = renderCalendar($<HTMLElement>("#lp-cal-list"), lpFilter, lpLimit);
  $<HTMLButtonElement>("#lp-cal-more").hidden = total <= lpLimit;
  $<HTMLElement>("#lp-cal-where").textContent = `Eclipses, planets, meteor showers and the Moon for the next twelve months, worked out for ${placeName()}.`;
  const next = calEvents().find((e) => e.kind !== "moon");
  if (next) $<HTMLElement>("#cal-status").textContent = `Next: ${next.title}, ${next.date.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}`;
}
document.querySelector(".cal-filters")!.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-cal]");
  if (!b) return;
  lpFilter = b.dataset.cal!; lpLimit = LP_EVENTS;
  document.querySelectorAll<HTMLButtonElement>(".cal-filters button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  renderLpCalendar();
});
$<HTMLButtonElement>("#lp-cal-more").addEventListener("click", () => { lpLimit = 400; renderLpCalendar(); });

// ---------------------------------------------------------------- meteor showers
const meteorPanel = $<HTMLElement>("#meteorpanel");
pops.push([playBtn, meteorPanel]);
function renderMeteors(): void {
  const now = new Date();
  $<HTMLElement>("#meteor-list").innerHTML = upcomingShowers(now).map(({ shower: s, peak, days }) => {
    const when = days === 0 ? "Peaks tonight" : days === 1 ? "Peaks tomorrow night" : `Peaks ${peak.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })} · in ${days} days`;
    return `<button class="tour-item meteor-item" data-shower="${s.id}"><b>${s.name}${days <= 1 ? ` <i class="hot">${days ? "Tomorrow" : "Tonight"}</i>` : ""}</b><span>${when} · up to ${s.zhr} an hour · ${s.speed} km/s</span><span class="meteor-note">From ${s.parent}. ${s.note}</span></button>`;
  }).join("");
}
$<HTMLElement>("#meteor-list").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-shower]");
  const hit = b && upcomingShowers(new Date()).find((x) => x.shower.id === b.dataset.shower);
  if (!hit) return;
  togglePanel(playBtn, meteorPanel, false);
  watchShower(hit.shower, hit.peak);
});
function watchShower(s: Shower, peak: Date): void {
  if (hunt) endHunt();
  endQuiz(); tours.stop(); stopMaker();
  if (settings.view !== "horizon") setView("horizon");
  const d = new Date(peak); d.setHours(2, 0, 0, 0); d.setDate(d.getDate() + 1); // the small hours after the peak evening are best
  cam.observer.date = d; followNow = false; evening = false; syncWhen();
  select(-1);
  goTo(s.ra, s.dec, 110);
  meteors = { shower: s, streaks: [], last: 0 };
  const moon = Math.round(100 * Illumination(AeBody.Moon, d).phase_fraction);
  $<HTMLElement>("#meteorbar-text").textContent = `${s.name} · ${d.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}, 2 am · radiant marked · Moon ${moon}% lit${moon > 60 ? " (it will wash out the faint ones)" : ""}`;
  $<HTMLElement>("#meteorbar").hidden = false;
  earn("meteor");
  dirty = true;
}
function stopMeteors(): void { meteors = null; $<HTMLElement>("#meteorbar").hidden = true; dirty = true; }
$<HTMLButtonElement>("#meteorbar-stop").addEventListener("click", () => stopMeteors());

// ---------------------------------------------------------------- the Moon tonight
const moonPop = $<HTMLElement>("#moonpanel");
pops.push([playBtn, moonPop]);
let moonView: MoonView = { year: 2026, month: 0, day: 1 };
function renderMoon(): void { $<HTMLElement>("#moon-body").innerHTML = moonPanel(moonView, cam.observer.latDeg, cam.observer.lonDeg, dateLocale()); }
$<HTMLElement>("#moon-body").addEventListener("click", (e) => {
  const t = e.target as HTMLElement, step = t.closest<HTMLElement>("[data-moon-step]"), day = t.closest<HTMLElement>("[data-moon-day]");
  if (step) { const d = new Date(moonView.year, moonView.month + Number(step.dataset.moonStep), 1); moonView = { year: d.getFullYear(), month: d.getMonth(), day: 1 }; renderMoon(); $<HTMLElement>(`[data-moon-step="${step.dataset.moonStep}"]`).focus(); earn("moon"); return; }
  if (day) { moonView.day = Number(day.dataset.moonDay); renderMoon(); $<HTMLElement>(`[data-moon-day="${moonView.day}"]`).focus(); earn("moon"); return; }
  if (!t.closest("[data-moon-show]")) return;
  togglePanel(playBtn, moonPop, false);
  const now = new Date(), today = now.getFullYear() === moonView.year && now.getMonth() === moonView.month && now.getDate() === moonView.day;
  cam.observer.date = today ? now : new Date(moonView.year, moonView.month, moonView.day, 21); followNow = today; evening = false; syncWhen();
  const moon = solarSystem(cam.observer).find((b) => b.name === "Moon");
  if (moon) chooseBody(moon, cam.mode === "map" ? undefined : Math.min(cam.fovDeg, 30));
});

// ---------------------------------------------------------------- you on other worlds
const worldsPop = $<HTMLElement>("#worldspanel"), worldsDate = $<HTMLInputElement>("#worlds-date"), worldsKg = $<HTMLInputElement>("#worlds-kg");
pops.push([playBtn, worldsPop]);
function renderWorlds(): void {
  worldsDate.max = new Date().toISOString().slice(0, 10);
  try { if (!worldsDate.value) worldsDate.value = localStorage.getItem(BIRTH_KEY) ?? ""; } catch { /* private mode */ }
  const born = new Date(`${worldsDate.value}T12:00:00`), ok = !Number.isNaN(born.getTime()) && born < new Date(), kg = Number(worldsKg.value);
  $<HTMLElement>("#worlds-body").innerHTML = worldsPanel(ok ? born : null, kg > 0 && kg <= 1000 ? kg : 10, dateLocale());
  if (ok) earn("worlds");
}
worldsDate.addEventListener("change", () => { try { if (worldsDate.value) localStorage.setItem(BIRTH_KEY, worldsDate.value); } catch { /* private mode */ } renderWorlds(); });
worldsKg.addEventListener("input", () => renderWorlds());

// ---------------------------------------------------------------- listen to the sky
const listenCanvas = $<HTMLCanvasElement>("#listen"), listenBar = $<HTMLElement>("#listenbar");
const SWEEP = 14; // seconds
let listening: Playing | null = null;
/** The stars in the picture, above the ground when there is one. */
function starsInView(): SkyStar[] {
  if (!cat) return [];
  const out: SkyStar[] = [], m = cam.matrix(), years = yearsOffset();
  for (let i = 0; i < cat.count; i++) {
    if (cat.g[i] > 6.5) continue;
    const at = years ? starNow(i) : { ra: cat.ra[i], dec: cat.dec[i] }, v = radecToVec(at.ra, at.dec), p = cam.project(v, m);
    if (!p || p.x < 0 || p.y < 0 || p.x > cam.width || p.y > cam.height) continue;
    if (cam.mode === "horizon" && altAz(v, cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date).alt < 0) continue;
    out.push({ x: p.x, y: p.y, mag: cat.g[i], bpRp: cat.bpRp[i], colour: noteColour(cat.bpRp[i]) });
  }
  return out;
}
function startListening(): void {
  if (!cat) return;
  listening?.stop();
  if (hunt) endHunt();
  endQuiz(); tours.stop(); stopMaker(); stopMeteors(); toSkyView(); select(-1);
  slew = null;
  const notes = compose(starsInView(), cam.width, SWEEP);
  listenBar.hidden = false;
  $<HTMLElement>("#listenbar-text").textContent = notes.length ? `Playing ${notes.length} stars, left to right` : "No bright stars here. Zoom out or turn, then play again.";
  if (!notes.length) return;
  listenCanvas.hidden = false;
  const began = performance.now();
  listening = play(notes, listenCanvas, SWEEP, () => {
    listening = null; listenCanvas.hidden = true;
    if (performance.now() - began < SWEEP * 1000 || listenBar.hidden) return;
    $<HTMLElement>("#listenbar-text").textContent = "Move to another part of the sky and play again.";
    earn("listen");
  });
}
function stopListening(): void { listenBar.hidden = true; listening?.stop(); }
$<HTMLButtonElement>("#listenbar-stop").addEventListener("click", () => stopListening());
$<HTMLButtonElement>("#listenbar-again").addEventListener("click", () => startListening());
// moving the sky would leave the rings behind, so the sound stops with it
for (const c of [glCanvas, ovCanvas]) for (const ev of ["pointerdown", "wheel"]) c.addEventListener(ev, () => { if (listening) { listening.stop(); $<HTMLElement>("#listenbar-text").textContent = "Move to another part of the sky and play again."; } }, { passive: true });

// ---------------------------------------------------------------- make your own constellation
const MINE_KEY = "starmap.mine";
function loadMine(): MyFigure[] {
  try { return (JSON.parse(localStorage.getItem(MINE_KEY) ?? "[]") as string[]).map(decodeFigure).filter((f): f is MyFigure => !!f); } catch { return []; }
}
function saveMine(all: MyFigure[]): void { try { localStorage.setItem(MINE_KEY, JSON.stringify(all.slice(-20).map(encodeFigure))); } catch { /* private mode */ } }
const makerCard = $<HTMLElement>("#makercard");
function startMaker(): void {
  if (hunt) endHunt();
  endQuiz(); tours.stop(); stopMeteors();
  toSkyView();
  if (settings.view === "map") setView("planetarium");
  select(-1);
  maker = { lines: [[]], lifted: false };
  shown = null;
  $<HTMLInputElement>("#maker-name").value = "";
  makerCard.hidden = false;
  document.body.classList.add("making");
  syncMaker();
}
function stopMaker(): void {
  if (!maker) return;
  maker = null;
  makerCard.hidden = true;
  document.body.classList.remove("making");
  dirty = true;
}
function makerAdd(ra: number, dec: number): void {
  if (!maker) return;
  let seg = maker.lines[maker.lines.length - 1];
  if (maker.lifted) { seg = []; maker.lines.push(seg); maker.lifted = false; }
  const last = seg[seg.length - 1];
  if (last && Math.abs(last[0] - ra) < 1e-6 && Math.abs(last[1] - dec) < 1e-6) return;
  seg.push([ra, dec]);
  syncMaker();
}
function syncMaker(): void {
  if (!maker) return;
  const n = maker.lines.reduce((t, l) => t + l.length, 0);
  $<HTMLElement>("#maker-count").textContent = `${n} star${n === 1 ? "" : "s"}`;
  $<HTMLButtonElement>("#maker-save").disabled = !maker.lines.some((l) => l.length > 1);
  $<HTMLButtonElement>("#maker-undo").disabled = n === 0;
  dirty = true;
}
$<HTMLButtonElement>("#maker-undo").addEventListener("click", () => {
  if (!maker) return;
  const seg = maker.lines[maker.lines.length - 1];
  if (seg.length) seg.pop(); else if (maker.lines.length > 1) maker.lines.pop();
  syncMaker();
});
$<HTMLButtonElement>("#maker-lift").addEventListener("click", () => { if (maker) { maker.lifted = true; syncMaker(); } });
$<HTMLButtonElement>("#maker-exit").addEventListener("click", () => stopMaker());
$<HTMLButtonElement>("#maker-save").addEventListener("click", async () => {
  if (!maker) return;
  const fig: MyFigure = { name: $<HTMLInputElement>("#maker-name").value.trim() || "My constellation", lines: maker.lines.filter((l) => l.length > 1) };
  if (!fig.lines.length) return;
  const all = loadMine(); all.push(fig); saveMine(all);
  const url = `${location.origin}${location.pathname}?mine=${encodeFigure(fig)}${location.hash}`;
  stopMaker();
  showFigure(fig);
  earn("maker");
  let copied = false;
  try { if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: fig.name, text: `My constellation "${fig.name}" on Starloom`, url }); copied = true; } } catch { /* cancelled */ }
  if (!copied) { try { await navigator.clipboard.writeText(url); copied = true; } catch { /* not allowed */ } }
  showToastText(copied ? `Saved “${fig.name}”. Link copied: send it to a friend.` : `Saved “${fig.name}”.`);
});
function showFigure(f: MyFigure | undefined): void {
  if (!f) return;
  shown = f;
  toSkyView();
  if (settings.view === "map") setView("planetarium");
  const pts = f.lines.flat();
  const v = pts.reduce<Vec3>((a, [ra, dec]) => { const u = radecToVec(ra, dec); return [a[0] + u[0], a[1] + u[1], a[2] + u[2]]; }, [0, 0, 0]);
  const c = vecToRadec(v);
  const span = Math.max(...pts.map(([ra, dec]) => angSepDeg(radecToVec(ra, dec), radecToVec(c.ra, c.dec))));
  goTo(c.ra, c.dec, Math.min(120, Math.max(20, span * 2.8)));
  dirty = true;
}
/** Send a link to a page about something: the phone's own share sheet, else the clipboard. */
async function shareLink(title: string, url: string): Promise<void> {
  if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: `${title} · Starloom`, url }); } catch { /* cancelled */ } return; }
  try { await navigator.clipboard.writeText(url); showToastText("Link copied"); } catch { showToastText(url); }
}

function showToastText(text: string): void {
  toastEl.textContent = text;
  toastEl.hidden = false;
  toastEl.classList.remove("in"); void toastEl.offsetWidth; toastEl.classList.add("in");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; showMedal(); }, 4200); // a badge that was waiting comes next
}

/** Home-made figures and meteor shower animation, drawn over the sky. */
function drawExtras(now: number): void {
  const fig = maker ? { name: $<HTMLInputElement>("#maker-name").value.trim(), lines: maker.lines } : shown;
  if (!fig && !meteors) return;
  const ctx = ovCanvas.getContext("2d")!;
  const gold = settings.red ? "#ff6a5a" : "#ffc46b";
  if (fig) {
    ctx.save();
    ctx.strokeStyle = gold; ctx.fillStyle = gold; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.shadowColor = gold; ctx.shadowBlur = 8;
    const all: { x: number; y: number }[] = [];
    for (const seg of fig.lines) {
      ctx.beginPath();
      let pen = false;
      for (const [ra, dec] of seg) {
        const p = cam.project(radecToVec(ra, dec));
        if (!p) { pen = false; continue; }
        all.push(p);
        if (pen) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
        pen = true;
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    for (const p of all) { ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill(); }
    if (all.length && fig.name) {
      const cx = all.reduce((t, p) => t + p.x, 0) / all.length, cy = Math.min(...all.map((p) => p.y)) - 16;
      ctx.font = "600 15px 'Geist Variable', system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(fig.name.toUpperCase(), cx, cy);
      ctx.textAlign = "start";
    }
    ctx.restore();
  }
  if (meteors) {
    const r = cam.project(radecToVec(meteors.shower.ra, meteors.shower.dec));
    const R = Math.min(cam.width, cam.height);
    if (now - meteors.last > 260 + Math.random() * 500 && meteors.streaks.length < 6) { meteors.streaks.push(spawnStreak(now)); meteors.last = now; }
    meteors.streaks = meteors.streaks.filter((m) => now - m.born < m.life);
    ctx.save();
    if (r) {
      ctx.strokeStyle = gold; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.2; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(r.x, r.y, 16, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = gold; ctx.font = "500 12px 'DM Mono', monospace"; ctx.textAlign = "center";
      ctx.fillText(`${meteors.shower.name.toUpperCase()} RADIANT`, r.x, r.y - 24);
      ctx.textAlign = "start";
      for (const m of meteors.streaks) {
        const f = (now - m.born) / m.life;
        const d0 = (m.r0 + f * m.len * 1.6) * R, d1 = d0 + m.len * R * Math.min(1, f * 3);
        const x0 = r.x + Math.cos(m.a) * d0, y0 = r.y + Math.sin(m.a) * d0, x1 = r.x + Math.cos(m.a) * d1, y1 = r.y + Math.sin(m.a) * d1;
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(1, `rgba(255,250,235,${(m.bright * (1 - f)).toFixed(2)})`);
        ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/** Named stars with what Gaia (or Hipparcos) tells us about them, for the comparison and light questions. */
let factsCache: StarFacts[] | null = null;
function quizStars(): StarFacts[] {
  if (factsCache && factsCache.length) return factsCache;
  if (!cat) return [];
  const out: StarFacts[] = [];
  for (const n of names) {
    const i = n.index;
    if (!(cat.g[i] < 4.5)) continue;
    const plx = cat.plx[i], good = plx > 0 && cat.plxOverErr[i] > 5;
    const gp = gaia?.props(cat.ids[i]);
    out.push({ name: n.name, index: i, mag: cat.g[i], ly: good ? 3261.56 / plx : undefined,
      teff: gp?.teff && gp.teff > 0 ? gp.teff : undefined, radius: gp?.r && gp.r > 0 ? gp.r : undefined });
  }
  if (gaia) factsCache = out; // only keep once Gaia's measurements are in
  return out;
}
const figs = (): Fig[] => constellations.map((f) => ({ id: f.id, name: f.name, label: f.label }));

type QuizGame = "con" | "compare" | "light" | "daily" | "lesson";
let quiz: { game: QuizGame; run: QuizRun; streak: number; namesWere: boolean; title: string } | null = null;
let focusConst: string | null = null;
const quizCard = $<HTMLElement>("#quizcard");
const GAME_TITLE: Record<QuizGame, string> = { con: "Constellation quiz", compare: "Higher or lower", light: "Light time machine", daily: "Daily challenge", lesson: "Quick check" };

function makeQuestions(game: QuizGame, check?: Check): Question[] {
  const r = Math.random, stars = quizStars(), year = new Date().getFullYear(), out: Question[] = [];
  if (game === "daily") return dailyQuestions(daySeed(new Date()), figs(), stars, EVENTS, year);
  if (game === "lesson" && check) return [{ kind: "compare", what: "brighter", a: { name: "", mag: 0 }, b: { name: "", mag: 0 }, ...check }];
  const used = new Set<string>();
  const kinds: CompareKind[] = ["farther", "bigger", "hotter", "brighter"];
  for (let k = 0; k < 10; k++) {
    const q = game === "con" ? constellationQuestion(figs(), r, used) : game === "light" ? lightQuestion(stars, EVENTS, year, r) : compareQuestion(stars, kinds[k % 4], r);
    if (q) { out.push(q); if (q.kind === "con") used.add(q.id); }
  }
  return out;
}

function startQuiz(game: QuizGame, check?: Check, title?: string): void {
  if (!cat) return;
  if (hunt) endHunt();
  tours.stop();
  const qs = makeQuestions(game, check);
  if (!qs.length) return;
  if (settings.view === "objects") setView("planetarium"); // questions are asked over the sky, not over a wall of pictures
  quiz = { game, run: new QuizRun(qs), streak: 0, namesWere: settings.showNames, title: title ?? GAME_TITLE[game] };
  document.body.classList.add("quizzing");
  showQuestion();
}

function showQuestion(): void {
  if (!quiz) return;
  const { run } = quiz, q = run.q;
  quizCard.hidden = false;
  quizCard.classList.remove("over");
  $<HTMLElement>("#quiz-name").textContent = quiz.title;
  $<HTMLElement>("#quiz-score").textContent = run.questions.length > 1 ? `${Math.min(run.i + 1, run.questions.length)} of ${run.questions.length} · Score ${run.score}` : "";
  $<HTMLElement>("#quiz-explain").hidden = true;
  $<HTMLButtonElement>("#quiz-next").hidden = true;
  $<HTMLButtonElement>("#quiz-share").hidden = true;
  $<HTMLButtonElement>("#quiz-card").hidden = true;
  if (!q) return finishQuiz();
  $<HTMLElement>("#quiz-prompt").textContent = q.prompt;
  $<HTMLElement>("#quiz-choices").innerHTML = q.choices.map((c, k) => `<button data-choice="${k}">${c.replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[m]!)}</button>`).join("");
  // point the sky at what the question is about
  focusConst = null;
  if (q.kind === "con") {
    if (settings.view !== "planetarium") setView("planetarium");
    if (settings.showNames) toggle("showNames", false);
    if (!settings.showLines) toggle("showLines", true);
    select(-1);
    focusConst = q.id;
    goTo(q.at[0], q.at[1], 70);
  } else if (q.kind === "light" && q.star.index !== undefined) {
    if (settings.view === "space" || settings.view === "objects") setView("planetarium");
    select(q.star.index);
    const p = starNow(q.star.index);
    goTo(p.ra, p.dec, 40);
  }
  dirty = true;
}

$<HTMLElement>("#quiz-choices").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-choice]");
  if (!b || !quiz) return;
  const q = quiz.run.q!, k = Number(b.dataset.choice);
  const right = quiz.run.answer(k);
  if (right === null) return;
  $<HTMLElement>("#quiz-choices").querySelectorAll<HTMLButtonElement>("button").forEach((x, j) => {
    x.disabled = true;
    x.classList.toggle("right", j === q.answer);
    x.classList.toggle("wrong", j === k && !right);
  });
  const ex = $<HTMLElement>("#quiz-explain");
  ex.textContent = `${right ? "Right! " : "Not quite. "}${q.explain}`;
  ex.hidden = false;
  if (q.kind === "con" && settings.showLines) toggle("showLines", true); // keep the shape up while they read
  quiz.streak = right ? quiz.streak + 1 : 0;
  if (quiz.game === "con" && quiz.streak >= 5) earn("con-ace");
  if (q.kind === "light" && right) count("light", q.star.name);
  const nb = $<HTMLButtonElement>("#quiz-next");
  nb.hidden = false;
  nb.textContent = quiz.run.i >= quiz.run.questions.length - 1 ? "Finish" : "Next ▶";
  nb.focus({ preventScroll: true });
  $<HTMLElement>("#quiz-score").textContent = quiz.run.questions.length > 1 ? `${quiz.run.i + 1} of ${quiz.run.questions.length} · Score ${quiz.run.score}` : "";
});
$<HTMLButtonElement>("#quiz-next").addEventListener("click", () => {
  if (!quiz) return;
  if (quiz.run.done) { endQuiz(); return; }
  quiz.run.next();
  showQuestion();
});
$<HTMLButtonElement>("#quiz-exit").addEventListener("click", () => endQuiz());
$<HTMLButtonElement>("#quiz-share").addEventListener("click", async () => {
  if (!quiz) return;
  const label = new Date().toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" });
  const text = quiz.run.shareText(label);
  const b = $<HTMLButtonElement>("#quiz-share");
  try { await navigator.clipboard.writeText(text); b.textContent = "Copied!"; } catch { b.textContent = "Couldn't copy"; }
});

$<HTMLButtonElement>("#quiz-card").addEventListener("click", () => {
  if (!quiz) return;
  const { run } = quiz, n = run.questions.length;
  const day = new Date().toLocaleDateString(dateLocale(), { day: "numeric", month: "long", year: "numeric" });
  void sendCard({ kind: "daily", kicker: `Daily sky challenge · ${day}`, title: `${run.score} out of ${n}`,
    lines: [run.marks.map((m) => (m ? "✓" : "✗")).join("  "), run.score === n ? "A perfect score. Can you match it?" : "Five new questions every day. Can you beat me?"] },
    `I got ${run.score}/${n} on today's Starloom sky challenge.`);
});

$<HTMLButtonElement>("#badge-share").addEventListener("click", () => {
  const got = BADGES.filter((b) => logbook.has(b.id));
  if (!got.length) return;
  void sendCard({ kind: "badges", kicker: "My Starloom logbook", title: `${got.length} of ${BADGES.length} badges`, medals: got.map((b) => medalSvg(b.id, true)),
    lines: [got.slice(0, 8).map((b) => b.name).join(" · ") + (got.length > 8 ? " …" : "")] }, `I've earned ${got.length} of ${BADGES.length} badges on Starloom.`);
});

/** Makes a share card and sends it (share sheet on phones, a download elsewhere). */
async function sendCard(c: ShareCard, text: string): Promise<void> {
  showToastText("Making your picture…");
  try {
    const r = await shareCard(c, text);
    if (r === "saved" || r === "shared") earn("sharer");
    if (r === "saved") showToastText("Picture saved to your downloads.");
    else if (r === "shared") showToastText("Shared.");
  } catch { showToastText("Couldn't make the picture on this device."); }
}

function finishQuiz(): void {
  if (!quiz) return;
  const { run, game } = quiz;
  focusConst = null;
  quizCard.classList.add("over");
  $<HTMLElement>("#quiz-choices").innerHTML = "";
  const n = run.questions.length;
  $<HTMLElement>("#quiz-prompt").textContent = n === 1 ? (run.score ? "Lesson complete!" : "Lesson complete") : `${run.score} out of ${n}`;
  const ex = $<HTMLElement>("#quiz-explain");
  ex.hidden = false;
  if (game === "daily") {
    try { localStorage.setItem(todayKey(), String(Math.max(run.score, dailyBest() ?? 0))); } catch { /* private mode */ }
    earn("daily");
    if (run.score === n) earn("perfect");
    logbook.tally("days", String(daySeed(new Date())));
    count("regular", String(daySeed(new Date())));
    const days = bestStreak(logbook.items("days"));
    if (days >= 3) earn("streak3");
    if (days >= 7) earn("streak7");
    ex.textContent = `${run.marks.map((m) => (m ? "✓" : "✗")).join(" ")}  · Come back tomorrow for five new questions.`;
    const sh = $<HTMLButtonElement>("#quiz-share");
    sh.hidden = false; sh.textContent = "Copy score";
    $<HTMLButtonElement>("#quiz-card").hidden = false;
  } else ex.textContent = n === 1 ? "Try another lesson, or a game, from Play." : run.score >= n * 0.8 ? "Excellent! Play again for new questions." : "Play again for new questions.";
  const nb = $<HTMLButtonElement>("#quiz-next");
  nb.hidden = false; nb.textContent = "Done";
  $<HTMLElement>("#quiz-score").textContent = "";
  dirty = true;
}

function endQuiz(): void {
  if (!quiz) return;
  if (quiz.namesWere && !settings.showNames) toggle("showNames", true);
  quiz = null;
  focusConst = null;
  quizCard.hidden = true;
  document.body.classList.remove("quizzing");
  dirty = true;
}
$<HTMLButtonElement>("#hunt-hint").addEventListener("click", () => {
  if (!hunt) return;
  if (hunt.done) { startHunt(); return; }
  const h = hunt.hint();
  $<HTMLElement>("#hunt-msg").textContent = h;
  if (hunt.hints === 2 && hunt.target) {
    const k = hipIndex(hunt.target.hip);
    if (k >= 0) { const p = starNow(k); goTo(p.ra + (Math.random() - 0.5) * 16, p.dec + (Math.random() - 0.5) * 10); }
  }
});
$<HTMLButtonElement>("#hunt-skip").addEventListener("click", () => {
  if (hunt?.target && hunt.reveal()) revealHunt(`Here's ${hunt.target.name}.`);
});
$<HTMLButtonElement>("#hunt-exit").addEventListener("click", () => endHunt());

// ---------------------------------------------------------------- where am I?
const locator = new Locator(() => resetView(), (ra, dec) => {
  if (settings.view === "space" || settings.view === "objects") return;
  goTo(ra, dec);
}, () => updateLocator());
document.body.appendChild(locator.el);
function resetView(): void {
  if (settings.view === "space") { flyTo(-1); return; }
  if (cam.mode === "map") { const t0 = performance.now(), ms = prefersReducedMotion() ? 0 : 900; slew = { s: new Slew(cam.centre, { lon: 0, lat: 0 }, 60, 60, ms, t0), map: { k0: cam.mapScale, k1: mapStart(), y0: cam.mapOffsetY, y1: 0, t0, ms } }; pendingLook = null; dirty = true; return; }
  if (cam.mode === "horizon") { slew = { s: new Slew(cam.centre, { lon: 180, lat: HORIZON_ALT }, cam.fovDeg, HORIZON_FOV, prefersReducedMotion() ? 0 : 900, performance.now()) }; return; }
  goTo(83.8, 0, 90);
}
const raText = (ra: number) => { const h = ((ra / 15) % 24 + 24) % 24; return `${Math.floor(h)}h ${String(Math.floor((h % 1) * 60)).padStart(2, "0")}m`; };
const decText = (d: number) => `${d >= 0 ? "+" : "−"}${Math.abs(Math.round(d))}°`;
function updateLocator(): void {
  if (settings.view === "objects") return;
  if (settings.view === "space") {
    const t = spaceCam.target;
    const pc = Math.hypot(...t), ly = pc * 3.26156;
    const dir = pc > 0.05 ? galacticDirection(t) : null;
    const con = dir ? nearestConstellation(dir.ra, dir.dec, constellations, 40) : null;
    const where = atStar >= 0 && near ? nearLabel(atStar) : pc < 0.05 ? "the Sun" : "open space";
    const look = Math.atan2(Math.sin(spaceCam.yaw * DEG), -Math.cos(spaceCam.yaw * DEG));
    locator.drawSpace(t, look, 50, `At ${where}`,
      pc < 0.05 ? "Home. Every dot is a real star within 163 light-years." : `${ly < 100 ? ly.toFixed(1) : Math.round(ly)} light-years from the Sun${con ? `, towards ${con}` : ""}`,
      settings.red, () => flyTo(-1));
    return;
  }
  const c = vecToRadec(cam.centreVec());
  const whole = cam.mode === "map" && cam.mapScale <= 1.15;
  let border: { ra: number; dec: number }[] | null = null;
  if (!whole && !(cam.mode === "horizon" && cam.fovDeg > 100)) {
    border = [];
    const W = innerWidth, H = innerHeight, n = 18;
    const edge: [number, number][] = [];
    for (let i = 0; i < n; i++) edge.push([(W * i) / n, 0]);
    for (let i = 0; i < n; i++) edge.push([W, (H * i) / n]);
    for (let i = 0; i < n; i++) edge.push([W - (W * i) / n, H]);
    for (let i = 0; i < n; i++) edge.push([0, H - (H * i) / n]);
    for (const [x, y] of edge) { const v = cam.unproject(x, y); if (v) border.push(vecToRadec(v)); }
    if (border.length < 8) border = null;
  }
  const con = whole ? null : nearestConstellation(c.ra, c.dec, constellations);
  // during the constellation quiz the locator must not give the answer away
  let title = focusConst ? "Mystery constellation" : whole ? "The whole sky" : con ? (innerWidth < 701 ? con : `Looking at ${con}`) : "Looking at open sky";
  let sub = `RA ${raText(c.ra)} · Dec ${decText(c.dec)} · ${Math.round(cam.fieldDeg())}° across`;
  if (cam.mode === "horizon") {
    const aa = altAz(cam.centreVec(), cam.observer.latDeg, cam.observer.lonDeg, cam.observer.date);
    sub = facing(aa.az, aa.alt);
    if (!con && !focusConst) title = "Your sky right now";
  }
  if (locator.el.hidden !== whole) locator.el.hidden = whole; // the big map is the whole sky already
  locator.drawSky({ centre: c, border, northUp: null }, title, sub, settings.red, (x, y, w, h) => {
    const k = Math.min(w / (4 * Math.SQRT2), h / (2 * Math.SQRT2)) * 0.96;
    const inv = mollweideInverse((w / 2 - x) / k, (h / 2 - y) / k);
    return inv ? { ra: (inv.lon + 360) % 360, dec: inv.lat } : null;
  });
}

// ---------------------------------------------------------------- title screen
const intro = new Intro($<HTMLElement>("#intro"), (a: IntroAction, arg?: string) => {
  const sky = (v: View) => { if (settings.view !== v) setView(v); };
  if (a === "launch") { if (settings.view === "objects") sky("map"); }
  else if (a === "tonight") sky("horizon");
  else if (a === "objects") sky("objects");
  else if (a === "tour") { if (settings.view === "objects") sky("map"); openHub("learn"); }
  else if (a === "vr") { if (settings.view === "objects") sky("map"); void dataReady.then(() => openVrSheet()); }
  else if (a === "game") { if (settings.view === "objects" || settings.view === "space") sky("planetarium"); void dataReady.then(() => startGame(arg ?? "daily")); }
  else if (a === "map") sky("map");
  else if (a === "space") sky("space");
  else if (a === "time") { if (settings.view === "objects" || settings.view === "space") sky("map"); $<HTMLButtonElement>("#time-btn").click(); }
  else if (a === "find") { if (settings.view === "objects") sky("map"); $<HTMLButtonElement>("#find").click(); }
  else if (a === "hunt") { // "Play & learn": open the menu of lessons and games
    if (settings.view === "objects" || settings.view === "space") sky("map");
    void dataReady.then(() => { if (!hunt && !quiz) openHub("games"); });
  }
  dirty = true;
  settleSoon();
});
// a constellation someone shared with you
{
  const q = new URLSearchParams(location.search).get("mine");
  const f = q ? decodeFigure(q) : null;
  if (f) void dataReady.then(() => { if (intro.open) intro.hide(); showFigure(f); showToastText(`“${f.name}”: a constellation someone made for you`); });
}
let tonightLine = { at: 0, text: "…" };
intro.setInfo(() => {
  const { latDeg: lat, lonDeg: lon } = cam.observer, now = new Date();
  const lst = (((SiderealTime(now) + lon / 15) % 24) + 24) % 24;
  const hh = Math.floor(lst), mm = Math.floor((lst - hh) * 60), ss = Math.floor(((lst - hh) * 60 - mm) * 60);
  if (now.getTime() - tonightLine.at > 60000) { // the planet search is not free: once a minute
    try {
      const t = tonight(lat, lon, now);
      const up = t.planets.filter((p) => p.visible).map((p) => p.name).slice(0, 2);
      tonightLine = { at: now.getTime(), text: `Moon ${Math.round(t.moon.illumination * 100)}% lit${up.length ? ` · ${up.join(", ")} up` : ""}` };
    } catch { tonightLine = { at: now.getTime(), text: "—" }; }
  }
  const p2 = (n: number) => String(n).padStart(2, "0");
  return {
    place: `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"} · ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`,
    lst: `${p2(hh)}:${p2(mm)}:${p2(ss)}`,
    tonight: tonightLine.text,
  };
});
void showStars();
intro.onAllHidden = () => earn("hidden");
const brandEl = $<HTMLElement>(".brand");
const openIntro = () => { if (!intro.open) { tours.stop(); renderLpMedals(); intro.show(); } };
brandEl.addEventListener("click", openIntro);
brandEl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openIntro(); } });
document.fonts?.ready.then(() => { dirty = true; }).catch(() => {});

// ---------------------------------------------------------------- pointer
startPointer();
(window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 800)))(() => paintTextures());
new Cursor((x, y) => {
  if (settings.view === "space" || settings.view === "objects" || intro.open || pages.current) return null;
  const v = cam.unproject(x, y);
  if (!v) return null;
  const { ra, dec } = vecToRadec(v);
  return `RA ${formatRa(ra).slice(0, 7)} · DEC ${formatDec(dec).slice(0, 8)}`;
}).start();

// ---------------------------------------------------------------- the first time here
const coach = $<HTMLElement>("#coach"), COACH_KEY = "starmap.coached";
let coached = false; try { coached = localStorage.getItem(COACH_KEY) === "1"; } catch { /* private mode: shown once a visit */ }
function endCoach(): void { if (coached) return; coached = true; coach.hidden = true; try { localStorage.setItem(COACH_KEY, "1"); } catch { /* private mode */ } }
/** Two lines on how to look around, the first time someone stands under the sky; gone for good once they start. */
function syncCoach(): void { const off = coached || !cat || intro.open || !!pages.current || !playPanel.hidden || !!openTool() || settings.view === "objects"; if (coach.hidden !== off) coach.hidden = off; }
$<HTMLButtonElement>("#coach-ok").addEventListener("click", endCoach);
$<HTMLButtonElement>("#coach-tour").addEventListener("click", () => { endCoach(); tours.start("highlights"); });
let coachDrag = 0;
glCanvas.addEventListener("pointermove", (e) => { if (!coached && !coach.hidden && e.buttons && (coachDrag += Math.hypot(e.movementX, e.movementY)) > 500) endCoach(); });

// ---------------------------------------------------------------- asking for a star, once
const askBox = $<HTMLElement>("#askstar");
let askTimer: ReturnType<typeof setTimeout> | null = null;
/** After a finished tour or a few badges, and only once things are quiet again, ask once for a star on GitHub. Never again after that. */
function thankLater(): void {
  if (askTimer || !timeToAsk({ asked: wasAsked(), tours: logbook.items("tours").length, badges: logbook.count, classroom: document.body.classList.contains("presenter"), embedded: window.top !== window })) return;
  const quiet = () => settings.view !== "objects" && !intro.open && !pages.current && playPanel.hidden && !openTool() && !insideBusy() && toastEl.hidden && !medalQueue.length && coach.hidden && !document.hidden && !document.querySelector("dialog[open]");
  const look = () => { if (!quiet()) { askTimer = setTimeout(look, 4000); return; } askTimer = null; noteAsked(); askBox.hidden = false; };
  askTimer = setTimeout(look, 6000);
}
askBox.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("a, button")) askBox.hidden = true; });

// ---------------------------------------------------------------- where the visitor is
// Back goes up one level: tool, page, tab, sky, title page. Everything below only says what is open and how to close it.
const TOOLS: [string, () => boolean, () => void][] = [
  ["search", () => searchAll.open, () => searchAll.close()],
  ["vr", () => !!vr, () => exitVr()],
  ["point", () => !!pointing, () => stopPointing()],
  ["hologram", () => !!holo, () => holo?.close()],
  ["scale", () => !!scale, () => closeScale()],
  ["tour", () => !!tours.tour, () => tours.stop()],
  ["quiz", () => !!quiz, () => endQuiz()],
  ["hunt", () => !!hunt, () => endHunt()],
  ["listen", () => !listenBar.hidden, () => stopListening()],
  ["meteors", () => !!meteors, () => stopMeteors()],
  ["maker", () => !!maker, () => { if (!maker?.lines.some((l) => l.length)) stopMaker(); }], // never throw away a drawing
  ["depth", () => !!depth, () => closeDepth()],
  ["finder", () => finder.open, () => finder.toggle()],
  ["panel", () => pops.some(([, p]) => p !== playPanel && !p.hidden), () => { for (const [b, p] of pops) if (p !== playPanel && !p.hidden) { togglePanel(b, p, false); return; } }],
  ["details", () => !$<HTMLElement>("#details").hidden, () => $<HTMLButtonElement>("#close-details").click()],
];
const openTool = () => TOOLS.find(([, open]) => open());
function whereNow(): Step {
  if (intro.open) return { d: 0, hash: "", key: "" };
  const thing = settings.view === "objects" ? gallery.shown : null;
  const at: Step = pages.current ? { d: 3, hash: `#${pages.current}`, key: "" } : !playPanel.hidden ? { d: 2, hash: `#${hubTab}`, key: "" }
    : thing ? { d: 2, hash: `#objects/${thing}`, key: "" } : { d: 1, hash: hashForView(settings.view), key: "" };
  if (pages.current) return at;
  const tool = openTool(); if (!tool) return at;
  const pop = tool[0] === "panel" ? pops.find(([, p]) => p !== playPanel && !p.hidden)![1] : null, tab = pop && dialogFrom.get(pop)?.tab;
  return { d: 5, hash: tab ? `#${tab}` : at.hash, key: pop ? pop.id : tool[0] };
}
/** Someone pressed Back or Forward: show the place that belongs to that step. */
function backTo(s: Step): void {
  for (let k = 0; k < 8; k++) { const t = openTool(); if (!t || s.key) break; t[2](); if (t[1]()) return; }
  if (s.d === 0) { hubBack = null; pages.close(); if (!playPanel.hidden) togglePanel(playBtn, playPanel, false); openIntro(); return; }
  if (intro.open) intro.hide();
  goAddress(s.hash, true);
}
function goAddress(hash: string, back = false): void {
  if (hash === PRIVACY_HASH) { if (!insideOpen()) openPrivacy(); return; }
  const page = pageFromHash(hash), tab = hubFromHash(hash);
  if (page) { if (pages.current !== page) openPage(page); return; }
  if (pages.current) { hubBack = null; pages.close(); }
  if (tab) { if (playPanel.hidden || hubTab !== tab) openHub(tab, back); return; }
  if (!playPanel.hidden) togglePanel(playBtn, playPanel, false);
  const v = viewFromHash(hash), thing = objectFromHash(hash);
  if (v && v !== settings.view) setView(v);
  if (thing) { if (gallery.shown !== thing) void gallery.open(thing); } else if (v === "objects" && gallery.shown) gallery.close();
}
const TITLES: Record<string, string> = { "#map": "Sky map", "#planetarium": "Planetarium", "#tonight": "Tonight's sky", "#3d": "Nearby stars in 3D", "#objects": "Objects in 3D", "#satellites": "Satellites", "#planets": "Planetary systems", "#news": "Space news", "#films": "Films", "#discover": "Discover", "#learn": "Learn", "#games": "Games", "#badges": "Badges" };
const HOME_TITLE = document.title;
function nameTab(): void {
  const { hash } = whereNow(), thing = objectFromHash(hash), t = thing ? FAMOUS.find((f) => f.id === thing)?.name : TITLES[hash];
  const name = t ? `${translateNow(t)} · Starloom` : HOME_TITLE;
  if (document.title !== name) document.title = name;
}
let settling = false;
/** After whatever is happening now is over, note where that left the visitor. */
function settleSoon(): void {
  if (settling || !trail) return;
  settling = true;
  // (a window on top has a step of its own in the history: two steps back at once could lead off the site)
  queueMicrotask(() => { settling = false; fitPad(); syncCoach(); if (!insideBusy()) trail?.settle(); nameTab(); const asked = trail?.away; if (asked) setTimeout(() => trail?.unstick(asked), 1500); });
}
function beginTrail(): void {
  if (trail) return;
  trail = new Trail(browserHost(), whereNow, backTo);
  trail.settle(); nameTab(); syncCoach();
  void dataReady.then(settleSoon);
  addEventListener("popstate", (e) => {
    if (!trail) return;
    if (!trail.popped(e.state) && !(e.state as { inside?: boolean } | null)?.inside) { if (intro.open && location.hash) intro.hide(); goAddress(location.hash); trail.restart(); }
    nameTab();
  });
  // most things open and close by being hidden or shown
  // (setting "hidden" to what it already is counts as a change too: those are passed over, or this would go round for ever)
  const seen = new MutationObserver((list) => { if (list.some((m) => m.oldValue !== (m.target as Element).getAttribute(m.attributeName!))) settleSoon(); });
  seen.observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["hidden", "open"] });
  seen.observe($<HTMLElement>("#intro"), { attributes: true, attributeOldValue: true, attributeFilter: ["class"] });
}

// ---------------------------------------------------------------- start
const json = (f: string) => fetch(`${DATA}/${f}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
/** Lets the browser show what is ready before the next piece of work (a tab in the background shows nothing, so it does not wait long). */
const painted = () => new Promise<void>((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 120); });
async function start(): Promise<void> {
  ready = true;
  resize();
  const arrivedWith = ARRIVED; // setView rewrites the hash, so decide about the title screen first
  if (shouldShowIntro(arrivedWith, false)) account?.welcome(); // at the front door; a link to something goes straight there
  setView(viewFromHash(arrivedWith) ?? settings.view);
  const page = pageFromHash(arrivedWith);
  const tab = hubFromHash(arrivedWith);
  const thing = objectFromHash(arrivedWith);
  if (page) void dataReady.then(() => { openPage(page); beginTrail(); });
  else if (tab) void dataReady.then(() => { openHub(tab); beginTrail(); });
  else { if (shouldShowIntro(arrivedWith, introSkipped())) intro.show(); if (thing) void gallery.open(thing); beginTrail(); if (arrivedWith === PRIVACY_HASH) openPrivacy(); }
  syncToggles();
  document.body.classList.toggle("red", settings.red);
  syncWhen();
  syncTravelUi();
  requestAnimationFrame(frame);
  intro.bootStep("fetch", "", false);
  // everything the first sky needs is asked for at once
  const [listed, namesCame, figuresCame] = [loadManifest(DATA), json("names.json"), json("constellations.json")];
  let whole: Promise<Catalog> | null = null; // every star you can see without a telescope, when a smaller band goes ahead of it
  try {
    manifest = await listed;
    const m = manifest, bands = [...m.bands].sort((a, b) => a.gmax - b.gmax), ahead = !bands[0].file && bands[1];
    if (ahead) {
      cat = await loadCatalog(DATA, bands[0].gmax, m).catch(() => null);
      whole = loadCatalog(DATA, Math.min(ahead.gmax, 8), m);
      if (!cat) { cat = await whole; whole = null; } else whole.catch(() => { /* looked at below */ });
    } else cat = await loadCatalog(DATA, Math.min(bands[0].gmax, 8), m);
  } catch (err) {
    status.textContent = `Couldn't load the star data. ${(err as Error).message}`;
    intro.setStatus("STAR DATA UNAVAILABLE", false);
    intro.bootStep("fetch", "unavailable", false);
    intro.booted();
    return;
  }
  await painted(); // the title page first
  renderer.setCatalog(cat);
  dirty = true;
  intro.setStatus("STAR DATA READY", true);
  intro.bootStep("fetch", `${thousands(cat.count)} stars`);
  intro.bootCount(cat.count);
  index = new SkyIndex(cat.ra, cat.dec);
  intro.bootStep("index", "ready");
  const bright: { ra: number; dec: number; g: number }[] = [];
  for (let i = 0; i < cat.count; i++) if (cat.g[i] < 3.6) bright.push({ ra: cat.ra[i], dec: cat.dec[i], g: cat.g[i] });
  locator.setBrightStars(bright);
  intro.bootStep("names", "", false);
  status.textContent = "";
  if (isPreview(cat.release)) {
    const b = $<HTMLDivElement>("#banner");
    $<HTMLSpanElement>("#banner-text").innerHTML = `Preview data<span class="long"> (HYG catalogue)</span>, not Gaia yet`;
    let dismissed = false;
    try { dismissed = sessionStorage.getItem("starmap.banner") === "hidden"; } catch { /* ignore */ }
    b.hidden = dismissed;
    $<HTMLButtonElement>("#banner-close").addEventListener("click", () => {
      b.hidden = true;
      try { sessionStorage.setItem("starmap.banner", "hidden"); } catch { /* ignore */ }
      dirty = true;
    });
  }
  const [n, c] = await Promise.all([namesCame, figuresCame]);
  namesJson = n ?? [];
  names = parseNames(namesJson, cat);
  if (c) {
    constellations = ((c.constellations ?? []) as ConstellationFigure[]).map((f) => ({ ...f, name: f.name.replace(/\s+/g, " ") }));
    genitives = Object.fromEntries((c.constellations ?? []).filter((f: { genitive?: string }) => f.genitive)
      .map((f: { id: string; genitive: string }) => [f.id, f.genitive]));
    for (const f of constellations) {
      f.stars = f.lines.map((seg) => seg.map(([ra, dec]) => index!.nearest(ra, dec, 0.3, (i) => cat!.g[i] < 7)));
    }
  }
  intro.bootStep("names", `${constellations.length} constellations`);
  { const { latDeg: lat, lonDeg: lon } = cam.observer; intro.bootStep("place", `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`); }
  intro.booted();
  dirty = true;
  await painted();
  fetch(`${DATA}/milkyway.json`).then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d) { milkyWay = d; renderer.setMilkyWay(d); dirty = true; } void loadGaiaSky().catch(() => { /* the plain map stays */ }); })
    .catch(() => { /* the glow is optional */ });
  // the rest of the naked-eye stars, before anything that needs to find one
  if (whole) {
    upgrading = true;
    try { useCatalog(await whole); } catch { /* the brightest stay; zooming in asks again */ }
    upgrading = false;
  }
  let fullerBand: Promise<unknown> = Promise.resolve();
  if (cat.gmax < 8 && manifest.bands.some((b) => b.gmax === 8)) {
    upgrading = true;
    fullerBand = loadCatalog(DATA, 8, manifest).then(useCatalog).catch(() => { /* keep the bright band */ }).finally(() => { upgrading = false; });
  }
  fetch(`${DATA}/tiles.json`).then((r) => (r.ok ? r.json() : null))
    .then((j) => { if (j) { tileSet = new TileSet(j, TILE_BUDGET); dirty = true; } })
    .catch(() => { /* no tiles: the site uses the single deeper band if there is one */ });
  const model = (f: string) => fetch(`./models/${f}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  // Gaia's extra measurements (1.4 MB) wait until the stars themselves have arrived
  void fullerBand.then(() => Promise.all([model("starprops.json"), model("blackholes.json"), model("exoplanets.json")])).then(([sp, bh, ex]) => {
    gaia = new GaiaExtras(sp, bh ?? [], ex);
    marksCache = { all: gaia.markers(true), few: gaia.markers(false) };
    dirty = true;
    lastBody = ""; renderDetails(); // show Gaia's measurements for a star that is already open
  });
  fetch(`${DATA}/messier.json`).then((r) => (r.ok ? r.json() : null))
    .then((j) => { dso = parseDso(j); dirty = true; })
    .catch(() => { /* deep-sky layer is optional */ });
  markDataReady();
  // get both 3D viewers compiling in the background, so the first star or object opens without a wait
  // (a busy or slow device may never be "idle", so each waits at most a few seconds)
  const idle = (f: () => void, timeout = 4000) => {
    let done = false;
    const once = () => { if (!done) { done = true; f(); } };
    globalThis.requestIdleCallback?.(once);
    setTimeout(once, "requestIdleCallback" in globalThis ? timeout : 300);
  };
  idle(() => { ensureDetailViewer(); idle(() => gallery.prewarm()); });
  idle(() => renderLpCalendar(), 1500);
  (window as unknown as { starmap: unknown }).starmap = {
    /** For scripts/uhd.mjs, which makes the 4K pictures and videos of the objects ahead of time. */
    studio: async (id: string, words = true, detail: 0 | 1 | 2 = 1) => { const f = FAMOUS.find((x) => x.id === id)!, m = await import("./ui/uhd"); return m.Studio.open({ id, name: f.name, kind: f.kind }, await freshScene(f), words, detail); },
    cam, select, search: (q: string) => search(q, cat!, names),
    get selected() { return selected; }, get gmax() { return Math.max(cat?.gmax ?? 0, ...[...loadedTiles.values()].map((t) => t.entry.gmax)); },
    get tilesLoaded() { return loadedTiles.size; }, get starsDrawn() { return renderer.starCount(); },
    redraw() { dirty = true; }, start: startGame, setView, closeHologram: () => holo?.close(),
    starScreen(name: string) {
      const hit = search(name, cat!, names)[0];
      if (!hit) return null;
      const p = starNow(hit.index);
      return cam.project(radecToVec(p.ra, p.dec));
    },
    spaceCam, get nearSelected() { return nearSelected; }, get nearCount() { return near?.count ?? 0; },
    get flying() { return !!flight; }, get atStar() { return atStar; },
    get huntTarget() { return hunt?.target?.name ?? null; }, get slewing() { return !!slew; },
    /** Tests: in phone VR, turn the head toward a sky position (as the motion sensors would). */
    vrAim(ra: number, dec: number) {
      const m = cam.base(), v = radecToVec(ra, dec);
      tracker.look = [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
      tracker.up = [0, 0, 1];
      tracker.live = true;
    },
    /** Tests: in phone VR, look by mouse again, at a height above (or below) the horizon. */
    vrTilt(lat: number) { tracker.live = false; cam.centre = { lon: cam.centre.lon, lat }; dirty = true; },
    get page() { return pages.current ? { name: pages.current, ...(pages.handle?.state() ?? {}) } : null; }, pages,
    get headset() { return headset?.state() ?? null; }, endHeadset: () => headset?.end(), headsetDo: (id: string) => headset?.act(id),
    get depth() { return depth ? { name: depth.d.name, stars: depth.d.stars.length, side: depth.side } : null; }, openDepth,
    get scale() { return scale ? { stop: scale.stop, t: scale.t, title: $<HTMLElement>("#scale-title").textContent } : null; },
    get pointing() { return pointing ? { label: $<HTMLElement>("#pointbar-text").textContent, roll: cam.roll } : null; },
    get hologram() { return holo?.state() ?? null; },
    get offline() { return offline.state(); },
    get vr() { return vr ? { locked: vr.locked?.title ?? null, stop: vr.tour ? vr.tour.i : null, phase: vr.tour?.phase ?? null, menu: vr.menu ? vrMenuItems().map((i) => i.id) : null } : null; },
  };
  dirty = true;
}
if (hasGl) start();
if (savedLang() !== "en") earn("polyglot");
void startI18n().catch((e) => console.warn("language", e)); // stays in English if the dictionary can't be loaded

// Install as an app: Chrome and Edge offer a prompt; on iPhone it's Share → Add to Home Screen.
{
  const btns = [$<HTMLButtonElement>("#lp-install"), $<HTMLButtonElement>("#off-install")];
  const show = (on: boolean) => { for (const b of btns) b.hidden = !on; };
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
  let prompt: (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }) | null = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); prompt = e as typeof prompt; show(!standalone); });
  addEventListener("appinstalled", () => { show(false); prompt = null; showToastText("Starloom is installed: find it on your home screen."); });
  if (ios && !standalone) show(true);
  for (const b of btns) b.addEventListener("click", async () => {
    if (prompt) { await prompt.prompt(); const r = await prompt.userChoice.catch(() => null); if (r?.outcome === "accepted") show(false); prompt = null; return; }
    if (ios) showToastText("Tap the Share button, then “Add to Home Screen”.");
  });
}
// Links from the guide pages straight to a constellation (?see=ori), or to its stars from the side (?see=ori&in=3d)
{
  const ask = new URLSearchParams(location.search), see = ask.get("see")?.toLowerCase();
  if (see) void dataReady.then(() => {
    const c = (constellations as Constellation[]).find((f) => f.id.toLowerCase() === see); if (!c) return;
    if (intro.open) intro.hide();
    if (ask.get("in") === "3d") openDepth(c.id); else chooseConstellation(c);
  });
}
// Shortcuts and links straight into a game or the calendar (?play=daily, ?play=calendar…)
{
  const play = new URLSearchParams(location.search).get("play");
  if (play && /^[a-z]+$/.test(play)) void dataReady.then(() => { if (intro.open) intro.hide(); startGame(play); });
}

// Offline use at dark sites: what was opened is kept (sw.js); "Take it offline" downloads the rest.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  const keep = () => { navigator.serviceWorker?.register("./sw.js").catch(() => { /* not allowed here, e.g. inside a sandboxed preview */ }); };
  if (navigator.serviceWorker?.controller) keep(); else void dataReady.then(() => setTimeout(keep, 300)); // on a first visit the stars go first
}
