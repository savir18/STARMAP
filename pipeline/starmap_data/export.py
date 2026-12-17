"""Write the website's star files: one binary file per magnitude band.

Layout is documented in docs/data-format.md. Little-endian, column-major,
stars sorted brightest first.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from .colour import bp_rp_to_teff, teff_to_rgb

# (name in file, numpy dtype). Order is the order in the file.
COLUMNS: list[tuple[str, str]] = [
    ("source_id", "<i8"), ("ra", "<f8"), ("dec", "<f8"),
    ("g", "<f4"), ("bp_rp", "<f4"), ("plx", "<f4"), ("plx_over_err", "<f4"),
    ("pmra", "<f4"), ("pmdec", "<f4"), ("rv", "<f4"),
    ("rgb", "<u4"), ("hip", "<i4"), ("flags", "u1"),
]
FLAG_COLOUR_OK = 1
FLAG_PHOT_HIP = 2

_SOURCE = {"g": "phot_g_mean_mag", "plx": "parallax", "plx_over_err": "parallax_over_error",
           "rv": "radial_velocity"}


def _col(df: pd.DataFrame, name: str) -> np.ndarray:
    src = _SOURCE.get(name, name)
    if src in df:
        return pd.to_numeric(df[src], errors="coerce").to_numpy(dtype=float)
    return np.full(len(df), np.nan)


def _columns(df: pd.DataFrame) -> dict[str, np.ndarray]:
    colour_ok = df["colour_ok"].fillna(False).to_numpy(dtype=bool) if "colour_ok" in df \
        else np.isfinite(_col(df, "bp_rp"))
    phot_hip = (df["phot_src"] == "hip").to_numpy() if "phot_src" in df else np.zeros(len(df), bool)
    rgb = teff_to_rgb(bp_rp_to_teff(_col(df, "bp_rp")))
    rgb = np.where(colour_ok, rgb, np.uint32(0xFFFFFF))
    hip = df["hip"].astype("Int64").fillna(0).to_numpy(dtype="int64") if "hip" in df \
        else np.zeros(len(df), "int64")
    out = {"source_id": df["source_id"].to_numpy(dtype="int64")}
    for name, _ in COLUMNS[1:10]:
        out[name] = _col(df, name)
    out["rgb"] = rgb
    out["hip"] = hip
    out["flags"] = colour_ok * FLAG_COLOUR_OK + phot_hip * FLAG_PHOT_HIP
    return {name: np.asarray(out[name]).astype(dt) for name, dt in COLUMNS}


def export_bands(df: pd.DataFrame, out_dir: Path, release: str, ref_epoch: float,
                 bands: tuple[float, ...] = (6.5, 8.0, 10.0)) -> dict:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    df = df.sort_values("phot_g_mean_mag", kind="stable").reset_index(drop=True)
    entries = []
    for gmax in sorted(bands):
        cols = _columns(df[df["phot_g_mean_mag"] < gmax])
        name = f"stars_g{gmax:g}.bin"
        data = b"".join(cols[n].tobytes() for n, _ in COLUMNS)
        (out_dir / name).write_bytes(data)
        entries.append({"gmax": gmax, "file": name, "count": int(len(cols["ra"])),
                        "bytes": len(data)})
    manifest = {
        "release": release,
        "ref_epoch": ref_epoch,
        "created_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "byte_order": "little",
        "bands": entries,
        "columns": [{"name": n, "dtype": d} for n, d in COLUMNS],
        "flags": {"colour_ok": FLAG_COLOUR_OK, "phot_from_hipparcos": FLAG_PHOT_HIP},
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2))
    return manifest


def export_tiles(df: pd.DataFrame, out_dir: Path, release: str, ref_epoch: float) -> dict:
    """Faint stars cut into sky tiles (see tiles.py). Writes tiles/L<level>/<id>.bin and tiles.json."""
    from .tiles import LEVELS, all_tiles, tile_ids
    out_dir = Path(out_dir)
    df = df.sort_values("phot_g_mean_mag", kind="stable").reset_index(drop=True)
    levels = []
    for level, spec in LEVELS.items():
        sub = df[(df["phot_g_mean_mag"] >= spec["gmin"]) & (df["phot_g_mean_mag"] < spec["gmax"])]
        folder = out_dir / "tiles" / f"L{level}"
        folder.mkdir(parents=True, exist_ok=True)
        ids = pd.Series(tile_ids(level, sub["ra"].to_numpy(), sub["dec"].to_numpy()), index=sub.index)
        geometry = {t["id"]: t for t in all_tiles(level)}
        entries = []
        for tid, part in sub.groupby(ids, sort=True):
            cols = _columns(part)
            data = b"".join(cols[n].tobytes() for n, _ in COLUMNS)
            name = f"tiles/L{level}/{tid}.bin"
            (out_dir / name).write_bytes(data)
            g = geometry[tid]
            entries.append({"id": tid, "file": name, "count": int(len(part)), "bytes": len(data),
                            "centre": g["centre"], "radius": g["radius"]})
        levels.append({"level": level, "gmin": spec["gmin"], "gmax": spec["gmax"], "size_deg": spec["size"],
                       "stars": int(sum(e["count"] for e in entries)), "tiles": entries})
    manifest = {"release": release, "ref_epoch": ref_epoch, "byte_order": "little",
                "columns": [{"name": n, "dtype": d} for n, d in COLUMNS], "levels": levels}
    (out_dir / "tiles.json").write_text(json.dumps(manifest, separators=(",", ":")))
    return manifest


def read_band(path: Path, manifest: dict) -> dict[str, np.ndarray]:
    """Read a band file back (used by tests and for checking an export)."""
    raw = Path(path).read_bytes()
    entry = next(b for b in manifest["bands"] if b["file"] == Path(path).name or str(path).endswith(b["file"]))
    n, pos, out = entry["count"], 0, {}
    for c in manifest["columns"]:
        dt = np.dtype(c["dtype"])
        out[c["name"]] = np.frombuffer(raw, dtype=dt, count=n, offset=pos)
        pos += n * dt.itemsize
    return out
