# Starloom (formerly StarMap)

An interactive star map website built from ESA's Gaia DR4 catalogue, with Hipparcos filling in the brightest stars.

- `pipeline/` — Python: pulls Gaia data, applies quality rules, exports web-ready binary files.
- `web/` — the website: TypeScript + WebGL2, built with Vite, no UI framework.
- `docs/` — design and plan.

## Run the tests

```bash
cd pipeline
pip install -e .[dev]
pytest
```

## Pull real Gaia DR4 data (on a laptop with internet)

The short way: one command does everything and writes a report to send back.

```bash
cd pipeline
pip install -e .
starmap-data all                   # probe, pull to G 12 (~3M stars), export, validate -> data/run-report-gaiadr4.txt
starmap-data pull g13 --workers 6  # optional: the 12 <= G < 13 band (~4M more); export adds it
starmap-data package               # packs ../web/public/data into data/starmap-data.tar.gz
gh release create data data/starmap-data.tar.gz --title "Star data" --notes gaiadr4
```

The exported data (about 180 MB in ~900 sky tiles) is not committed to git. The website build
downloads it from the repo's `data` release if there is one, else copies the `site-data` branch (Gaia DR4 data, pushed 17 Dec 2026), else uses the preview data in `web/preview-data/`.
`npm run dev` shows whatever is in `web/public/data/` (your local export, or the preview).

Step by step, if you prefer:

```bash
cd pipeline
pip install -e .
starmap-data probe                 # check DR4 tables/columns; writes data/schema_gaiadr4.json
starmap-data count bright          # exact row count before pulling
starmap-data starter               # pulls naked_eye, bright, pleiades, hipparcos, cross-match
starmap-data export                # quality rules + Hipparcos fill -> ../web/public/data/
starmap-data validate              # Pleiades, Sirius/Canopus/Vega/Betelgeuse, galactic plane
```

If a pull stops halfway, run the same command again: finished chunks are skipped.
The file format the website reads is in `docs/data-format.md`.

## Run the website

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run build      # static site in web/dist
node scripts/shots.mjs http://localhost:4173 shots   # browser check after `npx vite preview`
```

What it does: an all-sky map, a planetarium, tonight's sky for a place and time (with "What's up tonight?"),
a 3D view of every star within 50 parsecs, star and planet search, star details, time travel along
proper motion (±100,000 years), the Sun, Moon and planets, a Milky Way glow from star density,
and a red night-vision mode. Keyboard: `/` search, `1`–`4` views, `c` `n` `g` `r` toggles, `space` play.

Until the real Gaia pull is exported, the site uses **preview data** from the HYG catalogue
(`web/preview-data/`, see its `ATTRIBUTION.md`); the site shows a banner while it is in use.
`starmap-data export` overwrites it with Gaia DR4.

The site deploys to GitHub Pages from `main` (`.github/workflows/pages.yml`). Turn on Pages with
"GitHub Actions" as the source in the repo settings.

Credits: HYG database (CC BY-SA 4.0), d3-celestial constellation lines (BSD-3-Clause, Olaf Frohn),
astronomy-engine (MIT, Don Cross).
