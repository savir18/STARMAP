# StarMap — Design

Date: 2026-12-16 · Status: approved direction (16 Dec chat), fresh start · Repo: savir18/STARMAP

## Intent

A browser star map for SEDS-VIT built on real ESA Gaia data. Stars appear at their measured colour and brightness. It starts as an all-sky chart, becomes "the sky above us tonight", then grows into a 3D map of nearby stars, planets, and a click-to-slew telescope link that ties into the SEDS telescope-automation work. The club will demo it and members will build on it, so each part must be small and understandable on its own.

A previous design (22 Nov handoff, kept in the owner's BRAIN vault) was never run on real data. This is a clean rebuild. Ideas from it may be reused, but no code is copied.

## Goals

1. Real data from the first milestone: Gaia DR4, plus Hipparcos for stars too bright for Gaia. Nothing ships on synthetic data.
2. All-sky map: drag, zoom, click a star for details, search by name.
3. Tonight's sky: pick a place and time, see what is above the horizon, with constellation lines and names.
4. Time travel along each star's measured motion.
5. 3D view of stars within 50 pc.
6. Sun, Moon and planets.
7. Telescope slew from a click, through a small bridge on the observing laptop. **Deferred (owner, 2026-12-16).**
8. Hosted for free on GitHub Pages; works on a phone.

## Non-goals (for now)

User accounts, a backend database, a native mobile app, more than ~1 million stars, research-grade precision (arcsecond-level is enough).

## Anti-goals

- Anything that silently shows wrong data: a missing Sirius, a star with an invented colour, or a position shifted because of the wrong epoch.
- A codebase only its author can work on.

## Constraints

- Gaia DR4 released 2 Dec 2026. Astrometry reference epoch J2017.5 (DR3 was J2016.0). DR4 `gaia_source` is a high-quality subset of about 2 billion sources; `all_source_*` tables cover the rest; `gaia_source_lite` exists. Exact column names and the Hipparcos cross-match table name are **unverified** and must be probed first (Plan Task 2).
- The build sandbox cannot reach the Gaia archive (gea.esac.esa.int is blocked). Real pulls run on the owner's laptop, or after the owner allows that host in Claude settings.
- The repo is public. No keys or personal data in it.
- Data files served from GitHub Pages: keep each file under 25 MB and the default load under 3 MB.
- Licences of star-name and constellation-line sources (IAU WGSN, Stellarium sky cultures, HYG) must be checked before their data is committed.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A (picked) | Python pipeline → static binary data files → TypeScript + WebGL2 frontend, built with Vite, hosted on GitHub Pages | No server to run. Binary columns load fast and keep 64-bit Gaia IDs intact. A build step, but it gives types and tests that help a team |
| B | Plain JavaScript with no build step, JSON data | Simplest to start. JSON hits ~400k stars at tens of MB; no types for new members |
| C | Backend API (FastAPI + database) from day one | Scales to millions of stars, but needs a server, hosting and upkeep before anything is visible |

Picked A: it reaches the goals with no running server, and the data format scales to the ~1 M non-goal limit by loading magnitude bands progressively. The API from C can be added later without changing the frontend's data interface.

## How it gets made (Claude's calls, owner can override)

- **Pipeline:** Python 3.11+, `requests` + `pandas` + `pyarrow`, tested with `pytest` and a fake archive. Raw pulls stored as Parquet.
- **Data format:** per magnitude band (G < 6.5, < 8, < 10), one little-endian binary file of fixed-width columns plus a JSON manifest. `source_id` stored as int64 and read in the browser as `BigInt64Array`.
- **Frontend:** TypeScript, Vite, Vitest. Raw WebGL2 for the sky views (custom projection shaders). three.js only for the 3D view. `astronomy-engine` for Sun, Moon and planets.
- **Telescope bridge:** small Python FastAPI service speaking ASCOM Alpaca (simulator for tests); INDI as a second backend if the SEDS mount needs it.
- **Hosting:** GitHub Actions builds and deploys `web/` to GitHub Pages.

## Quality rules (selection)

- Every drawn star needs RA, Dec and G. Drop `duplicated_source = true`.
- No astrometric cut for the 2D sky. 3D uses `parallax_over_error > 10` and `ruwe < 1.4`.
- BP−RP colour trusted only when the corrected excess factor is within 3σ; otherwise draw neutral white and say "colour unreliable".
- Gaia saturates at about G < 3.5: use Hipparcos photometry there, and add Hipparcos stars missing from Gaia.
- Positions are propagated from the release epoch to the display date in the browser.
- The pipeline prints a selection report showing how many stars each rule removed.

## Milestones

M0 Setup and DR4 schema check · M1 Data pipeline · M2 All-sky map · M3 Tonight's sky · M4 Time travel · M5 3D neighbourhood · M6 Sun, Moon, planets · M7 Telescope bridge (deferred) · M8 Polish, deploy, team handoff.

Validation for real data (M1 exit): Pleiades members cluster at proper motion ≈ (+20.0, −45.5) mas/yr; Sirius, Canopus, Vega, Betelgeuse present with correct G within 0.3 mag; galactic plane visibly denser.

## Left to the builder

File-level structure inside each package, shader details, UI styling, the exact colour→temperature relation (tests pin the values), naming of internal helpers.
