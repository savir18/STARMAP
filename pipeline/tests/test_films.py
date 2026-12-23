"""The sums behind the films: directions, motions, the galaxy's pull, and the map of the whole sky."""
import math
import sys
from pathlib import Path

import numpy as np
import pytest

pytest.importorskip("PIL")
sys.path.insert(0, str(Path(__file__).parents[1] / "films"))
import films  # noqa: E402


@pytest.fixture(scope="module")
def lib():
    try:
        return films.library()
    except (FileNotFoundError, OSError):
        pytest.skip("gcc is not installed")


def star(**k):
    base = dict(ra=0.0, dec=0.0, g=5.0, bp_rp=0.6, plx=100.0, poe=500.0, pmra=0.0, pmdec=0.0, rv=0.0, rgb=0xFFFFFF)
    return {n: np.array([v]) for n, v in {**base, **k}.items()}


def test_the_galaxys_centre_is_along_x():
    q = films.phase_space(star(ra=266.405, dec=-28.936))
    assert q["u"][0] == pytest.approx([1, 0, 0], abs=2e-3)


def test_motion_has_the_measured_size_and_stays_on_the_sky():
    q = films.phase_space(star(ra=37.0, dec=52.0, pmra=300.0, pmdec=-400.0))
    assert np.linalg.norm(q["mu"][0]) == pytest.approx(math.radians(0.5 / 3600), rel=1e-6)
    assert q["mu"][0] @ q["u"][0] == pytest.approx(0, abs=1e-15)


def test_uncertain_distances_are_left_out():
    assert np.isnan(films.phase_space(star(poe=4.0))["dist"][0])
    assert films.phase_space(star(plx=50.0))["dist"][0] == pytest.approx(20)


def test_the_sun_goes_round_in_about_215_million_years(lib):
    g = films.milky_way()
    p, v = np.array([[-8.178, 0, 0]], np.float32), np.array([[0, 233.0, 0]], np.float32)
    lap = 2 * math.pi * 8.178 / 233 * 0.977792
    lib.orbits(1, films.ptr(p), films.ptr(v), 2000, lap / 0.977792 / 2000, films.ptr(g))
    assert lap * 1000 == pytest.approx(215.6, abs=1)
    assert p[0] == pytest.approx([-8.178, 0, 0], abs=0.03)


@pytest.mark.parametrize("way, x, y", [((1, 0, 0), 0, 0), ((0, 0, 1), 0, -1), ((0, 1, 0), -math.sqrt(2) * math.sin(math.pi / 4) * 2 / math.sqrt(1 + math.cos(math.pi / 4)) / math.sqrt(2), 0)])
def test_the_sky_map_puts_things_where_a_hammer_map_should(lib, way, x, y):
    c = films.Canvas(lib, 960, 540)
    p = films.f32([way]); one = films.f32([[1, 1, 1]])
    c.sky(p, None, one, films.f32([1.0]), 0, 1.0)
    out = c.develop(1.0, 0.0, 1.0).astype(int).sum(2)
    at = np.unravel_index(out.argmax(), out.shape)
    x0, y0, r = c.oval()
    assert at[1] == pytest.approx(x0 + x * r, abs=1.5) and at[0] == pytest.approx(y0 + y * r, abs=1.5)


def test_the_camera_sees_left_as_left(lib):
    c = films.Canvas(lib, 960, 540)
    c.lens(films.f32([[0, 1, 0]]), films.f32([[1, 1, 1]]), films.f32([1]), (-10, 0, 0), (0, 0, 0))
    x, y, depth = c.at((0, 1, 0))
    assert x < 480 and y == pytest.approx(270) and depth == pytest.approx(10)


def test_sizes_are_written_into_the_website():
    import pack
    text = '  { id: "a", title: "A", seconds: 0, mb: { hd: 0, uhd: 0 },\n  { id: "tour-b", title: "B", seconds: 7, mb: { hd: 1, uhd: 2 }, say: "" },'
    got = pack.fill_films(text, {"a": (40, 21, 76), "tour-b": (99, 30, 90)})
    assert 'seconds: 40, mb: { hd: 21, uhd: 76 }' in got and 'seconds: 99, mb: { hd: 30, uhd: 90 }' in got
    assert pack.fill_films(got, {"a": (40, 21, 76)}) == got
    ts = "export const VIDEO_MB: Record<string, number> = {};\nexport const x = 1;"
    assert pack.fill_objects(ts, {"m31": 26, "sim-x": 3}) == 'export const VIDEO_MB: Record<string, number> = { m31: 26, "sim-x": 3 };\nexport const x = 1;'
    assert pack.fill_objects(pack.fill_objects(ts, {"m31": 26}), {"m31": 1}).startswith("export const VIDEO_MB: Record<string, number> = { m31: 1 };")
