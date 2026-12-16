"""Check which tables and columns the live archive really has."""
from __future__ import annotations

from dataclasses import dataclass, field

REQUIRED_GAIA_COLUMNS = [
    "source_id", "ref_epoch", "ra", "dec", "parallax", "parallax_error",
    "parallax_over_error", "pmra", "pmdec", "radial_velocity", "ruwe",
    "phot_g_mean_mag", "phot_bp_mean_mag", "phot_rp_mean_mag", "bp_rp",
    "astrometric_params_solved", "duplicated_source", "phot_bp_rp_excess_factor",
]


def tables_to_check(release: str) -> list[str]:
    return [
        f"{release}.gaia_source",
        f"{release}.gaia_source_lite",
        f"{release}.all_source_match",
        f"{release}.hipparcos2_best_neighbour",
        "public.hipparcos_newreduction",
    ]


@dataclass
class SchemaReport:
    release: str
    tables: dict[str, list[str]] = field(default_factory=dict)
    missing: dict[str, list[str]] = field(default_factory=dict)
    ref_epoch: float | None = None

    def __str__(self) -> str:
        lines = [f"Schema report for {self.release}"]
        for t, cols in self.tables.items():
            lines.append(f"  found   {t} ({len(cols)} columns)")
        for t, cols in self.missing.items():
            what = "whole table" if t not in self.tables else ", ".join(cols)
            lines.append(f"  MISSING {t}: {what}")
        return "\n".join(lines)


def probe_schema(tap, release: str) -> SchemaReport:
    names = tables_to_check(release)
    quoted = ", ".join(f"'{n}'" for n in names)
    df = tap.sync(
        "SELECT table_name, column_name FROM TAP_SCHEMA.columns "
        f"WHERE table_name IN ({quoted})")
    report = SchemaReport(release=release)
    for name in names:
        cols = df.loc[df.table_name == name, "column_name"].tolist()
        if not cols:
            report.missing[name] = []
            continue
        report.tables[name] = cols
        if name == f"{release}.gaia_source":
            gaps = [c for c in REQUIRED_GAIA_COLUMNS if c not in cols]
            if gaps:
                report.missing[name] = gaps
            if "ref_epoch" in cols:
                epoch = tap.sync(f"SELECT TOP 1 ref_epoch FROM {name}")
                if "ref_epoch" in epoch.columns and len(epoch):
                    report.ref_epoch = float(epoch.ref_epoch.iloc[0])
    return report
