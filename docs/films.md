# Films

Five short films made from the star data, on the site at [`#films`](https://savir18.github.io/STARMAP/#films). Watch them there, or download them in 1080p or 4K (3840 × 2160, 30 frames a second, H.264, no sound).

You may share and use them. Keep the credit: **Starloom, data ESA/Gaia/DPAC**.

## What each one shows

| Film | Made from | What is measured, and what is not |
|---|---|---|
| **The Milky Way meets Andromeda** (0:40) | A simulation with 3 million test stars | A restricted model: each star feels both galaxies, but not other stars. The same method and numbers as the simulation on the Objects page. The arms are drawn as a pattern that turns until the galaxies come close at 3 billion years; from there every star moves under gravity. A [2025 study](https://doi.org/10.1038/s41550-025-02563-1) puts the odds of a merger within 10 billion years at about even |
| **Twice around the galaxy** (0:38) | 3.5 million stars within 3,260 light-years that have a measured distance, motion across the sky and speed along it | Starting points and speeds are measured. The pull comes from a smooth bulge, disc and halo (the shape of Bovy's MWPotential2014, set to 233 km/s at the Sun). No arms, bar or passing clouds, so the real ring would be lumpier |
| **Leaving the Sun behind** (0:40) | 6.7 million stars whose distance is known to better than 10% | Real places. Dark gaps are dust. The long spokes pointing at the Sun are not real: the farther a star, the less certain its distance, which smears groups of stars along our line of sight. Stars fainter than magnitude 13 are not in the data |
| **The paths of our neighbours** (0:30) | 80,000 stars within 326 light-years | Straight lines at the measured speed, for 400,000 years. The faint sky behind stands still |
| **7.3 million stars on the move** (0:32) | Every star on the map | Straight lines for a million years. Where a distance or a speed along our line of sight is missing, only the motion across the sky is used. Dust shows only as missing stars, so its shapes blur; real dust would move too |

Colours are the stars' own, from Gaia, a little stronger than life. In *Twice around the galaxy* they show where a star starts instead: orange nearer the galaxy's centre than the Sun, blue farther out.

## Making them again

```bash
git clone --depth 1 --branch site-data https://github.com/savir18/STARMAP.git /tmp/site-data
cd pipeline/films
python films.py /tmp/site-data /tmp/films                      # everything: about 2 hours on 2 cores
python films.py /tmp/site-data /tmp/films orbits --still 20    # one picture of one film, to try a change
```

You need gcc, ffmpeg and Python with numpy, Pillow, OpenCV, fonttools and brotli, and `npm install` run once in `web/` (the lettering uses the site's fonts). `draw.c` moves the stars and adds up their light; `films.py` holds the camera moves, the timing and the words. `pipeline/tests/test_films.py` checks the sums: directions, speeds, one lap of the galaxy in 215 million years, and the shape of the sky map.

## Where the files live

- The branch **`films`** holds the videos: `web/` (1080p) and `4k/`. It shares no history with the code.
- The website build copies `web/` into the site. The 4K files are too big for GitHub Pages, so their buttons fetch them from the branch.
- GitHub takes files up to 100 MB. A new film has to stay under that.
- To add one: write a class in `films.py`, render it, put the files on the `films` branch, a poster in `web/public/films/`, and an entry in `web/src/ui/films.ts`.
