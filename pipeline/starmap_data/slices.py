"""The data slices StarMap pulls, one ADQL query each.

Queries only cut on brightness and sky region. Quality rules live in
select.py so they can be tuned without pulling again. The exception is
near50pc, where the parallax cut is the selection itself.

Table and column names follow Gaia DR3. Confirm them for DR4 with
`starmap-data probe` before the first real pull.
"""
from __future__ import annotations

from dataclasses import dataclass

# source_id // 2**35 is the HEALPix level-12 pixel; there are 12 * 4**12 of them.
SOURCE_ID_MAX = 2**35 * 12 * 4**12

GAIA_COLUMNS = (
    "source_id", "ref_epoch", "ra", "dec", "parallax", "parallax_error",
    "parallax_over_error", "pmra", "pmdec", "radial_velocity", "ruwe",
    "phot_g_mean_mag", "phot_bp_mean_mag", "phot_rp_mean_mag", "bp_rp",
    "astrometric_params_solved", "duplicated_source", "phot_bp_rp_excess_factor",
)


@dataclass(frozen=True)
class Slice:
    name: str
    table: str
    columns: tuple[str, ...]
    where: str | None
    chunks: int
    purpose: str


def _gaia(name: str, where: str, purpose: str, chunks: int = 1) -> Slice:
    return Slice(name, "{release}.gaia_source", GAIA_COLUMNS, where, chunks, purpose)


SLICES: dict[str, Slice] = {s.name: s for s in [
    _gaia("naked_eye", "phot_g_mean_mag < 6.5", "The sky as seen by eye (~6-9k stars)"),
    _gaia("bright", "phot_g_mean_mag < 8", "Binocular sky; main 2D dataset (~50k)"),
    _gaia("deep", "phot_g_mean_mag < 10", "Deeper sky; Milky Way band (~400k)", chunks=8),
    _gaia("g12", "phot_g_mean_mag < 12", "Everything to G 12 (~3M) for the sky tiles", chunks=96),
    _gaia("pleiades",
          "1 = CONTAINS(POINT('ICRS', ra, dec), CIRCLE('ICRS', 56.75, 24.12, 2.0)) "
          "AND phot_g_mean_mag < 16",
          "Validation: cluster with known shared motion"),
    _gaia("near50pc", "parallax > 20 AND parallax_over_error > 10 AND ruwe < 1.4",
          "Stars within 50 pc with good distances; seed for 3D"),
    Slice("hipparcos", "public.hipparcos_newreduction", ("*",), None, 1,
          "Hipparcos 2007; fills in stars too bright for Gaia"),
    Slice("gaia_hip_xmatch", "{release}.hipparcos2_best_neighbour", ("*",), None, 1,
          "Official Gaia-Hipparcos cross-match"),
]}

STARTER = ("naked_eye", "bright", "pleiades", "hipparcos", "gaia_hip_xmatch")


def build_query(s: Slice, release: str, extra_where: str | None = None,
                count: bool = False) -> str:
    cols = "COUNT(*) AS n" if count else ", ".join(s.columns)
    q = f"SELECT {cols} FROM {s.table.format(release=release)}"
    conds = [c for c in (s.where, extra_where) if c]
    if conds:
        q += " WHERE " + " AND ".join(f"({c})" for c in conds)
    return q


def chunk_ranges(n: int) -> list[tuple[int, int]]:
    edges = [i * SOURCE_ID_MAX // n for i in range(n + 1)]
    return [(edges[i] if i == 0 else edges[i] + 1, edges[i + 1]) for i in range(n)]
