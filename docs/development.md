# Development and testing

## Commands (in `web/`)

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Unit tests |
| `npm run build` | Type check, then the finished site in `dist/` |
| `npm run sample-data` | Sample satellites, planets, news and launches |
| `npm run live-data` | The real ones |

In `pipeline/`: `pip install -e .[dev]`, then `pytest`.

## Browser checks

These open the built site in Chrome, use it on a desktop and a phone screen, and save screenshots.

```bash
npm run build
node scripts/live/sample.mjs dist/data
npx vite preview --port 4173 &
node scripts/shots.mjs http://localhost:4173 shots
```

Sign-in and profiles have a build and a script of their own, because sign-in is off on the site:

```bash
FAKE_ACCOUNT=1 npx vite build --outDir dist-account
npx vite preview --outDir dist-account --port 4174 &
node scripts/account-check.mjs http://localhost:4174 shots
```

Set `CHROME` if Chrome isn't at `/usr/bin/google-chrome`. `shots.mjs` covers the whole site, including Hindi, offline use and a VR headset played by Meta's emulator ([iwer](https://github.com/meta-quest/immersive-web-emulation-runtime)). `extra-checks.mjs` covers the tabs, the Moon, other worlds, listening, the hologram and offline panels. `tour-checks.mjs` covers the guided tours, the search across the site, the star count, and Tonight's GPS and nightfall, with a made-up position and compass. `page-checks.mjs` holds the checks for the full-screen pages, shared with `live-check.mjs`, which runs them on real data.

What the tests cannot cover, so try it by hand: real phone motion sensors, real lenses, a real headset, narration voices, and Google sign-in.

## Stress tests

`npm run stress` tries to break the site: random input, hours of use, bad internet, odd screens, damaged storage. See [testing.md](testing.md). `npm run design` measures every screen against the [design rules](design.md), and `node scripts/og.mjs` remakes the picture shown when the link is shared.

## Other scripts

| Script | Does |
|---|---|
| `node scripts/thumbs.mjs http://localhost:4173 [ids]` | Draws the object pictures in `public/thumbs/` from the 3D models. Run it after changing a model |
| `node scripts/offline-list.mjs` | Rewrites `dist/offline.json`; `npm run build` runs it. Run it again if you add data to `dist/` afterwards |
| `node scripts/bench.mjs http://localhost:4173` | Measures long pauses while panning and zooming |

## Workflows

| Workflow | When | Does |
|---|---|---|
| CI | Every push and pull request | Unit tests, build, browser checks, pipeline tests |
| Live data check | Pull requests, Mondays | Real sources, then the pages that use them |
| Stress tests | Saturdays, or by hand | The long tests in [testing.md](testing.md) |
| Deploy website | Push to `main`, daily | Adds the Gaia and live data, builds, publishes |

## Adding a full-screen page

1. Write `openThing(host, options)`. It fills `host`, returns `{ close, state }`, adds the class `ready` when loaded, and calls `options.onClose` once when it closes.
2. Add its name to `PAGES` in `src/ui/pages.ts` and import it there with `import()`, so it stays out of the first download.
3. Add an opener anywhere in the HTML with `data-page="thing"`.
4. Add checks to `scripts/page-checks.mjs`.

## Debugging

`window.starmap` in the browser console gives the camera, search, the open page's state and more.
