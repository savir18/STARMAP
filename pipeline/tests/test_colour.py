import numpy as np

from starmap_data.colour import bp_rp_to_teff, teff_to_rgb


def rgb(v):
    v = int(v)
    return (v >> 16) & 255, (v >> 8) & 255, v & 255


def test_sun():
    assert abs(bp_rp_to_teff(np.array([0.82]))[0] - 5772) < 150


def test_vega_like():
    assert 9000 <= bp_rp_to_teff(np.array([0.0]))[0] <= 10500


def test_betelgeuse_like():
    assert 3300 <= bp_rp_to_teff(np.array([2.3]))[0] <= 3900


def test_nan_in_nan_out():
    assert np.isnan(bp_rp_to_teff(np.array([np.nan]))[0])


def test_extreme_colours_are_clipped():
    t = bp_rp_to_teff(np.array([-1.0, 8.0]))
    assert t.min() >= 2500 and t.max() <= 40000


def test_rgb_order():
    r, g, b = rgb(teff_to_rgb(np.array([3500.0]))[0])
    assert r > b
    r, g, b = rgb(teff_to_rgb(np.array([10000.0]))[0])
    assert b >= r


def test_rgb_max_channel_is_255():
    for t in (3000.0, 5800.0, 20000.0):
        assert max(rgb(teff_to_rgb(np.array([t]))[0])) == 255


def test_nan_is_white():
    assert teff_to_rgb(np.array([np.nan]))[0] == 0xFFFFFF
    assert teff_to_rgb(np.array([np.nan])).dtype == np.uint32
