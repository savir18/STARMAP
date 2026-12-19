"""The data slices StarMap pulls, one ADQL query each.

Queries only cut on brightness and sky region. Quality rules live in
select.py so they can be tuned without pulling again. The exception is
near50pc, where the parallax cut is the selection itself.

Table and column names follow Gaia DR4 as served on 17 Dec 2026
(checked with `starmap-data probe`). DR4 has no duplicated_source or BP/RP
excess factor; it flags unreliable astrometry and G photometry instead.
"""
from __future__ import annotations

from dataclasses import dataclass

# source_id // 2**35 is the HEALPix level-12 pixel; there are 12 * 4**12 of them.
SOURCE_ID_MAX = 2**35 * 12 * 4**12

GAIA_COLUMNS = (
    "source_id", "ref_epoch", "ra", "dec", "parallax", "parallax_error",
    "parallax_over_error", "pmra", "pmdec", "radial_velocity", "ruwe",
    "phot_g_mean_mag", "phot_bp_mean_mag", "phot_rp_mean_mag", "bp_rp",
    "astrometric_params", "unreliable_astrometry", "unreliable_g_photometry",
)

# DR4 has no Hipparcos best-neighbour table: go through DR3's, then DR3 -> DR4 source ids.
HIP_XMATCH_QUERY = (
    "SELECT n.source_id, h.original_ext_source_id, n.angular_distance "
    "FROM gaiadr3.hipparcos2_best_neighbour AS h "
    "JOIN {release}.dr3_neighbourhood AS n ON n.dr3_source_id = h.source_id "
    "WHERE n.probable_match = 'true'")


@dataclass(frozen=True)
class Slice:
    name: str
    table: str
    columns: tuple[str, ...]
    where: str | None
    chunks: int
    purpose: str
    query: str | None = None  # full ADQL, used instead of table/columns/where


# Anonymous archive jobs stop after 60 s and gaia_source scans cost the same
# whatever the magnitude cut, so whole-sky slices go in small source_id ranges.
def _gaia(name: str, where: str, purpose: str, chunks: int = 48) -> Slice:
    return Slice(name, "{release}.gaia_source", GAIA_COLUMNS, where, chunks, purpose)


SLICES: dict[str, Slice] = {s.name: s for s in [
    _gaia("naked_eye", "phot_g_mean_mag < 6.5", "The sky as seen by eye (~6-9k stars)"),
    _gaia("bright", "phot_g_mean_mag < 8", "Binocular sky; main 2D dataset (~50k)"),
    _gaia("deep", "phot_g_mean_mag < 10", "Deeper sky; Milky Way band (~400k)", chunks=192),
    _gaia("g12", "phot_g_mean_mag < 12", "Everything to G 12 (~3M) for the sky tiles", chunks=384),
    _gaia("g13", "phot_g_mean_mag >= 12 AND phot_g_mean_mag < 13",
          "The band 12 <= G < 13 (~4M) for the deepest sky tiles; added to g12", chunks=384),
    _gaia("pleiades",
          "1 = CONTAINS(POINT('ICRS', ra, dec), CIRCLE('ICRS', 56.75, 24.12, 2.0)) "
          "AND phot_g_mean_mag < 16",
          "Validation: cluster with known shared motion", chunks=1),
    _gaia("near50pc", "parallax > 20 AND parallax_over_error > 10 AND ruwe < 1.4",
          "Stars within 50 pc with good distances; seed for 3D", chunks=192),
    Slice("hipparcos", "public.hipparcos_newreduction", ("*",), None, 1,
          "Hipparcos 2007; fills in stars too bright for Gaia"),
    Slice("gaia_hip_xmatch", "gaiadr3.hipparcos2_best_neighbour", ("*",), None, 1,
          "Official Gaia DR3-Hipparcos cross-match, carried to DR4 source ids",
          query=HIP_XMATCH_QUERY),
]}

STARTER = ("naked_eye", "bright", "pleiades", "hipparcos", "gaia_hip_xmatch")
# What `starmap-data all` pulls: g12 already holds the naked-eye and bright stars.
ALL = ("hipparcos", "gaia_hip_xmatch", "pleiades", "near50pc", "g12")


def build_query(s: Slice, release: str, extra_where: str | None = None,
                count: bool = False) -> str:
    if s.query:
        q = s.query.format(release=release)
        return f"SELECT COUNT(*) AS n FROM ({q}) AS sub" if count else q
    cols = "COUNT(*) AS n" if count else ", ".join(s.columns)
    q = f"SELECT {cols} FROM {s.table.format(release=release)}"
    conds = [c for c in (s.where, extra_where) if c]
    if conds:
        q += " WHERE " + " AND ".join(f"({c})" for c in conds)
    return q


def chunk_ranges(n: int) -> list[tuple[int, int]]:
    edges = [i * SOURCE_ID_MAX // n for i in range(n + 1)]
    return [(edges[i] if i == 0 else edges[i] + 1, edges[i + 1]) for i in range(n)]
