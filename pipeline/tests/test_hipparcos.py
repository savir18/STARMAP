import numpy as np
import pandas as pd
import pytest

from starmap_data.hipparcos import HIP_EPOCH, merge_hipparcos


def gaia(*rows):
    cols = ["source_id", "ra", "dec", "phot_g_mean_mag", "bp_rp", "colour_ok", "pmra", "pmdec"]
    return pd.DataFrame(rows, columns=cols)


def hip(*rows):
    return pd.DataFrame(rows, columns=["hip", "ra", "dec", "hp_mag", "b_v", "pm_ra", "pm_de", "plx"])


def xmatch(*pairs):
    return pd.DataFrame(pairs, columns=["source_id", "original_ext_source_id"])


def test_saturated_star_takes_hip_photometry():
    out, _ = merge_hipparcos(gaia((11, 10.0, 5.0, 2.9, 0.1, True, 0.0, 0.0)),
                             hip((1, 10.0, 5.0, 1.0, 0.0, 0.0, 0.0, 5.0)), xmatch((11, 1)))
    row = out.iloc[0]
    assert row.phot_src == "hip" and row.phot_g_mean_mag < 1.5 and row.hip == 1


def test_unsaturated_star_keeps_gaia():
    out, _ = merge_hipparcos(gaia((11, 10.0, 5.0, 5.0, 0.8, True, 0.0, 0.0)),
                             hip((1, 10.0, 5.0, 5.2, 0.6, 0.0, 0.0, 5.0)), xmatch((11, 1)))
    row = out.iloc[0]
    assert row.phot_src == "gaia" and row.phot_g_mean_mag == 5.0 and row.hip == 1


def test_hip_only_star_appended():
    out, report = merge_hipparcos(gaia((11, 10.0, 5.0, 5.0, 0.8, True, 0.0, 0.0)),
                                  hip((1, 10.0, 5.0, 5.2, 0.6, 0.0, 0.0, 5.0),
                                      (2, 101.0, -16.7, -1.09, 0.0, 0.0, 0.0, 379.0)),
                                  xmatch((11, 1)))
    extra = out[out.source_id == -2].iloc[0]
    assert extra.phot_src == "hip" and extra.phot_g_mean_mag < -0.5
    assert np.isclose(extra.parallax, 379.0)
    assert "Hipparcos-only stars added" in str(report)


def test_hip_only_position_moved_to_release_epoch():
    pm_dec = 1000.0  # mas/yr
    out, _ = merge_hipparcos(gaia(), hip((2, 50.0, 0.0, 3.0, 0.5, 0.0, pm_dec, 10.0)), xmatch(),
                             ref_epoch=2017.5)
    dec = out.iloc[0].dec
    assert dec == pytest.approx(pm_dec * (2017.5 - HIP_EPOCH) / 3.6e6, rel=1e-6)


def test_hip_match_outside_gaia_frame_not_appended():
    # Matched in the cross-match but faint, so not in this Gaia slice: must not reappear.
    out, _ = merge_hipparcos(gaia(), hip((3, 1.0, 1.0, 9.0, 0.5, 0.0, 0.0, 1.0)), xmatch((99, 3)))
    assert len(out) == 0


def test_unknown_hip_columns_raise_helpfully():
    bad = pd.DataFrame({"HIPNUM": [1], "alpha": [1.0]})
    with pytest.raises(KeyError, match="HIPNUM"):
        merge_hipparcos(gaia(), bad, xmatch())


def test_hip_star_without_crossmatch_matched_by_position_not_duplicated():
    # Hipparcos star missing from the official cross-match, but Gaia has it 0.5" away.
    out, report = merge_hipparcos(gaia((11, 10.0, 5.0, 5.0, 0.8, True, 0.0, 0.0)),
                                  hip((1, 10.0 + 0.5 / 3600, 5.0, 5.2, 0.6, 0.0, 0.0, 5.0)), xmatch(),
                                  ref_epoch=HIP_EPOCH)
    assert len(out) == 1 and out.iloc[0].hip == 1
    assert "matched by position" in str(report)


def test_position_match_needs_similar_brightness():
    # A faint Gaia neighbour is not the Hipparcos star: keep both.
    out, _ = merge_hipparcos(gaia((11, 10.0, 5.0, 11.5, 0.8, True, 0.0, 0.0)),
                             hip((1, 10.0, 5.0, 5.2, 0.6, 0.0, 0.0, 5.0)), xmatch(), ref_epoch=HIP_EPOCH)
    assert len(out) == 2


def test_bright_nearby_star_missing_gaia_parallax_comes_from_hipparcos():
    from starmap_data.hipparcos import add_hipparcos_neighbours
    near = pd.DataFrame({"source_id": [5], "ra": [1.0], "dec": [1.0], "parallax": [30.0],
                         "phot_g_mean_mag": [9.0], "bp_rp": [1.0], "hip": pd.array([7], dtype="Int64")})
    h = hip((32349, 101.29, -16.72, -1.09, 0.0, -546.0, -1223.0, 379.2),
            (7, 1.0, 1.0, 9.0, 1.0, 0.0, 0.0, 30.0),       # already in the Gaia set
            (9, 50.0, 0.0, 6.0, 0.5, 0.0, 0.0, 2.0))         # too far
    h["e_plx"] = [1.6, 1.0, 1.0]
    sky = gaia((77, 101.28, -16.716, -1.11, 0.0, True, 0.0, 0.0)).assign(hip=pd.array([32349], dtype="Int64"),
                                                                          phot_src="hip")
    out = add_hipparcos_neighbours(near, h, sky, ref_epoch=2017.5)
    sirius = out[out.hip == 32349].iloc[0]
    assert len(out) == 2 and sirius.source_id == 77 and sirius.parallax == pytest.approx(379.2)
    assert sirius.phot_g_mean_mag == pytest.approx(-1.11)


def test_neighbour_fill_skips_hip_stars_gaia_already_has_by_source_id():
    from starmap_data.hipparcos import add_hipparcos_neighbours
    near = pd.DataFrame({"source_id": [5], "ra": [1.0], "dec": [1.0], "parallax": [30.0],
                         "phot_g_mean_mag": [9.0], "bp_rp": [1.0]})  # raw pull: no hip column
    h = hip((7, 1.0, 1.0, 9.0, 1.0, 0.0, 0.0, 30.0))
    sky = gaia((5, 1.0, 1.0, 9.0, 1.0, True, 0.0, 0.0)).assign(hip=pd.array([7], dtype="Int64"))
    assert len(add_hipparcos_neighbours(near, h, sky)) == 1
