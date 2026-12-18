import json

import numpy as np
import pandas as pd

from starmap_data import cli
from starmap_data.probe import REQUIRED_GAIA_COLUMNS
from starmap_data.validate import REFERENCE_STARS, galactic_to_equatorial


def gaia_frame():
    rng = np.random.default_rng(3)
    l = rng.uniform(0, 360, 600)
    b = np.concatenate([rng.normal(0, 4, 450), rng.uniform(-80, 80, 150)])
    ra, dec = galactic_to_equatorial(l, b)
    df = pd.DataFrame({"source_id": np.arange(1, 601) * 1000, "ra": ra, "dec": dec,
                       "phot_g_mean_mag": rng.uniform(4, 7.9, 600)})
    refs = pd.DataFrame({"source_id": [9e9, 9e9 + 1, 9e9 + 2, 9e9 + 3], "ra": [r.ra for r in REFERENCE_STARS],
                         "dec": [r.dec for r in REFERENCE_STARS], "phot_g_mean_mag": [r.g for r in REFERENCE_STARS]})
    df = pd.concat([df, refs], ignore_index=True)
    df["source_id"] = df["source_id"].astype("int64")
    for c, v in {"ref_epoch": 2017.5, "bp_rp": 0.8, "unreliable_g_photometry": False, "unreliable_astrometry": False,
                 "parallax": 5.0, "parallax_over_error": 20.0, "pmra": 0.0, "pmdec": 0.0, "radial_velocity": np.nan,
                 "ruwe": 1.0, "astrometric_params": 95}.items():
        df[c] = v
    return df


class FakeArchive:
    """Answers the queries `starmap-data all` makes, by table and slice."""
    def __init__(self, missing_column=None):
        self.missing = missing_column

    def sync(self, adql):
        if "TAP_SCHEMA" in adql:
            cols = [c for c in REQUIRED_GAIA_COLUMNS if c != self.missing]
            return pd.DataFrame([("gaiadr4.gaia_source", c) for c in cols] +
                                [("gaiadr4.dr3_neighbourhood", "source_id"), ("gaiadr3.hipparcos2_best_neighbour", "source_id"),
                                 ("public.hipparcos_newreduction", "hip")], columns=["table_name", "column_name"])
        if "TOP 1" in adql:
            return pd.DataFrame({"ref_epoch": [2017.5]})
        return pd.DataFrame({"n": [604]})

    def run_async(self, adql):
        if "hipparcos_newreduction" in adql:
            return pd.DataFrame({"hip": [1], "ra": [10.0], "dec": [10.0], "hp_mag": [6.0], "b_v": [0.5],
                                 "pm_ra": [0.0], "pm_de": [0.0], "plx": [5.0]})
        if "best_neighbour" in adql:
            return pd.DataFrame({"source_id": [1000], "original_ext_source_id": [1]})
        if "CIRCLE" in adql:  # Pleiades
            return pd.DataFrame({"source_id": [1, 2, 3], "ra": [56.7] * 3, "dec": [24.1] * 3,
                                 "phot_g_mean_mag": [8.0] * 3, "parallax": [7.4] * 3,
                                 "pmra": [20.0] * 3, "pmdec": [-45.5] * 3})
        if "parallax > 20" in adql:
            f = gaia_frame().head(5).copy()
            f["parallax"] = 50.0
            return f
        if "BETWEEN" in adql and "BETWEEN 0 AND" not in adql:
            return gaia_frame().iloc[0:0]
        return gaia_frame()


def test_all_runs_every_step_and_writes_a_report(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(cli, "make_tap", lambda url: FakeArchive())
    out = tmp_path / "web"
    rc = cli.main(["--data-dir", str(tmp_path), "all", "--out", str(out)])
    report = (tmp_path / "run-report-gaiadr4.txt").read_text()
    assert rc == 0, capsys.readouterr().out
    assert (out / "manifest.json").exists() and (out / "near.json").exists()
    assert "Schema report for gaiadr4" in report
    assert "[PASS] Pleiades proper motion" in report
    assert "Send this file" in report


def test_all_stops_early_when_a_column_is_missing(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(cli, "make_tap", lambda url: FakeArchive(missing_column="bp_rp"))
    rc = cli.main(["--data-dir", str(tmp_path), "all", "--out", str(tmp_path / "web")])
    assert rc == 3
    assert "bp_rp" in (tmp_path / "run-report-gaiadr4.txt").read_text()
    assert not (tmp_path / "web" / "manifest.json").exists()
