# Contributing to StarMap

StarMap is a SEDS-VIT project. Small, focused pull requests are best: one change, with its tests.

## Layout

| Folder | Language | What lives there |
|---|---|---|
| `pipeline/starmap_data/` | Python | Gaia pulls, quality rules, Hipparcos fill, exports for the site |
| `web/src/astro/` | TypeScript | Pure astronomy maths: coordinates, projections, time, motion, planets |
| `web/src/data/` | TypeScript | Loading the star files, the spatial index, search |
| `web/src/render/` | TypeScript | The camera, WebGL star renderer, 2D overlay, 3D view |
| `web/src/ui/` | TypeScript | Formatting and the details panels |
| `web/src/app.ts` | TypeScript | Wires everything together: state, input, buttons |
| `docs/` | Markdown | Design, plans and the star data format |

## Rules

- Write the failing test first, then the code. `pytest` in `pipeline/`, `npm test` in `web/`.
- Keep `astro/` free of DOM and WebGL so it stays easy to test.
- Gaia `source_id` is a 64-bit integer: keep it as `int64` in Python and `bigint` in TypeScript.
- Star positions in the data are at the release epoch (`ref_epoch` in `manifest.json`). Never hard-code an epoch.
- Run `node web/scripts/shots.mjs` against `npx vite preview` before opening a pull request that changes the UI.

## Good first tasks

1. **Constellation names in more languages.** `d3-celestial` has Hindi and other names; add a language switch.
2. **Deep-sky objects.** Show the Messier catalogue (positions and names) as a toggle in the overlay.
3. **Shareable view.** Put the current view, centre and zoom in `location.hash` so a link opens the same sky.
4. **Variable stars.** Use the Gaia DR4 variability tables to mark variable stars in the details panel.
5. **Exoplanet hosts.** Mark stars that host known exoplanets (NASA Exoplanet Archive) in the 3D view.
6. **Constellation boundaries.** Draw the IAU boundaries as a faint dashed layer.
7. **Telescope bridge (milestone M7).** A small Python service that slews an ASCOM Alpaca or INDI mount; see the design doc.
