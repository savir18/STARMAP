"""Quality rules applied locally, so they can change without re-pulling."""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
import pandas as pd


@dataclass
class SelectionReport:
    steps: list[tuple[str, int, int]] = field(default_factory=list)  # (label, removed, remaining)

    def add(self, label: str, before: int, after: int) -> None:
        self.steps.append((label, before - after, after))

    def __str__(self) -> str:
        rows = []
        for label, removed, remaining in self.steps:
            gone = f"-{removed:,}" if removed else ""
            rows.append(f"{label:<52}{gone:>10}{remaining:>12,}")
        return "\n".join(rows)


def corrected_excess(df: pd.DataFrame) -> pd.Series:
    """C* from Riello et al. (2021), eq. 6 and table 2."""
    x = df["bp_rp"].astype(float)
    c = df["phot_bp_rp_excess_factor"].astype(float)
    f = np.select(
        [x < 0.5, x < 4.0],
        [1.154360 + 0.033772 * x + 0.032277 * x**2,
         1.162004 + 0.011464 * x + 0.049255 * x**2 - 0.005879 * x**3],
        default=1.057572 + 0.140537 * x)
    return pd.Series(c - f, index=df.index)


def sigma_c_star(g: pd.Series) -> pd.Series:
    """1-sigma scatter of C* at magnitude G (Riello et al. 2021, eq. 18)."""
    return 0.0059898 + 8.817481e-12 * g.astype(float) ** 7.618399


def _colour_ok(df: pd.DataFrame) -> pd.Series:
    if "phot_bp_rp_excess_factor" not in df:
        return df["bp_rp"].notna()
    cstar = corrected_excess(df)
    ok = cstar.abs() < 3 * sigma_c_star(df["phot_g_mean_mag"])
    return (ok & df["bp_rp"].notna()).fillna(False).astype(bool)


def select_sky(df: pd.DataFrame) -> tuple[pd.DataFrame, SelectionReport]:
    """Stars that can be drawn on the sky. No astrometric cuts on purpose."""
    rep = SelectionReport()
    rep.add("input", len(df), len(df))
    n = len(df)
    df = df[df[["ra", "dec", "phot_g_mean_mag"]].notna().all(axis=1)]
    rep.add("has position and G", n, len(df))
    n = len(df)
    if "duplicated_source" in df:  # DR3 only
        dup = df["duplicated_source"].fillna(False).astype(bool)
        df = df[~dup]
        rep.add("not a duplicated source", n, len(df))
    if "unreliable_g_photometry" in df:  # DR4: kept (the star is real), only counted
        bad = df["unreliable_g_photometry"].fillna(False).astype(bool)
        rep.steps.append(("  of which G photometry flagged unreliable", 0, int(bad.sum())))
    df = df.copy()
    df["colour_ok"] = _colour_ok(df)
    rep.steps.append(("  of which BP-RP colour trusted", 0, int(df["colour_ok"].sum())))
    return df.reset_index(drop=True), rep


def select_3d(df: pd.DataFrame) -> tuple[pd.DataFrame, SelectionReport]:
    """Stars with distances good enough to place in 3D."""
    df, rep = select_sky(df)
    n = len(df)
    if "astrometric_params" in df:  # DR4: bit 4 = parallax solved
        has_plx = (df["astrometric_params"].fillna(0).astype("int64") & 4) > 0
        ok = has_plx & ~df["unreliable_astrometry"].fillna(False).astype(bool)
        df = df[ok]
        rep.add("has a parallax, astrometry not flagged unreliable", n, len(df))
    else:
        df = df[df["astrometric_params_solved"].isin([31, 95])]
        rep.add("5- or 6-parameter solution (has parallax)", n, len(df))
    n = len(df)
    df = df[df["parallax_over_error"] > 10]
    rep.add("parallax_over_error > 10", n, len(df))
    n = len(df)
    df = df[df["ruwe"] < 1.4]
    rep.add("ruwe < 1.4", n, len(df))
    return df.reset_index(drop=True), rep
