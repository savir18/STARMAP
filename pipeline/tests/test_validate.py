import numpy as np
import pandas as pd

from starmap_data.validate import REFERENCE_STARS, galactic_latitude, galactic_to_equatorial, validate


def bright_stars(shift_deg=0.0, g_offset=0.0):
    rows = [dict(ra=r.ra + shift_deg, dec=r.dec, phot_g_mean_mag=r.g + g_offset,
                 pmra=0.0, pmdec=0.0, phot_src="gaia") for r in REFERENCE_STARS]
    return pd.DataFrame(rows)


def galaxy_like(n_plane=300, n_high=100, seed=1):
    """Stars crowded on the galactic plane, sparse at high latitude."""
    rng = np.random.default_rng(seed)
    l = rng.uniform(0, 360, n_plane + n_high)
    b = np.concatenate([rng.uniform(-5, 5, n_plane), rng.uniform(40, 80, n_high)])
    ra, dec = galactic_to_equatorial(l, b)
    df = pd.DataFrame({"ra": ra, "dec": dec})
    df["phot_g_mean_mag"], df["pmra"], df["pmdec"], df["phot_src"] = 7.0, 0.0, 0.0, "gaia"
    return df


def pleiades(pm=(20.0, -45.5)):
    return pd.DataFrame({"parallax": [7.3] * 20 + [1.0] * 5,
                         "pmra": [pm[0]] * 20 + [0.0] * 5, "pmdec": [pm[1]] * 20 + [0.0] * 5})


def checks(sky, ple):
    return {c.name: c for c in validate(sky, ple, ref_epoch=2000.0)}


def test_galactic_round_trip():
    ra, dec = galactic_to_equatorial(np.array([0.0, 120.0]), np.array([0.0, 45.0]))
    assert np.allclose(galactic_latitude(ra, dec), [0.0, 45.0], atol=1e-6)


def test_galactic_latitude_of_poles():
    assert abs(galactic_latitude(np.array([192.85948]), np.array([27.12825]))[0] - 90) < 1e-3
    assert abs(galactic_latitude(np.array([266.405]), np.array([-28.936]))[0]) < 0.05


def test_all_pass_on_good_data():
    sky = pd.concat([galaxy_like(), bright_stars()], ignore_index=True)
    result = checks(sky, pleiades())
    assert all(c.passed for c in result.values()), [str(c) for c in result.values()]


def test_pleiades_fails_on_wrong_motion():
    sky = pd.concat([galaxy_like(), bright_stars()], ignore_index=True)
    assert not checks(sky, pleiades(pm=(5.0, -10.0)))["Pleiades proper motion"].passed


def test_missing_sirius_fails():
    sky = pd.concat([galaxy_like(), bright_stars().iloc[1:]], ignore_index=True)
    assert not checks(sky, pleiades())["Sirius present"].passed


def test_wrong_magnitude_fails():
    sky = pd.concat([galaxy_like(), bright_stars(g_offset=1.0)], ignore_index=True)
    assert not checks(sky, pleiades())["Vega present"].passed


def test_flat_sky_fails_plane_check():
    sky = pd.concat([galaxy_like(n_plane=10, n_high=300), bright_stars()], ignore_index=True)
    assert not checks(sky, pleiades())["Galactic plane denser"].passed


def test_nan_positions_fail():
    sky = pd.concat([galaxy_like(), bright_stars()], ignore_index=True)
    sky.loc[0, "ra"] = np.nan
    assert not checks(sky, pleiades())["No missing positions or magnitudes"].passed


def test_position_propagated_to_j2000():
    # A star listed at J2017.5 that moved 1000 mas/yr in Dec must be found at its J2000 spot.
    sky = pd.concat([galaxy_like(), bright_stars()], ignore_index=True)
    i = sky.index[-1]  # last reference star
    sky.loc[i, "pmdec"] = 1000.0
    sky.loc[i, "dec"] += 1000.0 * 17.5 / 3.6e6
    result = {c.name: c for c in validate(sky, pleiades(), ref_epoch=2017.5)}
    assert result[f"{REFERENCE_STARS[-1].name} present"].passed
