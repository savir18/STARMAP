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


def write_pulled(tmp_path, release="gaiadr4", with_epoch=True):
    g = pd.DataFrame({
        "source_id": [10, 11, 12], "ra": [1.0, 2.0, 3.0], "dec": [0.0, 1.0, 2.0],
        "phot_g_mean_mag": [2.0, 6.0, 7.5], "bp_rp": [0.5, 0.8, 1.0],
        "phot_bp_rp_excess_factor": [1.2, 1.2, 1.25], "duplicated_source": [False, False, True],
        "parallax": [100.0, 5.0, 1.0], "parallax_over_error": [100, 20, 5],
        "pmra": [0.0, 0.0, 0.0], "pmdec": [0.0, 0.0, 0.0], "radial_velocity": [None, 1.0, None],
    })
    if with_epoch:
        g["ref_epoch"] = 2017.5
    g.to_parquet(tmp_path / f"bright_{release}.parquet")
    pd.DataFrame({"hip": [1, 2], "ra": [1.0, 90.0], "dec": [0.0, 10.0], "hp_mag": [0.5, 3.0],
                  "b_v": [0.0, 1.0], "pm_ra": [0.0, 0.0], "pm_de": [0.0, 0.0], "plx": [100.0, 10.0]}
                 ).to_parquet(tmp_path / f"hipparcos_{release}.parquet")
    pd.DataFrame({"source_id": [10], "original_ext_source_id": [1]}
                 ).to_parquet(tmp_path / f"gaia_hip_xmatch_{release}.parquet")


def test_export_command(tmp_path, capsys):
    write_pulled(tmp_path)
    out = tmp_path / "web"
    assert cli.main(["--data-dir", str(tmp_path), "export", "--out", str(out)]) == 0
    m = json.loads((out / "manifest.json").read_text())
    text = capsys.readouterr().out
    assert m["ref_epoch"] == 2017.5
    assert m["bands"][-1]["count"] == 3  # 2 Gaia kept + 1 Hipparcos-only
    assert "not a duplicated source" in text and "Hipparcos-only stars added" in text
    assert json.loads((out / "milkyway.json").read_text())["width"] == 360


def test_export_falls_back_to_release_epoch(tmp_path):
    write_pulled(tmp_path, "gaiadr3", with_epoch=False)
    out = tmp_path / "web"
    cli.main(["--data-dir", str(tmp_path), "export", "--release", "gaiadr3", "--out", str(out)])
    assert json.loads((out / "manifest.json").read_text())["ref_epoch"] == 2016.0


def test_export_without_pull_explains(tmp_path, capsys):
    assert cli.main(["--data-dir", str(tmp_path), "export"]) == 2
    assert "starmap-data starter" in capsys.readouterr().err


def test_validate_command_fails_on_toy_data(tmp_path, capsys):
    write_pulled(tmp_path)
    pd.DataFrame({"parallax": [7.3], "pmra": [20.0], "pmdec": [-45.5]}
                 ).to_parquet(tmp_path / "pleiades_gaiadr4.parquet")
    rc = cli.main(["--data-dir", str(tmp_path), "validate"])
    text = capsys.readouterr().out
    assert rc == 1  # toy data has no Sirius
    assert "[PASS] Pleiades proper motion" in text and "[FAIL] Sirius present" in text


def test_validate_needs_pleiades(tmp_path, capsys):
    write_pulled(tmp_path)
    assert cli.main(["--data-dir", str(tmp_path), "validate"]) == 2
    assert "pleiades" in capsys.readouterr().err


def test_preview_command(tmp_path):
    from test_preview import HYG
    HYG.to_csv(tmp_path / "hyg.csv", index=False)
    out = tmp_path / "web"
    assert cli.main(["preview", "--hyg", str(tmp_path / "hyg.csv"), "--out", str(out)]) == 0
    m = json.loads((out / "manifest.json").read_text())
    assert m["release"] == "hyg-preview" and m["ref_epoch"] == 2000.0
    assert json.loads((out / "names.json").read_text())[0]["name"] == "Sirius"
    assert (out / "milkyway.json").exists()
    assert json.loads((out / "near.json").read_text())["hip"] == [32349]


def test_package_command_makes_an_archive(tmp_path, capsys):
    import tarfile
    site = tmp_path / "site"
    (site / "tiles" / "L1").mkdir(parents=True)
    (site / "manifest.json").write_text('{"release": "gaiadr4"}')
    (site / "tiles" / "L1" / "0-0.bin").write_bytes(b"\0" * 10)
    rc = cli.main(["--data-dir", str(tmp_path), "package", "--out", str(site)])
    archive = tmp_path / "starmap-data.tar.gz"
    assert rc == 0 and archive.exists()
    with tarfile.open(archive) as t:
        assert sorted(t.getnames()) == ["manifest.json", "tiles", "tiles/L1", "tiles/L1/0-0.bin"]
    assert "gh release" in capsys.readouterr().out


def test_package_refuses_preview_data(tmp_path, capsys):
    site = tmp_path / "site"
    site.mkdir()
    (site / "manifest.json").write_text('{"release": "hyg-preview"}')
    assert cli.main(["--data-dir", str(tmp_path), "package", "--out", str(site)]) == 2
    assert "preview" in capsys.readouterr().err
