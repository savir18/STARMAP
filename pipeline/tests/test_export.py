import json

import numpy as np
import pandas as pd

from starmap_data.export import COLUMNS, export_bands, read_band

BIG = 6917528997577384320


def sample():
    return pd.DataFrame({
        "source_id": [BIG, 2, 3, -32349, 5],
        "ra": [0.1, 359.9, 101.287, 101.287, 200.0],
        "dec": [-89.9, 89.9, -16.716, -16.716, 0.0],
        "phot_g_mean_mag": [5.0, 7.5, 9.0, -1.4, 6.0],
        "bp_rp": [0.8, np.nan, 1.2, 0.0, 2.0],
        "parallax": [10.0, -1.0, np.nan, 379.0, 1.0],
        "parallax_over_error": [50.0, np.nan, np.nan, 200.0, 3.0],
        "pmra": [1.0, 2.0, np.nan, -546.0, 0.0],
        "pmdec": [1.0, 2.0, np.nan, -1223.0, 0.0],
        "radial_velocity": [np.nan, 10.0, np.nan, -5.5, np.nan],
        "colour_ok": [True, False, True, True, False],
        "phot_src": ["gaia", "gaia", "gaia", "hip", "gaia"],
        "hip": pd.array([None, None, None, 32349, None], dtype="Int64"),
    })


def test_round_trip(tmp_path):
    m = export_bands(sample(), tmp_path, "gaiadr4", 2017.5, bands=(10.0,))
    cols = read_band(tmp_path / m["bands"][0]["file"], m)
    df = sample().sort_values("phot_g_mean_mag", kind="stable").reset_index(drop=True)
    assert cols["source_id"].tolist() == df.source_id.tolist()
    assert np.allclose(cols["ra"], df.ra) and np.allclose(cols["dec"], df.dec)
    assert np.allclose(cols["g"], df.phot_g_mean_mag)
    assert np.allclose(cols["bp_rp"], df.bp_rp, equal_nan=True)
    assert np.allclose(cols["rv"], df.radial_velocity, equal_nan=True)
    assert cols["hip"].tolist() == [32349, 0, 0, 0, 0]
    assert cols["flags"].tolist() == [3, 1, 0, 0, 1]
    assert cols["rgb"][3] == 0xFFFFFF  # unreliable colour drawn white


def test_big_source_id_round_trip(tmp_path):
    m = export_bands(sample(), tmp_path, "gaiadr4", 2017.5, bands=(10.0,))
    assert BIG in read_band(tmp_path / m["bands"][0]["file"], m)["source_id"].tolist()


def test_bands_are_cumulative(tmp_path):
    m = export_bands(sample(), tmp_path, "gaiadr4", 2017.5)
    counts = [b["count"] for b in m["bands"]]
    assert counts == sorted(counts) == [3, 4, 5]
    for b in m["bands"]:
        assert (read_band(tmp_path / b["file"], m)["g"] < b["gmax"]).all()


def test_ref_epoch_in_manifest(tmp_path):
    export_bands(sample(), tmp_path, "gaiadr4", 2017.5)
    m = json.loads((tmp_path / "manifest.json").read_text())
    assert m["ref_epoch"] == 2017.5 and m["release"] == "gaiadr4"
    assert [c["name"] for c in m["columns"]] == [c for c, _ in COLUMNS]


def test_file_size_matches_manifest(tmp_path):
    m = export_bands(sample(), tmp_path, "gaiadr4", 2017.5)
    for b in m["bands"]:
        assert (tmp_path / b["file"]).stat().st_size == b["bytes"]


def test_brightest_first_within_band(tmp_path):
    m = export_bands(sample(), tmp_path, "gaiadr4", 2017.5, bands=(10.0,))
    g = read_band(tmp_path / m["bands"][0]["file"], m)["g"]
    assert list(g) == sorted(g)
