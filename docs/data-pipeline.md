# Star data pipeline

`pipeline/` is Python. It pulls Gaia DR4, applies quality rules, fills in the brightest stars from Hipparcos and exports the files the site reads.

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
The file format the website reads is in [data-format.md](data-format.md).

The live site uses stars down to magnitude 13: 7,296,421 of them, 436 MB in tiles, of which a visitor downloads only what the view needs.

## The Milky Way

`web/public/sky/milkyway-4k.webp` (and `-2k` for small screens) is made on its own, straight from the Gaia archive:

```bash
cd pipeline
python -m starmap_data.glow pull data/glow                    # about 25 minutes, 384 short jobs
python -m starmap_data.glow paint data/glow ../web/public/sky # needs opencv-python-headless and Pillow
```

`pull` adds up the G, BP and RP light of every star fainter than magnitude 8 in each of 3.1 million HEALPix cells (level 9, about seven arcminutes): 1,999,971,846 stars. `paint` lays them out with right ascension across and declination down, squeezes the brightness so that both the bulge and the faint outer arms show, and takes the colour from BP against RP, a little stronger than life. Where there are too few stars to a cell the light is smoothed, so that single stars don't show as grain.
