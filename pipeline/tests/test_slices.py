import pytest

from starmap_data.slices import SLICES, SOURCE_ID_MAX, STARTER, build_query, chunk_ranges


def test_build_query_fills_release():
    q = build_query(SLICES["bright"], "gaiadr4")
    assert "FROM gaiadr4.gaia_source" in q
    assert "WHERE (phot_g_mean_mag < 8)" in q


def test_count_query():
    assert build_query(SLICES["bright"], "gaiadr4", count=True).startswith("SELECT COUNT(*) AS n")


def test_extra_where_is_anded():
    q = build_query(SLICES["bright"], "gaiadr4", extra_where="source_id BETWEEN 0 AND 9")
    assert "(phot_g_mean_mag < 8) AND (source_id BETWEEN 0 AND 9)" in q


def test_release_switch_dr3():
    assert "FROM gaiadr3.gaia_source" in build_query(SLICES["bright"], "gaiadr3")


@pytest.mark.parametrize("n", [1, 3, 8])
def test_chunk_ranges_cover_everything(n):
    r = chunk_ranges(n)
    assert len(r) == n
    assert r[0][0] == 0
    assert r[-1][1] == SOURCE_ID_MAX == 2**35 * 12 * 4**12
    for (a0, a1), (b0, b1) in zip(r, r[1:]):
        assert b0 == a1 + 1


def test_starter_slices_exist():
    assert STARTER == ("naked_eye", "bright", "pleiades", "hipparcos", "gaia_hip_xmatch")
    assert all(name in SLICES for name in STARTER)
    assert SLICES["deep"].chunks == 192  # keeps each archive job under its 60 s limit


def test_g12_slice_for_tiles():
    s = SLICES["g12"]
    assert s.where == "phot_g_mean_mag < 12" and s.chunks >= 64
