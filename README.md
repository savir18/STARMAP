<p align="center">
  <a href="https://savir18.github.io/STARMAP/"><img src="docs/images/banner.webp" alt="Starloom: 7.3 million stars, placed where they really are. Fly through them in your browser." width="100%"></a>
</p>

<h1 align="center">Starloom</h1>

<p align="center">
  An interactive star map built on ESA's Gaia DR4 catalogue, with 3D views, satellites, planets of other stars, games, lessons and VR.<br>
  Free, in nine languages, with nothing to install.
</p>

<p align="center">
  <a href="https://savir18.github.io/STARMAP/"><b>Open Starloom</b></a> ·
  <a href="https://savir18.github.io/STARMAP/guide/">Sky guides</a> ·
  <a href="docs/features.md">Features</a> ·
  <a href="docs/architecture.md">How it works</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="https://github.com/savir18/STARMAP/issues/new/choose">Report a problem</a>
</p>

<p align="center">
  <a href="https://github.com/savir18/STARMAP/actions/workflows/ci.yml"><img src="https://github.com/savir18/STARMAP/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/savir18/STARMAP/actions/workflows/pages.yml"><img src="https://github.com/savir18/STARMAP/actions/workflows/pages.yml/badge.svg" alt="Deploy"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-3fd0e0" alt="MIT licence"></a>
</p>

<p align="center">
  <b>Try one now:</b>
  <a href="https://savir18.github.io/STARMAP/#3d">fly between the nearest stars</a> ·
  <a href="https://savir18.github.io/STARMAP/#objects/m87star">turn a black hole</a> ·
  <a href="https://savir18.github.io/STARMAP/#satellites">see every satellite</a> ·
  <a href="https://savir18.github.io/STARMAP/#tonight">tonight's sky where you are</a>
</p>

<p align="center">If you like it, a ⭐ helps other people find it.</p>

![The Sun, the Crab Nebula, the black hole M87* and the Whirlpool Galaxy, turning](docs/images/objects.webp)

*Four of the 32 objects you can turn in 3D. All of them are drawn live by the site.*

## What you can do

| | |
|---|---|
| **See the sky** | The whole-sky map, a planetarium, and tonight's sky for your place and time |
| **Go 3D** | Nearby stars, constellations from the side, every tracked satellite, planets of other stars, 32 famous objects from nebulae to black holes, and one zoom from Earth to the edge of the universe |
| **Know what's coming** | A space calendar, the Moon's phases, meteor showers, satellite passes over you, rocket launches and space news |
| **Learn and play** | Guided tours, lessons, quizzes, a daily challenge, 43 badges, and lesson plans with worksheets for teachers |
| **Watch in 4K** | [Films](docs/films.md) made from the star data, the guided tours, and every 3D object, to watch or download |
| **Take it further** | Phone VR, VR headsets, [holograms](docs/hologram.md) with a phone and clear plastic, and a download for use with no internet |
| **Read about the sky** | [Short guides](https://savir18.github.io/STARMAP/guide/) to all 88 constellations, tonight's planets, eclipses, meteor showers and more, with charts from the real star data |
| **Put it on your site** | [One line of code](https://savir18.github.io/STARMAP/guide/embed/) shows the live sky on your own page |
| **Read it in your language** | English, Hindi, Bengali, Tamil, Telugu, Spanish, French, German, Portuguese |

Every feature is described in [docs/features.md](docs/features.md).

## A look around

| Satellites around Earth | Planetary systems |
|---|---|
| ![Satellites around Earth](docs/images/satellites.webp) | ![TRAPPIST-1](docs/images/planetary-systems.webp) |
| **Constellations in depth** | **Hologram mode** |
| ![Orion with the distance of each star](docs/images/constellation-depth.webp) | ![Four views of the sky around a clear pyramid](docs/images/hologram.webp) |

## In 4K

![Andromeda, the Crab Nebula, the Eagle Nebula, the Whirlpool, the Orion Nebula, the Sombrero, the Ring Nebula, Eta Carinae and the black hole M87*](docs/images/gallery-4k.webp)

*Models drawn from code, not photographs. Every object has a 4K picture and a 4K video. [Watch and download them](https://savir18.github.io/STARMAP/#films), or read [how they are made](docs/films.md).*

## Run it

You need Node 22.

```bash
git clone --single-branch https://github.com/savir18/STARMAP.git   # the code only: other branches hold over 1 GB of stars and films
cd STARMAP/web
npm install
npm run sample-data   # made-up satellites, planets and news, so those pages work offline
npm run dev           # http://localhost:5173
```

The repo holds a small preview of the star data. To use the full Gaia data, see [docs/data-pipeline.md](docs/data-pipeline.md).

## How it's built

TypeScript, Vite and hand-written WebGL2, with three.js only on the pages that need it. There is no server: a GitHub Action gathers the live data and builds the site every day. The [architecture page](docs/architecture.md) has a diagram.

| Folder | Holds |
|---|---|
| `web/` | The site |
| `pipeline/` | Python tools that pull Gaia DR4 and pack it into files the browser can read |
| `docs/` | The pages below |

**Tested on purpose.** Besides unit tests and browser checks, [stress tests](docs/testing.md) tap at random, fill the storage with rubbish, cut the network and open every page over and over, on eight screen sizes and in nine languages.

## Documentation

| Using it | Building it |
|---|---|
| [Features](docs/features.md): what everything does and where to find it | [Architecture](docs/architecture.md): how the code is laid out and why |
| [Films](docs/films.md): what they show, how real they are, making your own | [Development](docs/development.md): commands, deploying, adding a page |
| [User test](docs/user-testing.md): try it on five people in 15 minutes each | [Testing](docs/testing.md): the four layers and what they found |
| | [Design](docs/design.md): fonts, colours and the 17 rules |
| [Hologram](docs/hologram.md): what you need and how to build one | [Languages](docs/languages.md): how translation works, adding a language |
| [Changelog](CHANGELOG.md): what changed | [Live data](docs/live-data.md): satellites, exoplanets, news and launches |
| | [Star data pipeline](docs/data-pipeline.md) and [file format](docs/data-format.md) |
| | [Accounts](docs/accounts.md): Google sign-in and what it stores |
| | [Security](SECURITY.md): what is protected and how, reporting a problem |

## Help out

Speak Hindi, Bengali, Tamil, Telugu, Spanish, French, German or Portuguese? The translations need a native speaker's eye. [CONTRIBUTING.md](CONTRIBUTING.md) has more first tasks.

## Credits

Stars: ESA/Gaia/DPAC, Hipparcos (van Leeuwen 2007). Constellation lines and deep-sky objects: d3-celestial (BSD-3-Clause, Olaf Frohn). Satellites: CelesTrak. Exoplanets: NASA Exoplanet Archive. News and launches: Spaceflight News API and Launch Library 2 (The Space Devs). Earth images: NASA. Sky maths: astronomy-engine (MIT, Don Cross). Orbits: satellite.js (MIT). 3D pages: three.js (MIT). Video files: Mediabunny (MPL-2.0). Preview star data: HYG database (CC BY-SA 4.0).

## Licence

The code is under the [MIT licence](LICENSE): use it, change it and share it, keeping the notice.

The data and images are not ours and keep their own terms. See the credits above, `web/public/data/ATTRIBUTION.md` and `web/preview-data/ATTRIBUTION.md`; the preview star data, for one, is CC BY-SA 4.0.

Made by [savir18](https://github.com/savir18). Formerly called StarMap.
