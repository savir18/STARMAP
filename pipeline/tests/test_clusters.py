import numpy as np
import pandas as pd
from starmap_data.clusters import cluster_members, cluster_json


def test_members_share_distance_and_motion():
    df = pd.DataFrame({
        "source_id": [1, 2, 3, 4],
        "ra": [56.7, 56.8, 56.9, 57.0], "dec": [24.1, 24.0, 24.2, 24.1],
        "parallax": [7.3, 7.4, 2.0, 7.3], "parallax_over_error": [50, 40, 50, 3],
        "pmra": [20.0, 19.5, 20.0, 20.0], "pmdec": [-45.0, -44.0, -45.0, -45.0],
        "phot_g_mean_mag": [3.0, 9.0, 8.0, 10.0], "bp_rp": [-0.1, 0.6, 0.5, 0.9],
    })
    m = cluster_members(df, plx=(6.6, 8.2), pmra=(15, 25), pmdec=(-51, -39))
    assert m["source_id"].tolist() == [1, 2]


def test_json_is_centred_in_parsecs_with_line_of_sight_along_z():
    df = pd.DataFrame({"ra": [56.75, 56.75], "dec": [24.1, 24.1], "parallax": [7.0, 8.0],
                       "phot_g_mean_mag": [3.0, 5.0], "bp_rp": [0.0, 0.5]})
    j = cluster_json(df, "Pleiades")
    xs = [s["x"] for s in j["stars"]]; zs = [s["z"] for s in j["stars"]]
    assert abs(sum(zs)) < 0.02
    assert abs(abs(zs[0] - zs[1]) - (1000 / 7 - 1000 / 8)) < 0.05
    assert all(abs(x) < 1e-6 for x in xs)
    assert j["name"] == "Pleiades" and j["distance_pc"] > 120
