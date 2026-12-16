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
