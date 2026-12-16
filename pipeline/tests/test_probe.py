import pandas as pd

from starmap_data.probe import REQUIRED_GAIA_COLUMNS, probe_schema


class FakeTap:
    def __init__(self, rows):
        self.rows = rows
        self.queries = []

    def sync(self, adql):
        self.queries.append(adql)
        return pd.DataFrame(self.rows, columns=["table_name", "column_name"])


def test_probe_reports_missing_columns():
    cols = [c for c in REQUIRED_GAIA_COLUMNS if c != "phot_bp_rp_excess_factor"]
    rows = [("gaiadr4.gaia_source", c) for c in cols]
    report = probe_schema(FakeTap(rows), "gaiadr4")
    assert report.missing["gaiadr4.gaia_source"] == ["phot_bp_rp_excess_factor"]


def test_probe_lists_absent_table_as_missing():
    rows = [("gaiadr4.gaia_source", c) for c in REQUIRED_GAIA_COLUMNS]
    report = probe_schema(FakeTap(rows), "gaiadr4")
    assert "gaiadr4.hipparcos2_best_neighbour" in report.missing
    assert report.tables["gaiadr4.gaia_source"]


class EpochTap(FakeTap):
    def sync(self, adql):
        if "ref_epoch" in adql and "TOP 1" in adql:
            return pd.DataFrame({"ref_epoch": [2017.5]})
        return super().sync(adql)


def test_probe_reads_ref_epoch_when_available():
    rows = [("gaiadr4.gaia_source", c) for c in REQUIRED_GAIA_COLUMNS]
    assert probe_schema(EpochTap(rows), "gaiadr4").ref_epoch == 2017.5
