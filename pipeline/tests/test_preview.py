import json

import numpy as np
import pandas as pd

from starmap_data.export import read_band
from starmap_data.preview import hyg_to_frame, build_names

HYG = pd.DataFrame({
    "id": [0, 32263, 99999], "hip": [np.nan, 32349, np.nan], "proper": ["Sol", "Sirius", np.nan],
    "ra": [0.0, 6.752481, 12.0], "dec": [0.0, -16.716116, 5.0], "dist": [0.0, 2.6371, 100000.0],
    "pmra": [0.0, -546.01, 1.0], "pmdec": [0.0, -1223.08, 2.0], "rv": [0.0, -9.4, 0.0],
    "mag": [-26.7, -1.44, 7.9], "ci": [0.656, 0.009, np.nan], "bayer": ["", "Alp", ""],
    "con": ["", "CMa", "Vir"],
})


def test_sun_dropped_and_units_converted():
    df = hyg_to_frame(HYG)
    assert len(df) == 2
    sirius = df[df.hip == 32349].iloc[0]
    assert np.isclose(sirius.ra, 6.752481 * 15)
    assert np.isclose(sirius.parallax, 1000 / 2.6371)
    assert sirius.source_id == -32349 and sirius.phot_src == "hip"


def test_unknown_distance_and_colour_are_nan():
    other = hyg_to_frame(HYG).iloc[-1]
    assert np.isnan(other.parallax) and not other.colour_ok
    assert other.source_id == -(10**9 + 99999)


def test_zero_rv_means_unknown():
    assert np.isnan(hyg_to_frame(HYG).iloc[-1].radial_velocity)


def test_names():
    names = build_names(HYG)
    assert names == [{"hip": 32349, "name": "Sirius", "bayer": "Alp CMa"}]


def test_frame_exports(tmp_path):
    from starmap_data.export import export_bands
    m = export_bands(hyg_to_frame(HYG), tmp_path, "hyg-preview", 2000.0, bands=(8.0,))
    cols = read_band(tmp_path / m["bands"][0]["file"], m)
    assert cols["hip"][0] == 32349
