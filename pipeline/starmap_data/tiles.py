"""Sky tiles for faint stars, so the website loads only the part of the sky in view.

Level 1 holds 8 <= G < 10 in 15-degree tiles; level 2 holds 10 <= G < 12 in 7.5-degree tiles;
level 3 holds 12 <= G < 13 in 3.75-degree tiles.
The sky is cut into declination bands; each band is cut into RA cells whose number
follows cos(dec), so tiles have roughly equal area. The website uses the same rule
(web/src/data/tiles.ts): keep the two in step.
"""
from __future__ import annotations

import numpy as np

LEVELS = {1: {"size": 15.0, "gmin": 8.0, "gmax": 10.0}, 2: {"size": 7.5, "gmin": 10.0, "gmax": 12.0},
          3: {"size": 3.75, "gmin": 12.0, "gmax": 13.0}}


def _cells(size: float, band: int) -> int:
    centre = -90.0 + (band + 0.5) * size
    return max(1, int(np.floor(360.0 * np.cos(np.radians(centre)) / size + 0.5)))  # same rounding as JavaScript


def _bands(size: float) -> int:
    return int(round(180.0 / size))


def tile_ids(level: int, ra, dec) -> list[str]:
    size = LEVELS[level]["size"]
    nb = _bands(size)
    ra = np.mod(np.asarray(ra, float), 360.0)
    band = np.clip(np.floor((np.asarray(dec, float) + 90.0) / size).astype(int), 0, nb - 1)
    ncell = np.array([_cells(size, b) for b in range(nb)])[band]
    cell = np.minimum(np.floor(ra / 360.0 * ncell).astype(int), ncell - 1)
    return [f"{b}-{c}" for b, c in zip(band, cell)]


def tile_id(level: int, ra: float, dec: float) -> str:
    return tile_ids(level, [ra], [dec])[0]


def _vec(ra, dec):
    a, d = np.radians(ra), np.radians(dec)
    return np.array([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)])


def all_tiles(level: int) -> list[dict]:
    """Every tile with its centre and the angular radius that encloses it (degrees)."""
    size = LEVELS[level]["size"]
    out = []
    for b in range(_bands(size)):
        n = _cells(size, b)
        d0, d1 = -90.0 + b * size, -90.0 + (b + 1) * size
        for c in range(n):
            r0, r1 = c * 360.0 / n, (c + 1) * 360.0 / n
            cra, cdec = (r0 + r1) / 2, (d0 + d1) / 2
            centre = _vec(cra, cdec)
            corners = [_vec(r, d) for r in (r0, r1, cra) for d in (d0, d1, cdec)]
            radius = max(np.degrees(np.arccos(np.clip(centre @ v, -1, 1))) for v in corners)
            out.append({"id": f"{b}-{c}", "centre": [round(cra, 4), round(cdec, 4)], "radius": round(float(radius) + 0.01, 4)})
    return out
