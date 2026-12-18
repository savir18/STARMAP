"""Star density on the sky, used by the website to paint a faint Milky Way glow."""
from __future__ import annotations

import base64

import numpy as np


def _gauss(sigma_cells: float) -> np.ndarray:
    r = max(1, int(np.ceil(3 * sigma_cells)))
    x = np.arange(-r, r + 1)
    k = np.exp(-0.5 * (x / max(sigma_cells, 1e-6)) ** 2)
    return k / k.sum()


def _blur(a: np.ndarray, centre_dec: np.ndarray, cell: float, sigma_deg: float) -> np.ndarray:
    a = a.astype(float).copy()
    kv = _gauss(sigma_deg / cell)
    pad = len(kv) // 2
    a = np.apply_along_axis(lambda c: np.convolve(np.pad(c, pad, mode="edge"), kv, "valid"), 0, a)
    width = a.shape[1]
    for i, d in enumerate(centre_dec):  # wider horizontal blur near the poles; RA wraps around
        kh = _gauss(sigma_deg / cell / max(np.cos(np.radians(d)), 0.05))
        if len(kh) > width:  # blur wider than the whole ring: just average it
            a[i] = a[i].mean()
            continue
        p = len(kh) // 2
        a[i] = np.convolve(np.concatenate([a[i, -p:], a[i], a[i, :p]]), kh, "valid") if p else a[i]
    return a


def density_map(ra: np.ndarray, dec: np.ndarray, width: int = 360, height: int = 180,
                sigma_deg: float = 2.0) -> np.ndarray:
    """Equirectangular map (row 0 = dec +90, column 0 = RA 0) of smoothed star density, 0-255."""
    ra = np.asarray(ra, float) % 360
    dec = np.clip(np.asarray(dec, float), -90, 90)
    counts = np.zeros((height, width))
    if len(ra):
        rows = np.minimum(((90 - dec) / 180 * height).astype(int), height - 1)
        cols = np.minimum((ra / 360 * width).astype(int), width - 1)
        np.add.at(counts, (rows, cols), 1)
    centre_dec = 90 - (np.arange(height) + 0.5) * 180 / height
    area = np.repeat(np.maximum(np.cos(np.radians(centre_dec)), 1e-3)[:, None], width, axis=1)
    cell = 360 / width
    # Blur counts and cell areas the same way, then divide: steady near the poles.
    dens = _blur(counts, centre_dec, cell, sigma_deg) / _blur(area, centre_dec, cell, sigma_deg)
    if dens.max() <= 0:
        return np.zeros((height, width), np.uint8)
    v = np.log1p(dens / max(np.median(dens[dens > 0]) if (dens > 0).any() else 1, 1e-9))
    lo, hi = np.percentile(v, 5), np.percentile(v, 99.5)
    out = np.clip((v - lo) / max(hi - lo, 1e-9), 0, 1)
    return np.rint(out * 255).astype(np.uint8)


def density_json(ra, dec, width: int = 360, height: int = 180) -> dict:
    m = density_map(ra, dec, width, height)
    return {"width": width, "height": height, "layout": "row 0 = dec +90, column 0 = RA 0",
            "data": base64.b64encode(m.tobytes()).decode()}
