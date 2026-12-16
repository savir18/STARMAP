"""Star colour: Gaia BP-RP -> effective temperature -> display RGB."""
from __future__ import annotations

import numpy as np

T_MIN, T_MAX = 2500.0, 40000.0


def bp_rp_to_teff(bp_rp: np.ndarray) -> np.ndarray:
    """Temperature in kelvin from BP-RP.

    Dwarf-star relation of Mucciarelli & Bellazzini (2020):
    theta = 5040/Teff = 0.4929 + 0.5092 c - 0.0353 c^2.
    Ignores reddening and giants, so it is a display estimate only.
    """
    c = np.clip(np.asarray(bp_rp, dtype=float), -0.5, 4.0)
    theta = 0.4929 + 0.5092 * c - 0.0353 * c**2
    return np.clip(5040.0 / theta, T_MIN, T_MAX)


def teff_to_rgb(teff: np.ndarray) -> np.ndarray:
    """0xRRGGBB per star, brightest channel scaled to 255. NaN -> white.

    Uses Tanner Helland's fit to blackbody colours.
    """
    t = np.asarray(teff, dtype=float)
    ok = np.isfinite(t)
    x = np.clip(np.where(ok, t, 6500.0), 1000.0, 40000.0) / 100.0

    hot = x > 66
    r = np.where(hot, 329.698727446 * np.maximum(x - 60, 1e-9) ** -0.1332047592, 255.0)
    g = np.where(hot, 288.1221695283 * np.maximum(x - 60, 1e-9) ** -0.0755148492,
                 99.4708025861 * np.log(x) - 161.1195681661)
    b = np.where(x >= 66, 255.0,
                 np.where(x <= 19, 0.0, 138.5177312231 * np.log(np.maximum(x - 10, 1e-9)) - 305.0447927307))
    rgb = np.clip(np.stack([r, g, b]), 0, 255)
    rgb = rgb * (255.0 / rgb.max(axis=0))
    rgb = np.rint(rgb).astype(np.uint32)
    packed = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]
    return np.where(ok, packed, np.uint32(0xFFFFFF)).astype(np.uint32)
