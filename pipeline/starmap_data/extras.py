"""Extra Gaia DR4 products for the website: black holes and planets Gaia found, Gaia's own
measurements of bright stars (temperature, size, mass, age, variability) and the Hyades cluster."""
from __future__ import annotations

import math

import numpy as np
import pandas as pd

LY_PER_PC = 3.26156


def batched_id_queries(table: str, cols: list[str], ids: list[int], batch: int = 1000) -> list[str]:
    """ADQL for `cols` of the rows whose source_id is in `ids`, a batch of ids per query."""
    return [f"SELECT {', '.join(cols)} FROM {table} WHERE source_id IN ({','.join(str(int(i)) for i in ids[k:k + batch])})"
            for k in range(0, len(ids), batch)]


def _num(v, nd: int):
    return None if v is None or (isinstance(v, float) and not math.isfinite(v)) or pd.isna(v) else round(float(v), nd)


def blackholes_json(df: pd.DataFrame) -> list[dict]:
    out = []
    for r in df.itertuples():
        plx = float(r.parallax)
        out.append({
            "name": str(r.gaia_black_hole_name).replace("Gaia-BH", "Gaia BH"), "id": str(int(r.source_id)),
            "ra": round(float(r.ra), 5), "dec": round(float(r.dec), 5),
            "ly": round(1000.0 / plx * LY_PER_PC) if plx > 0 else None,
            "g": _num(r.phot_g_mean_mag, 2), "bp_rp": _num(r.bp_rp, 2),
            "m_star": _num(r.m1, 2), "m_bh": _num(r.m2, 1),
            "period_yr": _num(float(r.period) / 365.25, 2), "ecc": _num(r.eccentricity, 2), "incl": _num(r.inclination, 0),
        })
    return sorted(out, key=lambda b: int(b["name"].split("BH")[-1]) if b["name"].split("BH")[-1].isdigit() else 999)


def exoplanets_json(df: pd.DataFrame) -> dict:
    conf = df.gaia_confirmed_id.notna()
    name = np.where(conf, df.gaia_confirmed_id.astype(str), df.gaia_candidate_id.astype(str))
    plx = df.parallax.to_numpy(float)
    return {
        "count": int(len(df)),
        "name": name.tolist(),
        "ra": [round(float(x), 4) for x in df.ra], "dec": [round(float(x), 4) for x in df.dec],
        "g": [_num(x, 1) for x in df.phot_g_mean_mag],
        "ly": [round(1000.0 / p * LY_PER_PC) if p > 0 else None for p in plx],
        "kind": ["t" if "transit" in str(s) else "a" for s in df.solution_type],
        "confirmed": [int(c) for c in conf],
        "known": [None if pd.isna(k) else str(k) for k in df.known_system],
    }


EVOL = [(100, 359, "main sequence"), (360, 419, "leaving the main sequence"), (420, 489, "subgiant"),
        (490, 899, "red giant"), (900, 1299, "helium-burning giant")]


def starprops_json(ap: pd.DataFrame, vari: pd.DataFrame, min_prob: float = 0.7) -> dict:
    if "classifier_best_class_prob" in vari:  # keep only confident classifications
        vari = vari[vari.classifier_best_class_prob >= min_prob]
    m = ap.merge(vari[["source_id", "classifier_best_class_name"]], on="source_id", how="left")
    radius = m.radius_flame.where(m.radius_flame.notna(), m.radius_gspphot)
    return {
        "count": int(len(m)),
        "id": [str(int(i)) for i in m.source_id],
        "teff": [None if pd.isna(t) else int(round(t)) for t in m.teff_gspphot],
        "r": [_num(x, 2) for x in radius],
        "lum": [_num(x, 2) for x in m.lum_flame],
        "mass": [_num(x, 2) for x in m.mass_flame],
        "age": [_num(x, 2) for x in m.age_flame],
        "evol": [_num(x, 0) for x in m.evolstage_flame],
        "sptype": [None if pd.isna(s) else str(s).strip() for s in m.spectraltype_espels],
        "vari": [None if pd.isna(v) else str(v) for v in m.classifier_best_class_name],
    }


def _unit(ra, dec):
    ra, dec = np.radians(ra), np.radians(dec)
    return np.column_stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)])


def hyades_members(df: pd.DataFrame, centre=(66.75, 15.87, 47.5), radius_pc: float = 10.0,
                   convergent=(97.0, 6.7), max_angle: float = 12.0) -> pd.DataFrame:
    """Hyades members: within radius_pc of the centre, moving towards the cluster's convergent point."""
    u = _unit(df.ra.to_numpy(float), df.dec.to_numpy(float))
    d = 1000.0 / df.parallax.to_numpy(float)
    xyz = u * d[:, None]
    c = _unit(np.array([centre[0]]), np.array([centre[1]]))[0] * centre[2]
    close = np.linalg.norm(xyz - c, axis=1) < radius_pc
    # direction of proper motion on the sky vs direction towards the convergent point
    ra, dec = np.radians(df.ra.to_numpy(float)), np.radians(df.dec.to_numpy(float))
    ra0, dec0 = np.radians(convergent[0]), np.radians(convergent[1])
    to_cp = np.degrees(np.arctan2(np.sin(ra0 - ra) * np.cos(dec0),
                                  np.cos(dec) * np.sin(dec0) - np.sin(dec) * np.cos(dec0) * np.cos(ra0 - ra)))
    pm_pa = np.degrees(np.arctan2(df.pmra.to_numpy(float), df.pmdec.to_numpy(float)))
    diff = np.abs((pm_pa - to_cp + 180) % 360 - 180)
    fast = np.hypot(df.pmra, df.pmdec) > 40
    return df[close & (diff < max_angle) & fast]
