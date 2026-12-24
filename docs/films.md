# Films and 4K

Five films made from the star data, three tour films, and every 3D object as a 4K picture and video, on the site at [`#films`](https://savir18.github.io/STARMAP/#films). Watch the films there in 1080p, or download anything in 4K (3840 × 2160, 30 frames a second, H.264, no sound).

You may share and use all of it. Keep the credit: **Starloom, data ESA/Gaia/DPAC**.

## What each one shows

| Film | Made from | What is measured, and what is not |
|---|---|---|
| **The Milky Way meets Andromeda** (0:40) | A simulation with 3 million test stars | A restricted model: each star feels both galaxies, but not other stars. The same method and numbers as the simulation on the Objects page. The arms are drawn as a pattern that turns until the galaxies come close at 3 billion years; from there every star moves under gravity. A [2025 study](https://doi.org/10.1038/s41550-025-02563-1) puts the odds of a merger within 10 billion years at about even |
| **Twice around the galaxy** (0:38) | 3.5 million stars within 3,260 light-years that have a measured distance, motion across the sky and speed along it | Starting points and speeds are measured. The pull comes from a smooth bulge, disc and halo (the shape of Bovy's MWPotential2014, set to 233 km/s at the Sun). No arms, bar or passing clouds, so the real ring would be lumpier |
| **Leaving the Sun behind** (0:40) | 6.7 million stars whose distance is known to better than 10% | Real places. Dark gaps are dust. The long spokes pointing at the Sun are not real: the farther a star, the less certain its distance, which smears groups of stars along our line of sight. Stars fainter than magnitude 13 are not in the data |
| **The paths of our neighbours** (0:30) | 80,000 stars within 326 light-years | Straight lines at the measured speed, for 400,000 years. The faint sky behind stands still |
| **7.3 million stars on the move** (0:32) | Every star on the map | Straight lines for a million years. Where a distance or a speed along our line of sight is missing, only the motion across the sky is used. Dust shows only as missing stars, so its shapes blur; real dust would move too |

Colours are the stars' own, from Gaia, a little stronger than life. In *Twice around the galaxy* they show where a star starts instead: orange nearer the galaxy's centre than the Sun, blue farther out.

## The tours and the objects

**Tour films** (Highlights of the sky, Our stellar neighbourhood, The life of a star) are the site's own tours. The sky is the site's, drawn at 4K from all 7.3 million stars; at each stop the film cuts to the 3D model of what it is about.

**Objects.** All 34 have a 4K picture and a 4K video: one full turn, or the whole story for the two simulations. They are models, not photographs, and say so in the corner.

| Which | Drawn by |
|---|---|
| Galaxies (3 million stars each, with dust that dims what lies behind it) and globular clusters | `pipeline/films/galaxies.py` |
| Nebulae and Eta Carinae (gas and dust in a cube of 262 million cells) | `pipeline/films/nebulae.py`, `gas.c` |
| Everything else | The site's own models, filmed by `web/scripts/uhd.mjs` |

The first two have far more in them than the live models can: a browser has a sixtieth of a second for a picture, these have a second or more. They keep the same shapes, tilts and colours.

## 4K on the site itself

- **Layers → 4K quality** draws at least 3840 pixels along the longer side of the window, whatever the screen, and asks Wikipedia for photos up to that size. Off by default, because a phone or an old laptop may slow down. `web/src/render/quality.ts` decides.
- **Layers → Save this view as a 4K picture** draws the sky as you see it at 3840 × 2160 (upright on a phone).
- **Save this view in 4K** beside an object does the same for the model, from the side you turned it to, with finer gas and dust than the live view.
- **Film this view in 4K** makes a video of the object turning once round, from the angle and distance you chose, on your own device: frame by frame, with WebCodecs. If the device cannot encode 4K it makes the largest video it can and says so.

## Making them again

```bash
git clone --depth 1 --branch site-data https://github.com/savir18/STARMAP.git /tmp/site-data
cd pipeline/films
python films.py /tmp/site-data /tmp/films                      # everything: about 2 hours on 2 cores
python films.py /tmp/site-data /tmp/films orbits --still 20    # one picture of one film, to try a change
```

```bash
python galaxies.py /tmp/objects && python nebulae.py /tmp/objects          # about 2 hours
cd ../../web && npm run build && npx vite preview --port 4173 &
node scripts/uhd.mjs /tmp/objects                                           # the other objects, about 1.5 hours
node scripts/tour-film.mjs /tmp/sky                                         # the sky of the tours
cd ../pipeline/films && python tours.py /tmp/sky /tmp/objects /tmp/films    # the finished tours
```

Run one at a time: each can take 3 GB of memory. `--still 0` in place of a video gives the picture. For the tours, put the full star data into the build first, as the website build does.

You need gcc, ffmpeg and Python with numpy, Pillow, OpenCV, fonttools and brotli, and `npm install` run once in `web/` (the lettering uses the site's fonts). `draw.c` moves the stars and adds up their light; `films.py` holds the camera moves, the timing and the words. `pipeline/tests/test_films.py` checks the sums: directions, speeds, one lap of the galaxy in 215 million years, and the shape of the sky map.

## Where the files live

- The branch **`films`** holds the videos: `web/` (1080p films, and a light 1080p copy of each object's video, which plays at once while the 4K one loads), `4k/` (4K films), `objects/` (4K videos of the objects) and `pictures/`. It shares no history with the code.
- The website build copies `web/` into the site. The 4K files are too big for GitHub Pages, so their buttons fetch them from the branch.
- GitHub takes files up to 100 MB. A new film has to stay under that.
- To add one: write a class in `films.py`, render it, put a poster in `web/public/films/` and an entry in `web/src/ui/films.ts`, then run `python pack.py FILMS OBJECTS PICTURES OUT`. It lays the files out as the `films` branch wants them and writes their lengths and sizes into the website's lists.
