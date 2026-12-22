# Starloom

An interactive star map in the browser, built on ESA's Gaia DR4 catalogue: 7.3 million stars placed where they really are, with 3D views, satellites, planets of other stars, games, lessons and VR.

**Live site: https://savir18.github.io/STARMAP/** (formerly called StarMap)

![Satellites around Earth](docs/images/satellites.webp)

## What you can do

| | |
|---|---|
| **See the sky** | The whole-sky map, a planetarium, and tonight's sky for your place and time |
| **Go 3D** | Nearby stars, constellations seen from the side, every tracked satellite (LEO, MEO, GEO), planets of other stars, famous objects, and one zoom from Earth to the edge of the universe |
| **Know what's coming** | A space calendar (eclipses, planets, meteor showers), satellite passes over you, rocket launches and space news |
| **Learn and play** | Guided tours, lessons, quizzes, a daily challenge, badges, and lesson plans with worksheets for teachers |
| **Use your phone or headset** | Point the phone at the sky, phone VR, WebXR headsets, install as an app, works offline |
| **Read it in your language** | English, Hindi and Spanish |

Every feature is described in [docs/features.md](docs/features.md).

| Constellations in depth | Planetary systems |
|---|---|
| ![Orion from the side](docs/images/constellation-depth.webp) | ![TRAPPIST-1](docs/images/planetary-systems.webp) |

## Run it

You need Node 22.

```bash
cd web
npm install
npm run sample-data   # made-up satellites, planets and news, so those pages work offline
npm run dev           # http://localhost:5173
```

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
| [Languages](docs/languages.md) | How translation works and how to add a language |
| [Accounts](docs/accounts.md) | Turning on Google sign-in |
| [Changelog](CHANGELOG.md) | What changed |
| [Contributing](CONTRIBUTING.md) | Rules and first tasks |

## Credits

Stars: ESA/Gaia/DPAC, Hipparcos (van Leeuwen 2007). Constellation lines and deep-sky objects: d3-celestial (BSD-3-Clause, Olaf Frohn). Satellites: CelesTrak. Exoplanets: NASA Exoplanet Archive. News and launches: Spaceflight News API and Launch Library 2 (The Space Devs). Earth images: NASA. Sky maths: astronomy-engine (MIT, Don Cross). Orbits: satellite.js (MIT). 3D pages: three.js (MIT). Preview star data: HYG database (CC BY-SA 4.0).

## Licence

The code is under the [MIT licence](LICENSE): use it, change it and share it, keeping the notice.

The data and images are not ours and keep their own terms. See the credits above, `web/public/data/ATTRIBUTION.md` and `web/preview-data/ATTRIBUTION.md`; the preview star data, for one, is CC BY-SA 4.0.
