import numpy as np
import pytest

from starmap_data import glow


def test_cells_match_healpix():
    # reference values from astropy_healpix (nested order)
    assert glow.ang2pix_nest(1, np.array([45.0, 135.0, 0.0, 45.0]), np.array([60.0, 60.0, 0.0, -60.0])).tolist() == [0, 1, 4, 8]
    ah = pytest.importorskip("astropy_healpix")
    import astropy.units as u

    rng = np.random.default_rng(2)
    ra, dec = rng.uniform(0, 360, 5000), np.degrees(np.arcsin(rng.uniform(-1, 1, 5000)))
    want = ah.HEALPix(glow.NSIDE, order="nested").lonlat_to_healpix(ra * u.deg, dec * u.deg)
    assert (want == glow.ang2pix_nest(glow.NSIDE, ra, dec)).all()


def test_query_covers_each_star_once():
    step = 12 * glow.NSIDE**2 // glow.JOBS
    assert step * glow.JOBS == 12 * glow.NSIDE**2
    q = glow.query(step, 2 * step)
    assert f"source_id>={step * glow.CELL} " in q and f"source_id<{2 * step * glow.CELL} " in q


def test_one_bright_star_is_tamed_but_a_cluster_is_not():
    cells = np.ones((64, 3))
    cells[5] = 500
    cells[16:32] = 40
    out = glow.tame(cells)
    assert out[5].max() < 5
    assert (out[16:32] == 40).all()


def test_softening_keeps_the_light_and_the_seam():
    pytest.importorskip("cv2")
    img = np.zeros((64, 128, 3), np.float32)
    img[32, 0] = 1
    out = glow.soften(img, 6.0)
    assert out.sum() == pytest.approx(3, rel=0.02)
    assert out[32, 1, 0] == pytest.approx(out[32, -1, 0], rel=1e-3)  # spreads both ways round RA 0
