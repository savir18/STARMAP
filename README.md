# Starloom

An interactive star map in the browser, built on ESA's Gaia DR4 catalogue: 7.3 million stars placed where they really are, with 3D views, satellites, planets of other stars, games, lessons and VR.

**Live site: https://savir18.github.io/STARMAP/**

[![CI](https://github.com/savir18/STARMAP/actions/workflows/ci.yml/badge.svg)](https://github.com/savir18/STARMAP/actions/workflows/ci.yml) [![Deploy](https://github.com/savir18/STARMAP/actions/workflows/pages.yml/badge.svg)](https://github.com/savir18/STARMAP/actions/workflows/pages.yml) [![MIT licence](https://img.shields.io/badge/licence-MIT-3fd0e0)](LICENSE)

Made by [savir18](https://github.com/savir18). Formerly called StarMap.

![Satellites around Earth](docs/images/satellites.webp)

## What you can do

| | |
|---|---|
| **See the sky** | The whole-sky map, a planetarium, and tonight's sky for your place and time |
| **Go 3D** | Nearby stars, constellations from the side, every tracked satellite, planets of other stars, 32 famous objects from nebulae to black holes, and one zoom from Earth to the edge of the universe |
| **Know what's coming** | A space calendar, the Moon's phases, meteor showers, satellite passes over you, rocket launches and space news |
| **Learn and play** | Guided tours, lessons, quizzes, a daily challenge, 43 badges, and lesson plans with worksheets for teachers |
| **Take it further** | Phone VR, VR headsets, [holograms](docs/hologram.md) with a phone and clear plastic, and a download for use with no internet |
| **Read it in your language** | English, Hindi, Bengali, Tamil, Telugu, Spanish, French, German, Portuguese |

Every feature is described in [docs/features.md](docs/features.md).

| Black hole M87* | Planetary systems |
|---|---|
| ![The black hole M87* bending the light around it](docs/images/black-hole.webp) | ![TRAPPIST-1](docs/images/planetary-systems.webp) |
| **Constellations in depth** | **Hologram mode** |
| ![Orion from the side](docs/images/constellation-depth.webp) | ![Four views of the sky around a clear pyramid](docs/images/hologram.webp) |

## Run it

You need Node 22.

```bash
cd web
npm install
npm run sample-data   # made-up satellites, planets and news, so those pages work offline
npm run dev           # http://localhost:5173
```

If something goes wrong or you have an idea, [open an issue](https://github.com/savir18/STARMAP/issues/new/choose).

The repo holds a small preview of the star data. To use the full Gaia data, see [docs/data-pipeline.md](docs/data-pipeline.md).

## Documentation

| Page | For |
|---|---|
| [Features](docs/features.md) | What everything does and where to find it |
| [Architecture](docs/architecture.md) | How the code is laid out and why |
| [Live data](docs/live-data.md) | Satellites, exoplanets, news and launches: where they come from and what happens when a source fails |
| [Star data pipeline](docs/data-pipeline.md) | Pulling and exporting Gaia DR4 |
| [Star file format](docs/data-format.md) | The binary files the site reads |
| [Development and testing](docs/development.md) | Commands, tests, deploying, adding a page |
| [Hologram](docs/hologram.md) | What you need and how to build it |
| [Languages](docs/languages.md) | How translation works and how to add a language |
| [Accounts](docs/accounts.md) | Turning on Google sign-in |
| [Changelog](CHANGELOG.md) | What changed |
| [Contributing](CONTRIBUTING.md) | Rules and first tasks |

## Credits

Stars: ESA/Gaia/DPAC, Hipparcos (van Leeuwen 2007). Constellation lines and deep-sky objects: d3-celestial (BSD-3-Clause, Olaf Frohn). Satellites: CelesTrak. Exoplanets: NASA Exoplanet Archive. News and launches: Spaceflight News API and Launch Library 2 (The Space Devs). Earth images: NASA. Sky maths: astronomy-engine (MIT, Don Cross). Orbits: satellite.js (MIT). 3D pages: three.js (MIT). Preview star data: HYG database (CC BY-SA 4.0).

## Licence

The code is under the [MIT licence](LICENSE): use it, change it and share it, keeping the notice.

The data and images are not ours and keep their own terms. See the credits above, `web/public/data/ATTRIBUTION.md` and `web/preview-data/ATTRIBUTION.md`; the preview star data, for one, is CC BY-SA 4.0.
