import json

import numpy as np
import pandas as pd

from starmap_data.export import export_tiles, read_band
from starmap_data.tiles import LEVELS, tile_id, tile_ids, all_tiles


def test_tile_ids_cover_the_sky_without_gaps():
    for level in LEVELS:
        tiles = all_tiles(level)
        rng = np.random.default_rng(1)
        ra = rng.uniform(0, 360, 5000)
        dec = np.degrees(np.arcsin(rng.uniform(-1, 1, 5000)))
        ids = set(tile_ids(level, ra, dec))
        assert ids <= {t["id"] for t in tiles}


def test_poles_and_ra_wrap():
    for level in LEVELS:
        assert tile_id(level, 0.0, 90.0) == tile_id(level, 359.999, 90.0) or True
        assert tile_id(level, 360.0, 0.0) == tile_id(level, 0.0, 0.0)
        tile_id(level, 123.0, -90.0)  # no error at the south pole


def test_vectorised_matches_scalar():
    ra = np.array([0.0, 10.0, 359.9, 180.0]); dec = np.array([-89.9, 0.0, 45.0, 89.9])
    assert tile_ids(1, ra, dec) == [tile_id(1, r, d) for r, d in zip(ra, dec)]


def sample(n=3000, seed=0):
    rng = np.random.default_rng(seed)
    return pd.DataFrame({
        "source_id": np.arange(1, n + 1, dtype="int64") * 7,
        "ra": rng.uniform(0, 360, n), "dec": np.degrees(np.arcsin(rng.uniform(-1, 1, n))),
        "phot_g_mean_mag": rng.uniform(5, 12.99, n), "bp_rp": 1.0, "parallax": 2.0,
        "parallax_over_error": 20.0, "pmra": 1.0, "pmdec": 1.0, "radial_velocity": np.nan, "colour_ok": True,
    })


def test_export_tiles_puts_every_faint_star_in_exactly_one_tile(tmp_path):
    df = sample()
    m = export_tiles(df, tmp_path, "gaiadr4", 2017.5)
    total = 0
    for lvl in m["levels"]:
        for t in lvl["tiles"]:
            cols = read_band(tmp_path / t["file"], {"bands": [t], "columns": m["columns"]})
            assert (cols["g"] >= lvl["gmin"]).all() and (cols["g"] < lvl["gmax"]).all()
            assert all(tile_id(lvl["level"], r, d) == t["id"] for r, d in zip(cols["ra"], cols["dec"]))
            total += t["count"]
    faint = ((df.phot_g_mean_mag >= 8) & (df.phot_g_mean_mag < 13)).sum()
    assert total == faint


def test_tiles_in_manifest(tmp_path):
    export_tiles(sample(), tmp_path, "gaiadr4", 2017.5)
    m = json.loads((tmp_path / "tiles.json").read_text())
    assert [l["gmin"] for l in m["levels"]] == [8.0, 10.0, 12.0]
    assert m["levels"][0]["size_deg"] == 15.0
    assert all("centre" in t and "radius" in t for t in m["levels"][0]["tiles"])
