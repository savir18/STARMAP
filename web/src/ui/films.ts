// "Films": short films made from the star data (see docs/films.md), to watch here or download.
// The 1080p files come with the site; the 4K ones are too big for it and come from the repo's `films` branch.
import { FAMOUS } from "../data/objects";
import { filmUrl, objectMedia } from "../data/uhd-files";
import { download, insideOpen, openMedia } from "./inside";
import "./page.css";
import "./films.css";

export interface Film { id: string; title: string; seconds: number; say: string; real: string; mb: { hd: number; uhd: number } }
export const FILMS: Film[] = [
  { id: "collision", title: "The Milky Way meets Andromeda", seconds: 40, mb: { hd: 21, uhd: 76 },
    say: "Three million stars in two galaxies that pass, swing back and merge into one.",
    real: "A simplified simulation of one possible future, not a forecast. Gravity pulls each star towards both galaxies, but not towards other stars." },
  { id: "orbits", title: "Twice around the galaxy", seconds: 38, mb: { hd: 21, uhd: 76 },
    say: "The Sun's 3.5 million nearest mapped stars, carried round the Milky Way for 460 million years. A ball of neighbours stretches into a ring.",
    real: "Starts from measured positions and speeds. The galaxy's pull is a smooth standard model, without its spiral arms or bar." },
  { id: "flight", title: "Leaving the Sun behind", seconds: 40, mb: { hd: 24, uhd: 83 },
    say: "Fly out past 6.7 million stars and look back from 29,000 light-years away.",
    real: "Every star is at its measured distance. The dark gaps are dust. The long spokes are not real: far distances are less certain, which smears stars along our line of sight." },
  { id: "trails", title: "The paths of our neighbours", seconds: 30, mb: { hd: 13, uhd: 42 },
    say: "Every mapped star within 326 light-years, each drawing its path across our sky for the next 400,000 years.",
    real: "Measured motions, carried on in straight lines through space." },
  { id: "drift", title: "7.3 million stars on the move", seconds: 32, mb: { hd: 15, uhd: 53 },
    say: "The whole sky over the next million years. Dust lanes and star clusters slowly blur as every star goes its own way.",
    real: "Measured motions, carried on in straight lines. The dust is where stars are hidden today; in truth it would move too." },
];
export const hdUrl = (id: string) => `./films/${id}-1080p.mp4`;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** The guided tours as films: the real sky, with a stop at the 3D model of each thing it is about. */
export const TOUR_FILMS: Film[] = [
  { id: "tour-highlights", title: "Highlights of the sky", seconds: 80, mb: { hd: 22, uhd: 69 }, say: "Seven sights every stargazer should know", real: "" },
  { id: "tour-neighbours", title: "Our stellar neighbourhood", seconds: 77, mb: { hd: 17, uhd: 57 }, say: "Fly through space to the nearest stars", real: "" },
  { id: "tour-lifecycle", title: "The life of a star", seconds: 84, mb: { hd: 23, uhd: 73 }, say: "From cloud, to star, to giant, to remnant", real: "" },
];

const filmCard = (f: Film): string => `<article data-film="${f.id}">
<div class="fm-box"><video playsinline preload="none" poster="./films/${f.id}.webp" src="${hdUrl(f.id)}" aria-label="${f.title}"></video><button class="fm-play" aria-label="Play the film"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l10.500-6.500z"/></svg></button><span class="fm-time" translate="no">${clock(f.seconds)}</span></div>
<h4>${f.title}</h4><p>${f.say}</p>${f.real ? `<details><summary>How real is it?</summary><p>${f.real}</p></details>` : ""}
<p class="fm-get"><button class="pg-btn primary" data-watch>Watch in 4K</button><button class="pg-btn" data-get><span>Download 4K</span><small translate="no">${f.mb.uhd} MB</small></button><a class="pg-btn" href="${hdUrl(f.id)}" download="starloom-${f.id}-1080p.mp4"><span>Download 1080p</span><small translate="no">${f.mb.hd} MB</small></a></p>
<p class="fm-bad" role="status" hidden>This film could not be loaded. Check your connection and try again.</p></article>`;

const objectCard = (f: { id: string; name: string }): string => `<li data-object="${f.id}"><button class="fm-thumb" data-show="picture" tabindex="-1" aria-hidden="true"><img src="./thumbs/${f.id}.webp" alt="" width="640" height="400" loading="lazy"></button><b>${f.name}</b><span><button data-show="picture">4K picture</button><button data-show="video">4K video</button></span></li>`;

export function openFilms(host: HTMLElement, o: { onClose: () => void }): { close: () => void; state: () => Record<string, unknown> } {
  host.innerHTML = `<div class="fm"><header class="pg-head fm-head"><div><h2>Films</h2><p class="pg-sub">Simulations, tours and 3D objects. Watch them here or download them in 4K.</p></div><button class="pg-close" data-close aria-label="Close films">✕</button></header>
<section aria-labelledby="fm-a"><h3 id="fm-a">Simulations</h3><div class="fm-grid first">${FILMS.map(filmCard).join("")}</div></section>
<section aria-labelledby="fm-b"><h3 id="fm-b">Guided tours</h3><p>Each one flies through the real sky and stops at our 3D models.</p><div class="fm-grid three">${TOUR_FILMS.map(filmCard).join("")}</div></section>
<section aria-labelledby="fm-c"><h3 id="fm-c">3D objects</h3><p>Every object as a 4K picture and a short 4K video. These are models, not photographs.</p><ul class="fm-things">${FAMOUS.map(objectCard).join("")}</ul></section>
<p class="fm-foot">You may share and use our films and pictures. Please keep the credit: Starloom, data ESA/Gaia/DPAC.</p></div>`;
  const videos = [...host.querySelectorAll("video")];
  for (const v of videos) {
    // the player's own buttons would cover the picture, so they come once it has been started
    const play = v.parentElement!.querySelector<HTMLButtonElement>(".fm-play")!;
    play.addEventListener("click", () => { v.controls = true; play.hidden = true; v.focus({ preventScroll: true }); void v.play().catch(() => { /* the error is shown below the film */ }); });
    v.addEventListener("play", () => { for (const w of videos) if (w !== v) w.pause(); v.closest("article")!.classList.add("on"); });
    v.addEventListener("error", () => { v.closest("article")!.querySelector<HTMLElement>(".fm-bad")!.hidden = false; });
  }
  host.querySelector(".fm")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button"), film = b?.closest<HTMLElement>("[data-film]"), thing = b?.closest<HTMLElement>("[data-object]");
    const f = film && [...FILMS, ...TOUR_FILMS].find((x) => x.id === film.dataset.film), o = thing && FAMOUS.find((x) => x.id === thing.dataset.object);
    if (f && b!.hasAttribute("data-watch")) openMedia({ title: f.title, thumb: `./films/${f.id}.webp`, video: { uhd: filmUrl(f.id), hd: hdUrl(f.id), mb: f.mb.uhd } }, "video");
    else if (f && b!.hasAttribute("data-get")) void download(b!, filmUrl(f.id), "video", f.mb.uhd);
    else if (o) openMedia(objectMedia(o), b!.dataset.show as "picture" | "video");
  });
  let closed = false;
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.fullscreenElement && !insideOpen()) { e.stopPropagation(); close(); } };
  addEventListener("keydown", onKey, true);
  const close = () => { if (closed) return; closed = true; removeEventListener("keydown", onKey, true); for (const v of videos) { v.pause(); v.removeAttribute("src"); v.load(); } o.onClose(); };
  host.querySelector("[data-close]")!.addEventListener("click", close);
  host.classList.add("ready");
  return { close, state: () => ({ films: videos.length, playing: videos.filter((v) => !v.paused).length }) };
}
