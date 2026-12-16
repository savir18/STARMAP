"""Preview data from the HYG database (CC BY-SA 4.0, astronexus/HYG-Database).

Used to build and test the website before the real Gaia DR4 pull. HYG is
built from Hipparcos, Yale and Gliese, not Gaia; magnitudes are Johnson V
standing in for Gaia G. The site labels it as preview data.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from .hipparcos import bv_to_bp_rp

HYG_EPOCH = 2000.0
NON_HIP_OFFSET = 10**9  # non-Hipparcos HYG stars get source_id = -(1e9 + HYG id)


def hyg_to_frame(hyg: pd.DataFrame) -> pd.DataFrame:
    h = hyg[hyg["id"] != 0].reset_index(drop=True)  # drop the Sun
    hip = pd.to_numeric(h["hip"], errors="coerce")
    has_hip = hip.notna().to_numpy()
    ids = np.where(has_hip, -np.nan_to_num(hip.to_numpy()), -(NON_HIP_OFFSET + h["id"].to_numpy()))
    dist = pd.to_numeric(h["dist"], errors="coerce").to_numpy(dtype=float)
    plx = np.where((dist > 0) & (dist < 100000), 1000.0 / np.where(dist > 0, dist, 1), np.nan)
    ci = pd.to_numeric(h["ci"], errors="coerce").to_numpy(dtype=float)
    rv = pd.to_numeric(h["rv"], errors="coerce").to_numpy(dtype=float)
    return pd.DataFrame({
        "source_id": ids.astype("int64"),
        "ra": h["ra"].to_numpy(dtype=float) * 15.0,
        "dec": h["dec"].to_numpy(dtype=float),
        "phot_g_mean_mag": h["mag"].to_numpy(dtype=float),
        "bp_rp": bv_to_bp_rp(ci),
        "colour_ok": np.isfinite(ci),
        "parallax": plx,
        "parallax_over_error": np.nan,
        "pmra": h["pmra"].to_numpy(dtype=float),
        "pmdec": h["pmdec"].to_numpy(dtype=float),
        "radial_velocity": np.where(rv == 0, np.nan, rv),
        "phot_src": np.where(has_hip, "hip", "other"),
        "hip": pd.array(np.where(has_hip, np.nan_to_num(hip.to_numpy()), np.nan), dtype="Int64"),
    })


def build_names(hyg: pd.DataFrame) -> list[dict]:
    out = []
    for r in hyg.itertuples():
        name = r.proper if isinstance(r.proper, str) else ""
        if not name or name == "Sol" or pd.isna(r.hip):
            continue
        bayer = f"{r.bayer} {r.con}".strip() if isinstance(r.bayer, str) and r.bayer else ""
        out.append({"hip": int(r.hip), "name": name, "bayer": bayer})
    return out
