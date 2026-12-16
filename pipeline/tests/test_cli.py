import json

import pandas as pd

from starmap_data import cli
from starmap_data.probe import REQUIRED_GAIA_COLUMNS


class FakeTap:
    def sync(self, adql):
        if "TOP 1" in adql:
            return pd.DataFrame({"ref_epoch": [2017.5]})
        return pd.DataFrame([("gaiadr4.gaia_source", c) for c in REQUIRED_GAIA_COLUMNS],
                            columns=["table_name", "column_name"])


def test_probe_command_writes_json(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(cli, "make_tap", lambda url: FakeTap())
    rc = cli.main(["--data-dir", str(tmp_path), "probe", "--release", "gaiadr4"])
    out = json.loads((tmp_path / "schema_gaiadr4.json").read_text())
    assert rc == 0
    assert out["ref_epoch"] == 2017.5
    assert "Schema report for gaiadr4" in capsys.readouterr().out


class CountTap:
    def __init__(self):
        self.queries = []

    def sync(self, adql):
        self.queries.append(adql)
        return pd.DataFrame({"n": [51234]})

    def run_async(self, adql):
        self.queries.append(adql)
        return pd.DataFrame({"source_id": [1, 2]})


def test_count_command(monkeypatch, capsys, tmp_path):
    tap = CountTap()
    monkeypatch.setattr(cli, "make_tap", lambda url: tap)
    assert cli.main(["--data-dir", str(tmp_path), "count", "bright"]) == 0
    assert "51,234" in capsys.readouterr().out
    assert "gaiadr4.gaia_source" in tap.queries[0]


def test_starter_pulls_all_starter_slices(monkeypatch, tmp_path):
    tap = CountTap()
    monkeypatch.setattr(cli, "make_tap", lambda url: tap)
    assert cli.main(["--data-dir", str(tmp_path), "starter", "--release", "gaiadr3"]) == 0
    for name in ("naked_eye", "bright", "pleiades", "hipparcos", "gaia_hip_xmatch"):
        assert (tmp_path / f"{name}_gaiadr3.parquet").exists()


def test_unknown_slice_is_an_error(monkeypatch, capsys, tmp_path):
    monkeypatch.setattr(cli, "make_tap", lambda url: CountTap())
    assert cli.main(["--data-dir", str(tmp_path), "pull", "nope"]) == 2
    assert "unknown slice" in capsys.readouterr().err
