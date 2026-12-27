# Architecture

A static site: no server of our own. GitHub Actions builds it, adds the data and puts it on GitHub Pages.

```mermaid
flowchart LR
  G[Gaia DR4 archive] -->|pipeline, run by hand| D[site-data branch]
  D -->|pipeline/films, run by hand| F[films branch]
  F --> B
  L[CelesTrak · NASA · news · launches] -->|every day| B
  D --> B[GitHub Actions build]
  W[web/ · TypeScript and Vite] --> B
  B --> P[GitHub Pages] --> U[Your browser]
```

## Folders

| Folder | What lives there |
|---|---|
| `pipeline/starmap_data/` | Python: Gaia pulls, quality rules, Hipparcos fill, export |
| `pipeline/films/` | The programs that render the [films](films.md), galaxies and nebulae in 4K |
| `web/src/astro/` | Pure maths: coordinates, time, planets, the space calendar. No DOM, no WebGL |
| `web/src/data/` | Loading star files and tiles (`pack.ts`: [packed bands](data-format.md#packed-bands)), search, famous objects |
| `web/src/render/` | The hand-written WebGL2 drawing: sky, nearby stars, object models, labels; `depth.ts` is constellations in depth |
| `web/src/sat/` | Satellites: `catalog.ts` (orbits), `passes.ts` (when you can see one), `scene.ts` (3D), `view.ts` (page) |
| `web/src/worlds/` | Planetary systems: `data.ts`, `scene.ts`, `view.ts` |
| `web/src/three/stage.ts` | The 3D stage those two share: camera, controls, star backdrop, labels |
| `web/src/ui/` | Panels, tabs (`hub.ts`), tours, games, title page, phone VR, headset (`webxr.ts`), hologram, offline, news, films, teacher mode |
| `web/src/ui/phone.ts` | What only a phone needs: cards that fold and can be pulled, the title page's chapters, the list of views |
| `web/src/ui/pages.ts` | Opens the full-screen pages, one at a time, each with its own link |
| `web/src/i18n/` | Languages |
| `web/src/account/` | Optional Google sign-in: `panel.ts` (what people see), `profile.ts`, `sync.ts`, `progress.ts`, and `account.ts` (the only file that knows Firebase) |
| `web/src/app.ts` | Wires it together: state, input, the frame loop |
| `web/scripts/live/` | Fetching and shrinking the daily data |

## Two ways of drawing

The sky and the nearby stars use hand-written WebGL2, because they draw millions of points and need exact control. Satellites, planetary systems and the headset view use three.js, which handles cameras, controllers and textures.

three.js (about 140 KB compressed), the satellite code, the language files and Firebase are separate files, downloaded only when needed. The first visit doesn't pay for them.

## Decisions worth knowing

**Whatever outlives a page must be let go.** Full-screen pages and the hologram are drawn into an element that stays. Their listeners and observers end with the visit (an `AbortController`, `disconnect()`), or each opening would leave the last one in memory. The `soak` test watches for this.

**Satellites move smoothly without recalculating every frame.** Working out 17,000 positions takes far longer than one frame. `scene.ts` recalculates a slice each frame for a moment slightly ahead, and the graphics card moves every dot on from its last known position using its speed and Earth's gravity.

**Coordinates.** Satellites and planets use the Earth-centred, star-fixed frame with z to the north; three.js wants y up. `toScene()` in `stage.ts` is the only place that converts. The nearby-stars view uses galactic coordinates, in parsecs.

**Full-screen pages** cover the map. While one is open the map gets no keys, and `Esc` closes the innermost thing first.

**Progress** (badges, constellations, scores) lives in the browser's `localStorage` under `starmap.*`. An account, if switched on, only copies some of it.

**Offline.** `scripts/offline-list.mjs` writes `offline.json` at the end of a build: every file, its size, its hash and which of the three download sizes it belongs to. `src/ui/offline.ts` downloads what is missing or changed into the `starloom-pack` cache. `public/sw.js` serves star tiles from there first, built files (their names change with their content) from any cache, and everything else from the network with its saved copy as the fallback.

**Objects are drawn once, used three times.** `ModelViewer` (`render/model3d.ts`) draws an object on its page, on the hologram's four sides, and for the card pictures made by `scripts/thumbs.mjs`.

**Tours in VR** share one small state machine, `ui/vrguide.ts`, between the phone and the headset, so both can be tested without either.
