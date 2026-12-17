import numpy as np
import pandas as pd

from starmap_data.near import near_json


def frame():
    return pd.DataFrame({
        "source_id": [-32349, -71683, 5, 6],
        "ra": [101.287155, 219.902, 10.0, 20.0], "dec": [-16.716116, -60.834, 5.0, 5.0],
        "phot_g_mean_mag": [-1.44, -0.01, 9.0, 8.0], "bp_rp": [0.0, 0.9, 1.0, np.nan],
        "parallax": [379.2, 747.1, 19.0, 25.0], "parallax_over_error": [np.nan, np.nan, 50.0, 4.0],
        "colour_ok": [True, True, True, False], "phot_src": ["hip", "hip", "gaia", "gaia"],
        "hip": pd.array([32349, 71683, None, None], dtype="Int64"),
    })


def test_only_good_nearby_stars():
    j = near_json(frame(), max_pc=50)
    # star 5 is beyond 50 pc; star 6 has a poor parallax
    assert j["count"] == 2 and j["hip"] == [32349, 71683]


def test_distances_and_frame():
    j = near_json(frame(), max_pc=50)
    r = np.sqrt(np.array(j["x"]) ** 2 + np.array(j["y"]) ** 2 + np.array(j["z"]) ** 2)
    assert np.allclose(r, [1000 / 379.2, 1000 / 747.1], atol=0.01)
    assert j["frame"] == "galactic"


def test_absolute_magnitude():
    j = near_json(frame(), max_pc=50)
    assert abs(j["absmag"][0] - 1.45) < 0.05  # Sirius A


def test_ids_are_strings():
    assert near_json(frame(), max_pc=50)["id"] == ["-32349", "-71683"]


def test_colour_index_included_for_the_star_picture():
    j = near_json(frame(), max_pc=50)
    assert j["bp_rp"] == [0.0, 0.9]
