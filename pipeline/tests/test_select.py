import numpy as np
import pandas as pd

from starmap_data.select import corrected_excess, select_3d, select_sky, sigma_c_star


def star(**kw):
    base = dict(source_id=1, ra=10.0, dec=20.0, phot_g_mean_mag=7.0, bp_rp=0.8,
                phot_bp_rp_excess_factor=1.20, duplicated_source=False, parallax=10.0,
                parallax_over_error=50.0, ruwe=1.0, astrometric_params_solved=31)
    base.update(kw)
    return base


def frame(*rows):
    df = pd.DataFrame(rows)
    df["source_id"] = range(1, len(df) + 1)
    return df


def test_drops_missing_position_or_g():
    df = frame(star(), star(ra=np.nan), star(dec=np.nan), star(phot_g_mean_mag=np.nan))
    out, report = select_sky(df)
    assert len(out) == 1
    assert report.steps[1] == ("has position and G", 3, 1)


def test_drops_duplicated_source():
    out, report = select_sky(frame(star(), star(duplicated_source=True)))
    assert len(out) == 1
    assert report.steps[2][1] == 1


def test_no_astrometric_cut_for_sky():
    out, _ = select_sky(frame(star(parallax=np.nan, ruwe=5.0, parallax_over_error=np.nan)))
    assert len(out) == 1


def test_negative_parallax_kept_for_sky():
    assert len(select_sky(frame(star(parallax=-2.0)))[0]) == 1


def test_3d_cuts_exact():
    df = frame(star(parallax_over_error=10.0), star(parallax_over_error=10.01),
               star(ruwe=1.4), star(ruwe=1.39), star(astrometric_params_solved=3))
    out, _ = select_3d(df)
    assert out.source_id.tolist() == [2, 4]


def test_colour_flag():
    df = frame(star(), star(phot_bp_rp_excess_factor=3.0), star(bp_rp=np.nan))
    out, _ = select_sky(df)
    assert out.colour_ok.tolist() == [True, False, False]


def test_corrected_excess_near_zero_for_normal_star():
    df = pd.DataFrame([star()])
    df["phot_bp_rp_excess_factor"] = 1.154360 + 0.033772 * 0.3 + 0.032277 * 0.09
    df["bp_rp"] = 0.3
    assert abs(corrected_excess(df).iloc[0]) < 1e-9


def test_sigma_grows_with_magnitude():
    s = sigma_c_star(pd.Series([8.0, 18.0]))
    assert s.iloc[1] > s.iloc[0] > 0


def test_report_renders():
    _, report = select_sky(frame(star(), star(duplicated_source=True)))
    text = str(report)
    assert "not a duplicated source" in text and "-1" in text


def test_dr4_3d_needs_parallax_bit_and_reliable_astrometry():
    import pandas as pd
    from starmap_data.select import select_3d
    df = pd.DataFrame({"source_id": [1, 2, 3, 4], "ra": [1.0] * 4, "dec": [1.0] * 4, "phot_g_mean_mag": [5.0] * 4,
                       "bp_rp": [0.5] * 4, "parallax_over_error": [50.0] * 4, "ruwe": [1.0] * 4,
                       "astrometric_params": [95, 3, 2079, 95],
                       "unreliable_astrometry": [False, False, False, True], "unreliable_g_photometry": [False] * 4})
    out, _ = select_3d(df)
    assert out["source_id"].tolist() == [1, 3]


def test_xmatch_slice_carries_dr3_hip_match_to_dr4():
    from starmap_data.slices import SLICES, build_query
    q = build_query(SLICES["gaia_hip_xmatch"], "gaiadr4")
    assert "gaiadr3.hipparcos2_best_neighbour" in q and "gaiadr4.dr3_neighbourhood" in q
    assert build_query(SLICES["gaia_hip_xmatch"], "gaiadr4", count=True).startswith("SELECT COUNT(*)")
