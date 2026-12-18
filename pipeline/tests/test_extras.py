import numpy as np
import pandas as pd
from starmap_data.extras import (batched_id_queries, blackholes_json, exoplanets_json, hyades_members, starprops_json)


def test_ids_are_queried_in_batches():
    qs = batched_id_queries("gaiadr4.ap_xp", ["source_id", "teff_gspphot"], list(range(2500)), batch=1000)
    assert len(qs) == 3
    assert qs[0].startswith("SELECT source_id, teff_gspphot FROM gaiadr4.ap_xp WHERE source_id IN (0,1,")
    assert qs[2].endswith("2499)")


def test_black_holes_carry_masses_distance_and_orbit():
    df = pd.DataFrame({"gaia_black_hole_name": ["Gaia-BH3"], "source_id": [4318465066420528000], "m1": [0.81], "m2": [31.1],
                       "period": [4399.6], "eccentricity": [0.74], "inclination": [110.3], "ra": [294.83], "dec": [14.93],
                       "parallax": [1.668], "phot_g_mean_mag": [11.25], "bp_rp": [1.22]})
    j = blackholes_json(df)
    b = j[0]
    assert b["name"] == "Gaia BH3" and b["id"] == "4318465066420528000"
    assert abs(b["ly"] - 1955) < 5 and b["m_bh"] == 31.1 and b["period_yr"] == 12.05


def test_exoplanets_are_compact_columns():
    df = pd.DataFrame({"source_id": [1, 2], "gaia_confirmed_id": [None, "Gaia-4b"], "gaia_candidate_id": ["Gaia-ASOI-1", "Gaia-ASOI-2"],
                       "known_system": [None, None], "solution_type": ["Orbital", "planetary transit"], "ra": [10.0, 20.0],
                       "dec": [1.0, 2.0], "parallax": [10.0, np.nan], "phot_g_mean_mag": [12.0, 13.0], "bp_rp": [1.0, 0.8]})
    j = exoplanets_json(df)
    assert j["count"] == 2 and j["name"] == ["Gaia-ASOI-1", "Gaia-4b"]
    assert j["kind"] == ["a", "t"] and j["confirmed"] == [0, 1]
    assert j["ly"][1] is None


def test_star_properties_merge_gaia_parameters_and_variability():
    ap = pd.DataFrame({"source_id": [5, 6], "teff_gspphot": [5206.8, np.nan], "radius_flame": [9.68, np.nan], "radius_gspphot": [9.6, 1.1],
                       "lum_flame": [123.05, np.nan], "mass_flame": [2.1, np.nan], "age_flame": [1.23, np.nan],
                       "evolstage_flame": [490, np.nan], "spectraltype_espels": ["K", None]})
    va = pd.DataFrame({"source_id": [6, 5], "classifier_best_class_name": ["LPV", "CP"], "classifier_best_class_prob": [0.9, 0.4]})
    j = starprops_json(ap, va)
    assert j["id"] == ["5", "6"]
    assert j["teff"] == [5207, None] and j["r"] == [9.68, 1.1] and j["vari"] == [None, "LPV"]


def test_hyades_members_move_towards_the_convergent_point():
    # a member at the cluster centre moving towards (ra 97, dec 7), and a field star at the same place moving away
    df = pd.DataFrame({"source_id": [1, 2], "ra": [66.7, 66.7], "dec": [15.9, 15.9], "parallax": [21.0, 21.0],
                       "pmra": [105.0, -105.0], "pmdec": [-25.0, 25.0], "phot_g_mean_mag": [4.0, 6.0], "bp_rp": [1.0, 1.0]})
    assert hyades_members(df)["source_id"].tolist() == [1]
