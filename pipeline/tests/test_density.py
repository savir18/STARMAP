import base64

import numpy as np

from starmap_data.density import density_map, density_json
from starmap_data.validate import galactic_to_equatorial


def plane_and_halo(seed=0):
    rng = np.random.default_rng(seed)
    l = rng.uniform(0, 360, 20000)
    b = np.concatenate([rng.normal(0, 3, 15000), np.degrees(np.arcsin(rng.uniform(-1, 1, 5000)))])
    return galactic_to_equatorial(l, b)


def test_shape_and_type():
    ra, dec = plane_and_halo()
    m = density_map(ra, dec, width=180, height=90)
    assert m.shape == (90, 180) and m.dtype == np.uint8


def test_plane_brighter_than_poles():
    ra, dec = plane_and_halo()
    m = density_map(ra, dec, width=180, height=90)
    # galactic centre (266.4, -28.9) vs north galactic pole (192.9, 27.1)
    def at(r, d):
        return m[int((90 - d) / 180 * 90), int(r / 360 * 180)]
    assert at(266.4, -28.9) > at(192.9, 27.1) + 50


def test_empty_input_is_zero():
    m = density_map(np.array([]), np.array([]), width=36, height=18)
    assert m.max() == 0


def test_json_round_trip():
    ra, dec = plane_and_halo()
    j = density_json(ra, dec, width=36, height=18)
    assert j["width"] == 36 and j["height"] == 18
    assert len(base64.b64decode(j["data"])) == 36 * 18
