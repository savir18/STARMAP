"""Sanity checks on real data before it goes on the website."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

# ICRS -> galactic rotation (Hipparcos definition, ESA 1997).
_ICRS_TO_GAL = np.array([
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [+0.4941094279, -0.4448296300, +0.7469822445],
    [-0.8676661490, -0.1980763734, +0.4559837762],
])


@dataclass(frozen=True)
class RefStar:
    name: str
    ra: float   # J2000 degrees
    dec: float
    g: float    # approximate Gaia G
    g_tol: float


# Reference G values are approximate (from V and colour); Betelgeuse is variable.
REFERENCE_STARS = (
    RefStar("Sirius", 101.287155, -16.716116, -1.46, 0.3),
    RefStar("Canopus", 95.987958, -52.695661, -0.77, 0.3),
    RefStar("Vega", 279.234735, 38.783689, 0.01, 0.3),
    RefStar("Betelgeuse", 88.792939, 7.407064, -0.5, 1.0),
)
HIP_EXTRA_TOL = 0.2  # Hipparcos-converted photometry is rougher


@dataclass
class Check:
    name: str
    passed: bool
    detail: str

    def __str__(self) -> str:
        return f"[{'PASS' if self.passed else 'FAIL'}] {self.name}: {self.detail}"


def _vec(ra, dec):
    a, d = np.radians(ra), np.radians(dec)
    return np.stack([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)])


def galactic_latitude(ra: np.ndarray, dec: np.ndarray) -> np.ndarray:
    g = _ICRS_TO_GAL @ _vec(ra, dec)
    return np.degrees(np.arcsin(np.clip(g[2], -1, 1)))


def galactic_to_equatorial(l: np.ndarray, b: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    e = _ICRS_TO_GAL.T @ _vec(l, b)
    return np.degrees(np.arctan2(e[1], e[0])) % 360, np.degrees(np.arcsin(np.clip(e[2], -1, 1)))


def _to_j2000(sky: pd.DataFrame, ref_epoch: float) -> tuple[np.ndarray, np.ndarray]:
    dt = 2000.0 - ref_epoch
    dec = sky["dec"].to_numpy(dtype=float)
    pmra = np.nan_to_num(sky["pmra"].to_numpy(dtype=float))
    pmde = np.nan_to_num(sky["pmdec"].to_numpy(dtype=float))
    cosd = np.maximum(np.cos(np.radians(dec)), 1e-6)
    return (sky["ra"].to_numpy(dtype=float) + pmra * dt / 3.6e6 / cosd) % 360, dec + pmde * dt / 3.6e6


def _sep_deg(ra1, dec1, ra2, dec2):
    a, b = _vec(ra1, dec1), _vec(np.array([ra2]), np.array([dec2]))
    cross = np.linalg.norm(np.cross(a.T, b.T), axis=1)
    return np.degrees(np.arctan2(cross, (a * b).sum(axis=0)))


def validate(sky: pd.DataFrame, pleiades: pd.DataFrame, ref_epoch: float = 2017.5) -> list[Check]:
    out: list[Check] = []

    bad = int(sky[["ra", "dec", "phot_g_mean_mag"]].isna().any(axis=1).sum())
    out.append(Check("No missing positions or magnitudes", bad == 0, f"{bad} stars with NaN"))
    sky = sky.dropna(subset=["ra", "dec", "phot_g_mean_mag"])

    members = pleiades[(pleiades["parallax"] > 6.5) & (pleiades["parallax"] < 8.5)]
    if len(members):
        pmra, pmde = members["pmra"].median(), members["pmdec"].median()
        ok = abs(pmra - 20.0) < 1.5 and abs(pmde + 45.5) < 1.5
        out.append(Check("Pleiades proper motion", ok,
                         f"median ({pmra:+.1f}, {pmde:+.1f}) mas/yr from {len(members)} members; "
                         "expected (+20.0, -45.5) ± 1.5"))
    else:
        out.append(Check("Pleiades proper motion", False, "no members with parallax 6.5-8.5 mas"))

    ra0, dec0 = _to_j2000(sky, ref_epoch)
    hip = (sky["phot_src"] == "hip").to_numpy() if "phot_src" in sky else np.zeros(len(sky), bool)
    for ref in REFERENCE_STARS:
        sep = _sep_deg(ra0, dec0, ref.ra, ref.dec) if len(sky) else np.array([])
        near = np.flatnonzero(sep < 1 / 60)
        if not len(near):
            out.append(Check(f"{ref.name} present", False, "no star within 1 arcmin of J2000 position"))
            continue
        i = near[np.argmin(sky["phot_g_mean_mag"].to_numpy()[near])]
        g = float(sky["phot_g_mean_mag"].iloc[i])
        tol = ref.g_tol + (HIP_EXTRA_TOL if hip[i] else 0.0)
        out.append(Check(f"{ref.name} present", abs(g - ref.g) <= tol,
                         f"G = {g:.2f} (expected {ref.g:.2f} ± {tol:.1f}"
                         f"{', Hipparcos photometry' if hip[i] else ''})"))

    b = np.abs(galactic_latitude(sky["ra"].to_numpy(dtype=float), sky["dec"].to_numpy(dtype=float)))
    area_low = 4 * np.pi * np.sin(np.radians(10))   # |b| < 10
    area_high = 4 * np.pi * (1 - np.sin(np.radians(30)))  # |b| > 30
    low, high = (b < 10).sum() / area_low, (b > 30).sum() / area_high
    ratio = low / high if high else float("inf")
    out.append(Check("Galactic plane denser", ratio >= 2.0,
                     f"density ratio |b|<10 vs |b|>30 = {ratio:.1f} (need >= 2)"))
    return out
