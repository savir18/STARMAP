# StarMap

An interactive star map website built from ESA's Gaia DR4 catalogue, with Hipparcos filling in the brightest stars. Made for SEDS-VIT.

- `pipeline/` — Python: pulls Gaia data, applies quality rules, exports web-ready binary files.
- `web/` — the website (coming in milestone M2).
- `docs/` — design and plan.

## Run the tests

```bash
cd pipeline
pip install -e .[dev]
pytest
```

## Pull real Gaia DR4 data (on a laptop with internet)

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
