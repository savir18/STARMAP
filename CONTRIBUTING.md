# Contributing to Starloom

Starloom is an open project. Small, focused pull requests are best: one change, with its tests.

See [docs/architecture.md](docs/architecture.md) for how the code is laid out and [docs/development.md](docs/development.md) for the commands.

## Rules

- Write the failing test first, then the code. `pytest` in `pipeline/`, `npm test` in `web/`.
- New interface text goes into every dictionary in `web/src/i18n/`. A test fails if one is missing. Say in the pull request which ones you can't vouch for.
- Keep `astro/` free of DOM and WebGL so it stays easy to test.
- Gaia `source_id` is a 64-bit integer: keep it as `int64` in Python and `bigint` in TypeScript.
- Star positions in the data are at the release epoch (`ref_epoch` in `manifest.json`). Never hard-code an epoch.
- Run `node web/scripts/shots.mjs` against `npx vite preview` before opening a pull request that changes the UI. For anything larger, run `npm run stress` too ([docs/testing.md](docs/testing.md)).

## Good first tasks

1. **Check a language you speak.** Read its file in `web/src/i18n/` and fix what sounds wrong. All eight were written by an AI.
2. **Translate the tours.** Their text is in `web/src/ui/tour.ts` and is still English only.
3. **Another language.** See [docs/languages.md](docs/languages.md).
4. **Variable stars.** Use the Gaia DR4 variability tables to mark them in the details panel.
5. **Constellation boundaries.** Draw the IAU boundaries as a faint dashed layer.
6. **Shareable view.** Put the centre and zoom in the link, so it opens the same patch of sky.
7. **Telescope bridge.** A small Python service that points an ASCOM Alpaca or INDI mount.
8. **Build a pyramid.** Try [hologram mode](docs/hologram.md) with real plastic and tell us how it looks.
9. **Try a VR headset.** It has only been tested in an emulator.
