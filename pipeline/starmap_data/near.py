"""Stars near the Sun, placed in 3D for the website's neighbourhood view."""
from __future__ import annotations

import numpy as np
import pandas as pd

from .colour import bp_rp_to_teff, teff_to_rgb
from .validate import _ICRS_TO_GAL


def near_json(df: pd.DataFrame, max_pc: float = 50.0) -> dict:
    """Galactic XYZ in parsecs (x towards the galactic centre, z to the north galactic pole)."""
    plx = pd.to_numeric(df["parallax"], errors="coerce").to_numpy(float)
    poe = pd.to_numeric(df.get("parallax_over_error", np.nan), errors="coerce")
    poe = np.broadcast_to(np.asarray(poe, float), plx.shape)
    trusted_src = (df["phot_src"] != "gaia").to_numpy() if "phot_src" in df else np.zeros(len(df), bool)
    good = (plx > 1000.0 / max_pc) & ((poe > 10) | (np.isnan(poe) & trusted_src))
    d = df[good]
    plx = plx[good]
    dist = 1000.0 / plx
    a, b = np.radians(d["ra"].to_numpy(float)), np.radians(d["dec"].to_numpy(float))
    eq = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)])
    gal = (_ICRS_TO_GAL @ eq) * dist
    g = d["phot_g_mean_mag"].to_numpy(float)
    colour_ok = d["colour_ok"].fillna(False).to_numpy(bool) if "colour_ok" in d else np.isfinite(d["bp_rp"])
    rgb = np.where(colour_ok, teff_to_rgb(bp_rp_to_teff(d["bp_rp"].to_numpy(float))), 0xFFFFFF)
    hip = d["hip"].astype("Int64").fillna(0).astype(int).tolist() if "hip" in d else [0] * len(d)
    r = lambda arr, n=3: [round(float(v), n) for v in arr]
    return {
        "frame": "galactic", "unit": "pc", "max_pc": max_pc, "count": int(len(d)),
        "id": [str(int(v)) for v in d["source_id"]],
        "hip": hip,
        "x": r(gal[0]), "y": r(gal[1]), "z": r(gal[2]),
        "g": r(g, 2), "absmag": r(g + 5 * np.log10(plx) - 10, 2),
        "rgb": [int(v) for v in rgb],
        "bp_rp": [round(float(v), 3) if ok and np.isfinite(v) else None for v, ok in zip(d["bp_rp"].to_numpy(float), colour_ok)],
    }
