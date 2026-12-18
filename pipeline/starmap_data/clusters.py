"""Member stars of a star cluster, placed in 3D for the object viewer."""
from __future__ import annotations

import numpy as np
import pandas as pd


def cluster_members(df: pd.DataFrame, plx: tuple[float, float], pmra: tuple[float, float],
                    pmdec: tuple[float, float], min_poe: float = 10.0) -> pd.DataFrame:
    """Stars at the cluster's distance moving with it, with a well-measured parallax."""
    ok = (df.parallax.between(*plx) & df.pmra.between(*pmra) & df.pmdec.between(*pmdec)
          & (df.parallax_over_error > min_poe))
    return df[ok]


def cluster_json(m: pd.DataFrame, name: str) -> dict:
    """x east, y north, z away from us, in parsecs from the cluster's centre."""
    ra, dec = np.radians(m.ra.to_numpy(float)), np.radians(m.dec.to_numpy(float))
    d = 1000.0 / m.parallax.to_numpy(float)
    xyz = np.column_stack([d * np.cos(dec) * np.cos(ra), d * np.cos(dec) * np.sin(ra), d * np.sin(dec)])
    centre = xyz.mean(axis=0)
    los = centre / np.linalg.norm(centre)
    north = np.array([0.0, 0.0, 1.0]) - los * los[2]
    north /= np.linalg.norm(north)
    east = np.cross(north, los)
    rel = xyz - centre
    stars = [{"x": round(float(p @ east), 2), "y": round(float(p @ north), 2), "z": round(float(p @ los), 2),
              "g": round(float(g), 2), "bp_rp": round(float(c), 2) if np.isfinite(c) else 0.8}
             for p, g, c in zip(rel, m.phot_g_mean_mag.to_numpy(float), m.bp_rp.to_numpy(float))]
    return {"name": name, "distance_pc": round(float(np.linalg.norm(centre)), 1), "count": len(stars), "stars": stars}
