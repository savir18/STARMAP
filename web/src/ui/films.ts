// "Films": short films made from the star data (see docs/films.md), to watch here or download.
// The 1080p files come with the site; the 4K ones are too big for it and come from the repo's `films` branch.
import "./page.css";
import "./films.css";

export interface Film { id: string; title: string; seconds: number; say: string; real: string; mb: { hd: number; uhd: number } }
export const FILMS: Film[] = [
  { id: "collision", title: "The Milky Way meets Andromeda", seconds: 40, mb: { hd: 0, uhd: 0 },
    say: "Three million stars in two galaxies that pass, swing back and merge into one.",
    real: "A simplified simulation of one possible future, not a forecast. Gravity pulls each star towards both galaxies, but not towards other stars." },
  { id: "orbits", title: "Twice around the galaxy", seconds: 38, mb: { hd: 0, uhd: 0 },
    say: "The Sun's 3.5 million nearest mapped stars, carried round the Milky Way for 460 million years. A ball of neighbours stretches into a ring.",
    real: "Starts from measured positions and speeds. The galaxy's pull is a smooth standard model, without its spiral arms or bar." },
  { id: "flight", title: "Leaving the Sun behind", seconds: 40, mb: { hd: 0, uhd: 0 },
    say: "Fly out past 6.7 million stars and look back from 29,000 light-years away.",
    real: "Every star is at its measured distance. The dark gaps are dust. The long spokes are not real: far distances are less certain, which smears stars along our line of sight." },
  { id: "trails", title: "The paths of our neighbours", seconds: 30, mb: { hd: 0, uhd: 0 },
    say: "Every mapped star within 326 light-years, each drawing its path across our sky for the next 400,000 years.",
    real: "Measured motions, carried on in straight lines through space." },
  { id: "drift", title: "7.3 million stars on the move", seconds: 32, mb: { hd: 0, uhd: 0 },
    say: "The whole sky over the next million years. Dust lanes and star clusters slowly blur as every star goes its own way.",
    real: "Measured motions, carried on in straight lines. The dust is where stars are hidden today; in truth it would move too." },
];
const UHD = "https://github.com/savir18/STARMAP/raw/films/4k";
export const hdUrl = (id: string) => `./films/${id}-1080p.mp4`;
export const uhdUrl = (id: string) => `${UHD}/${id}-4k.mp4`;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

const ESA: [string, string, string][] = [
  ["The best Milky Way animation, by Gaia", "2025 · 2:05", "https://www.esa.int/esatv/Videos/2025/01/The_best_Milky_Way_animation_by_Gaia"],
  ["Gaia's stellar motion for the next 1.6 million years", "2020", "https://www.esa.int/esatv/Videos/2020/12/Gaia_s_stellar_motion_for_the_next_1.6_million_years"],
  ["Gaia tracing starry strings in the Milky Way", "2019 · 2:09", "https://www.esa.int/esatv/Videos/2019/08/Gaia_tracing_starry_strings_in_the_Milky_Way"],
  ["All Gaia videos", "ESA", "https://www.cosmos.esa.int/en/web/gaia/media-gallery/videos"],
];

export function openFilms(host: HTMLElement, o: { onClose: () => void }): { close: () => void; state: () => Record<string, unknown> } {
  host.innerHTML = `<div class="fm"><header class="pg-head fm-head"><div><h2>Films</h2><p class="pg-sub">Five films made from star data. Watch them here or download them in 4K.</p></div><button class="pg-close" data-close aria-label="Close films">✕</button></header>
<div class="fm-grid">${FILMS.map((f) => `<article data-film="${f.id}">
<div class="fm-box"><video controls playsinline preload="none" poster="./films/${f.id}.webp" src="${hdUrl(f.id)}" aria-label="${f.title}"></video><span class="fm-time" translate="no">${clock(f.seconds)}</span></div>
<h3>${f.title}</h3><p>${f.say}</p><details><summary>How real is it?</summary><p>${f.real}</p></details>
<p class="fm-get"><a class="pg-btn primary" href="${uhdUrl(f.id)}" rel="noopener"><span>Download 4K</span><small translate="no">${f.mb.uhd} MB</small></a><a class="pg-btn" href="${hdUrl(f.id)}" download="starloom-${f.id}-1080p.mp4"><span>Download 1080p</span><small translate="no">${f.mb.hd} MB</small></a></p>
<p class="fm-bad" role="status" hidden>This film could not be loaded. Check your connection and try again.</p></article>`).join("")}
<aside><h3>More from ESA's Gaia team</h3><p>The scientists behind the data make films too. These open on ESA's site, where you can download them.</p><ul>${ESA.map(([t, d, u]) => `<li><a href="${u}" target="_blank" rel="noopener noreferrer" lang="en" translate="no"><b>${t}</b><span>${d}</span></a></li>`).join("")}</ul></aside></div>
<p class="fm-foot">You may share and use our films. Please keep the credit: Starloom, data ESA/Gaia/DPAC.</p></div>`;
  const videos = [...host.querySelectorAll("video")];
  for (const v of videos) {
    v.addEventListener("play", () => { for (const w of videos) if (w !== v) w.pause(); v.closest("article")!.classList.add("on"); });
    v.addEventListener("error", () => { v.closest("article")!.querySelector<HTMLElement>(".fm-bad")!.hidden = false; });
  }
  const close = () => { for (const v of videos) { v.pause(); v.removeAttribute("src"); v.load(); } o.onClose(); };
  host.querySelector("[data-close]")!.addEventListener("click", close);
  host.classList.add("ready");
  return { close, state: () => ({ films: videos.length, playing: videos.filter((v) => !v.paused).length }) };
}
