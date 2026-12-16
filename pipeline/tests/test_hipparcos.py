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
