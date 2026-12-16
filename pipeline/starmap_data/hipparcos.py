"""Fill in the brightest stars from Hipparcos.

Gaia saturates on stars brighter than about G = 3.5, so their Gaia
photometry is unreliable and a few of them are missing entirely.
For those we use Hipparcos (2007 new reduction) instead.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from .select import SelectionReport

HIP_EPOCH = 1991.25  # Hipparcos positions are given at J1991.25

# Candidate column names per field. The Gaia archive's names are unverified,
# so we accept the common spellings and fail loudly otherwise.
HIP_COLUMNS: dict[str, tuple[str, ...]] = {
    "hip": ("hip", "hip_id", "hipparcos_id"),
    "ra": ("ra", "radeg", "ra_deg"),
    "dec": ("dec", "dedeg", "de", "dec_deg"),
    "hp_mag": ("hp_mag", "hpmag"),
    "b_v": ("b_v", "bv", "b_v_color"),
}
HIP_OPTIONAL: dict[str, tuple[str, ...]] = {
    "pm_ra": ("pm_ra", "pmra", "pmra_cosdec"),
    "pm_de": ("pm_de", "pmdec", "pm_dec"),
    "plx": ("plx", "parallax"),
}
XMATCH_HIP = ("original_ext_source_id", "hip", "hip_id")


def _find(df: pd.DataFrame, names: tuple[str, ...]) -> str | None:
    lower = {c.lower(): c for c in df.columns}
    return next((lower[n] for n in names if n in lower), None)


def _standardise(hip: pd.DataFrame) -> pd.DataFrame:
    out = {}
    for field, names in HIP_COLUMNS.items():
        col = _find(hip, names)
        if col is None:
            raise KeyError(f"Hipparcos column for '{field}' not found; tried {names}. "
                           f"Columns present: {list(hip.columns)}")
        out[field] = hip[col].to_numpy()
    for field, names in HIP_OPTIONAL.items():
        col = _find(hip, names)
        out[field] = hip[col].to_numpy(dtype=float) if col else np.full(len(hip), np.nan)
    df = pd.DataFrame(out)
    df["hip"] = df["hip"].astype("int64")
    return df


def bv_to_bp_rp(b_v: np.ndarray) -> np.ndarray:
    """Approximate Gaia BP-RP from Johnson B-V (display colour only)."""
    b_v = np.asarray(b_v, dtype=float)
    return np.where(b_v >= 0, 1.26 * b_v, b_v)


def hp_to_g(hp: np.ndarray, b_v: np.ndarray) -> np.ndarray:
    """Approximate Gaia G from Hipparcos Hp and B-V (good to a few tenths)."""
    bv = np.nan_to_num(np.asarray(b_v, dtype=float), nan=0.6)
    v = np.asarray(hp, dtype=float) - 0.2964 * bv + 0.1110 * bv**2
    c = bv_to_bp_rp(bv)
    return v - 0.01760 - 0.006860 * c - 0.1732 * c**2  # Riello et al. 2021 G-V


def merge_hipparcos(gaia: pd.DataFrame, hip: pd.DataFrame, xmatch: pd.DataFrame,
                    g_sat: float = 3.5, ref_epoch: float = 2017.5
                    ) -> tuple[pd.DataFrame, SelectionReport]:
    h = _standardise(hip)
    xcol = _find(xmatch, XMATCH_HIP)
    if xcol is None and len(xmatch.columns):
        raise KeyError(f"cross-match column for HIP not found; tried {XMATCH_HIP}. "
                       f"Columns present: {list(xmatch.columns)}")
    x = pd.DataFrame({"source_id": xmatch["source_id"].astype("int64") if len(xmatch.columns) else [],
                      "hip": xmatch[xcol].astype("int64") if xcol else []})

    g = gaia.copy()
    g["phot_src"] = "gaia"
    g = g.merge(x, on="source_id", how="left")
    g["hip"] = g["hip"].astype("Int64")

    h = h.assign(g_hip=hp_to_g(h.hp_mag, h.b_v), bp_rp_hip=bv_to_bp_rp(h.b_v))
    hx = h.set_index("hip")
    sat = (g["phot_g_mean_mag"] < g_sat) & g["hip"].notna()
    sat_hip = g.loc[sat, "hip"].astype("int64")
    have = sat_hip.isin(hx.index)
    idx = sat_hip[have].index
    g.loc[idx, "phot_g_mean_mag"] = hx.loc[sat_hip[have], "g_hip"].to_numpy()
    g.loc[idx, "bp_rp"] = hx.loc[sat_hip[have], "bp_rp_hip"].to_numpy()
    g.loc[idx, "phot_src"] = "hip"
    if "colour_ok" in g:
        g.loc[idx, "colour_ok"] = np.isfinite(g.loc[idx, "bp_rp"].astype(float))

    only = h[~h["hip"].isin(x["hip"])]
    dt = ref_epoch - HIP_EPOCH
    pmra = np.nan_to_num(only.pm_ra.to_numpy(dtype=float))
    pmde = np.nan_to_num(only.pm_de.to_numpy(dtype=float))
    dec0 = only.dec.to_numpy(dtype=float)
    cosd = np.maximum(np.cos(np.radians(dec0)), 1e-6)
    added = pd.DataFrame({
        "source_id": -only.hip.to_numpy(dtype="int64"),
        "ra": (only.ra.to_numpy(dtype=float) + pmra * dt / 3.6e6 / cosd) % 360.0,
        "dec": np.clip(dec0 + pmde * dt / 3.6e6, -90, 90),
        "phot_g_mean_mag": only.g_hip.to_numpy(),
        "bp_rp": only.bp_rp_hip.to_numpy(),
        "colour_ok": np.isfinite(only.bp_rp_hip.to_numpy(dtype=float)),
        "pmra": only.pm_ra.to_numpy(dtype=float),
        "pmdec": only.pm_de.to_numpy(dtype=float),
        "parallax": only.plx.to_numpy(dtype=float),
        "phot_src": "hip",
        "hip": pd.array(only.hip.to_numpy(), dtype="Int64"),
    })

    parts = [p for p in (g, added) if len(p)]
    out = pd.concat(parts, ignore_index=True) if parts else g
    out["source_id"] = out["source_id"].astype("int64")

    rep = SelectionReport()
    rep.steps.append(("saturated Gaia stars given Hipparcos photometry", 0, len(idx)))
    rep.steps.append(("Hipparcos-only stars added", 0, len(added)))
    return out, rep
