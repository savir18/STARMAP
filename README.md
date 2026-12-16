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
