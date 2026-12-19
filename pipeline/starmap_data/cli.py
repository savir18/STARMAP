"""`starmap-data` command line."""
from __future__ import annotations

import argparse
import json
from dataclasses import asdict
from pathlib import Path

import sys

import pandas as pd

from .density import density_json
from .near import near_json
from .select import select_3d
from .export import export_bands, export_tiles
from .hipparcos import add_hipparcos_neighbours, merge_hipparcos
from .probe import probe_schema
from .select import select_sky
from .validate import validate
from .pull import pull_slice
from .slices import ALL, SLICES, STARTER, build_query
from .tap import TAP_URL, TapClient


def make_tap(url: str) -> TapClient:
    return TapClient(url)


def cmd_probe(args) -> int:
    report = probe_schema(make_tap(args.tap_url), args.release)
    print(report)
    args.data_dir.mkdir(parents=True, exist_ok=True)
    (args.data_dir / f"schema_{args.release}.json").write_text(json.dumps(asdict(report), indent=2))
    return 0


def _check_names(names) -> bool:
    bad = [n for n in names if n not in SLICES]
    if bad:
        print(f"unknown slice: {', '.join(bad)} (see `starmap-data list`)", file=sys.stderr)
    return not bad


def cmd_list(args) -> int:
    for name, s in SLICES.items():
        mark = "*" if name in STARTER else " "
        print(f"{mark} {name:<16} {s.purpose}")
    print("\n* = pulled by `starter`")
    return 0


def cmd_count(args) -> int:
    if not _check_names(args.slices):
        return 2
    tap = make_tap(args.tap_url)
    for name in args.slices:
        n = int(tap.sync(build_query(SLICES[name], args.release, count=True)).n.iloc[0])
        print(f"{name:<16} {n:>12,} rows in {args.release}")
    return 0


def _pull(names, args) -> int:
    if not _check_names(names):
        return 2
    tap = make_tap(args.tap_url)
    for name in names:
        pull_slice(SLICES[name], args.release, args.data_dir, tap, workers=getattr(args, "workers", 1))
    return 0


def cmd_pull(args) -> int:
    return _pull(args.slices, args)


def cmd_starter(args) -> int:
    return _pull(STARTER, args)


RELEASE_EPOCH = {"gaiadr3": 2016.0, "gaiadr4": 2017.5}
SKY_SOURCES = ("g12", "deep", "bright", "naked_eye")  # deepest pulled slice wins


def _build_sky(args):
    """Selected Gaia + Hipparcos frame from pulled slices, or None with a message."""
    d, rel = args.data_dir, args.release
    sky = next((d / f"{n}_{rel}.parquet" for n in SKY_SOURCES
                if (d / f"{n}_{rel}.parquet").exists()), None)
    needed = [d / f"hipparcos_{rel}.parquet", d / f"gaia_hip_xmatch_{rel}.parquet"]
    if sky is None or not all(p.exists() for p in needed):
        print(f"no pulled data for {rel} in {d}. Run `starmap-data starter --release {rel}` first.",
              file=sys.stderr)
        return None
    gaia = pd.read_parquet(sky)
    deeper = d / f"g13_{rel}.parquet"  # the 12 <= G < 13 band, pulled on its own
    if sky.name.startswith("g12_") and deeper.exists():
        extra = pd.read_parquet(deeper)
        print(f"Adding {deeper.name}: {len(extra):,} stars with 12 <= G < 13")
        gaia = pd.concat([gaia, extra[gaia.columns]], ignore_index=True).drop_duplicates("source_id", ignore_index=True)
    epoch = float(gaia["ref_epoch"].dropna().iloc[0]) if "ref_epoch" in gaia and \
        gaia["ref_epoch"].notna().any() else RELEASE_EPOCH.get(rel, 2017.5)
    print(f"Sky source: {sky.name}  (reference epoch J{epoch})")
    selected, rep = select_sky(gaia)
    merged, rep2 = merge_hipparcos(selected, pd.read_parquet(needed[0]),
                                   pd.read_parquet(needed[1]), ref_epoch=epoch)
    print(rep)
    print(rep2)
    return merged, epoch


def _write_milkyway(df, out) -> None:
    """Density glow from every star the site can show (deepest band)."""
    stars = df[df["phot_g_mean_mag"] < 12]
    Path(out).mkdir(parents=True, exist_ok=True)
    (Path(out) / "milkyway.json").write_text(json.dumps(density_json(stars["ra"].to_numpy(), stars["dec"].to_numpy())))


GAIA_ATTRIBUTION = """# Star data

Star positions, motions, parallaxes and photometry: ESA Gaia ({release}), processed by
the Gaia Data Processing and Analysis Consortium (DPAC). This work has made use of data
from the European Space Agency (ESA) mission Gaia (https://www.cosmos.esa.int/gaia).

Stars too bright for Gaia: Hipparcos, the new reduction (van Leeuwen 2007).
Gaia-Hipparcos identification: Gaia DR3 hipparcos2_best_neighbour, carried to DR4
through dr3_neighbourhood, plus a position-and-brightness match for the rest.
"""


def cmd_export(args) -> int:
    built = _build_sky(args)
    if built is None:
        return 2
    merged, epoch = built
    m = export_bands(merged, args.out, args.release, epoch, bands=(6.5, 8.0))
    tiles = export_tiles(merged, args.out, args.release, epoch)
    for lvl in tiles["levels"]:
        print(f"  tiles L{lvl['level']} (G {lvl['gmin']:g}-{lvl['gmax']:g}): {lvl['stars']:,} stars in {len(lvl['tiles'])} tiles")
    _write_milkyway(merged, args.out)
    near_src = args.data_dir / f"near50pc_{args.release}.parquet"
    near = select_3d(pd.read_parquet(near_src))[0] if near_src.exists() else merged
    hip_src = args.data_dir / f"hipparcos_{args.release}.parquet"
    if near_src.exists() and hip_src.exists():
        before = len(near)
        near = add_hipparcos_neighbours(near, pd.read_parquet(hip_src), merged, ref_epoch=epoch)
        print(f"  3D: {before:,} Gaia stars within 50 pc + {len(near) - before:,} from Hipparcos")
    (Path(args.out) / "near.json").write_text(json.dumps(near_json(near), separators=(",", ":")))
    (Path(args.out) / "ATTRIBUTION.md").write_text(GAIA_ATTRIBUTION.format(release=args.release))
    for b in m["bands"]:
        print(f"  {b['file']:<18} {b['count']:>9,} stars {b['bytes'] / 1e6:8.2f} MB")
    return 0


def cmd_validate(args) -> int:
    ple = args.data_dir / f"pleiades_{args.release}.parquet"
    if not ple.exists():
        print(f"missing {ple.name}: run `starmap-data pull pleiades --release {args.release}`",
              file=sys.stderr)
        return 2
    built = _build_sky(args)
    if built is None:
        return 2
    merged, epoch = built
    results = validate(merged, pd.read_parquet(ple), ref_epoch=epoch)
    print()
    for c in results:
        print(c)
    return 0 if all(c.passed for c in results) else 1


def cmd_preview(args) -> int:
    from .preview import HYG_EPOCH, build_names, hyg_to_frame
    hyg = pd.read_csv(args.hyg, low_memory=False)
    frame = hyg_to_frame(hyg)
    m = export_bands(frame, args.out, "hyg-preview", HYG_EPOCH, bands=(6.5, 8.0))
    export_tiles(frame, args.out, "hyg-preview", HYG_EPOCH)
    _write_milkyway(frame, args.out)
    (Path(args.out) / "near.json").write_text(json.dumps(near_json(frame), separators=(",", ":")))
    (Path(args.out) / "names.json").write_text(json.dumps(build_names(hyg)))
    for b in m["bands"]:
        print(f"  {b['file']:<18} {b['count']:>9,} stars {b['bytes'] / 1e6:8.2f} MB")
    return 0


def cmd_constellations(args) -> int:
    from .constellations import convert
    src = Path(args.src)
    out = convert(json.loads((src / "constellations.lines.json").read_text()),
                  json.loads((src / "constellations.json").read_text()))
    Path(args.out).mkdir(parents=True, exist_ok=True)
    (Path(args.out) / "constellations.json").write_text(json.dumps(out, separators=(",", ":")))
    print(f"  {len(out['constellations'])} constellation figures written")
    messier = src / "messier.json"
    if messier.exists():
        from .constellations import convert_messier
        m = convert_messier(json.loads(messier.read_text()))
        (Path(args.out) / "messier.json").write_text(json.dumps(m, separators=(",", ":")))
        print(f"  {len(m['objects'])} Messier objects written")
        dsos, dnames = src / "dsos.14.json", src / "dsonames.json"
        if dsos.exists():
            from .constellations import convert_deepsky
            d = convert_deepsky(json.loads(dsos.read_text()),
                                json.loads(dnames.read_text()) if dnames.exists() else {},
                                {o["ngc"] for o in m["objects"] if o.get("ngc")})
            (Path(args.out) / "deepsky.json").write_text(json.dumps(d, separators=(",", ":"), ensure_ascii=False))
            print(f"  {len(d['objects'])} more deep-sky objects written (searchable)")
    return 0


def cmd_package(args) -> int:
    """Pack the exported site data for the GitHub "data" release the website build downloads."""
    import tarfile
    out = Path(args.out)
    try:
        release = json.loads((out / "manifest.json").read_text()).get("release", "")
    except (OSError, ValueError):
        print(f"no exported data in {out}: run `starmap-data all` first", file=sys.stderr)
        return 2
    if not str(release).startswith("gaia"):
        print(f"{out} holds {release or 'unknown'} preview data, not Gaia: run `starmap-data all` first", file=sys.stderr)
        return 2
    archive = Path(args.data_dir) / "starmap-data.tar.gz"
    archive.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(archive, "w:gz") as tar:
        for p in sorted(out.rglob("*")):
            tar.add(p, arcname=str(p.relative_to(out)), recursive=False)
    size = archive.stat().st_size / 1e6
    print(f"Packed {release} star data: {archive} ({size:.0f} MB)")
    print("Upload it so the website build picks it up (needs the GitHub CLI, `gh auth login` once):")
    print(f"  gh release create data {archive} --title \"Star data\" --notes \"{release}\"   # first time")
    print(f"  gh release upload data {archive} --clobber                                  # later updates")
    return 0


class _Tee:
    """Write to the console and keep a copy for the run report."""
    def __init__(self, stream):
        self.stream, self.parts = stream, []

    def write(self, text):
        self.parts.append(text)
        return self.stream.write(text)

    def flush(self):
        self.stream.flush()


def cmd_all(args) -> int:
    """Probe, pull, export and validate in one go, and write a report to send back."""
    import contextlib
    tee = _Tee(sys.stdout)
    report_path = args.data_dir / f"run-report-{args.release}.txt"
    rc = 0
    with contextlib.redirect_stdout(tee):
        print(f"StarMap data run for {args.release}\n")
        print("== 1. Checking the archive's tables and columns")
        report = probe_schema(make_tap(args.tap_url), args.release)
        print(report)
        needed = [f"{args.release}.gaia_source", "public.hipparcos_newreduction",
                  f"{args.release}.dr3_neighbourhood", "gaiadr3.hipparcos2_best_neighbour"]
        blocking = {t: c for t, c in report.missing.items() if t in needed}
        if blocking:
            print("\nStopped: these tables or columns are not where StarMap expects them:")
            for t, cols in blocking.items():
                print(f"  {t}: {', '.join(cols) if cols else 'table not found'}")
            rc = 3
        else:
            print("\n== 2. Pulling the data (finished chunks are skipped on a re-run)")
            rc = _pull(list(ALL), args)
            if rc == 0:
                print("\n== 3. Applying quality rules and writing the website's files")
                rc = cmd_export(args)
            if rc == 0:
                print("\n== 4. Checking the data against known stars")
                rc = cmd_validate(args)
        if rc == 0:
            print("\nTo put this data on the website: starmap-data package (then the gh command it prints).")
        print("\nSend this file back so the website can switch to Gaia data:" if rc in (0, 1, 3) else "")
        print(f"  {report_path.resolve()}")
    args.data_dir.mkdir(parents=True, exist_ok=True)
    report_path.write_text("".join(tee.parts))
    return rc


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="starmap-data", description="StarMap data pipeline")
    p.add_argument("--data-dir", type=Path, default=Path("data"))
    p.add_argument("--tap-url", default=TAP_URL)
    sub = p.add_subparsers(dest="command", required=True)
    pr = sub.add_parser("probe", help="check DR4 tables and columns on the live archive")
    pr.add_argument("--release", default="gaiadr4")
    pr.set_defaults(func=cmd_probe)
    sub.add_parser("list", help="show the available slices").set_defaults(func=cmd_list)
    for name, func, helptext in [("count", cmd_count, "exact row counts before pulling"),
                                 ("pull", cmd_pull, "pull named slices")]:
        c = sub.add_parser(name, help=helptext)
        c.add_argument("slices", nargs="+")
        c.add_argument("--release", default="gaiadr4")
        c.add_argument("--workers", type=int, default=1, help="archive jobs to run at once (pull only)")
        c.set_defaults(func=func)
    st = sub.add_parser("starter", help="pull the starter set")
    st.add_argument("--release", default="gaiadr4")
    st.set_defaults(func=cmd_starter)
    ex = sub.add_parser("export", help="apply quality rules and write the website's star files")
    ex.add_argument("--release", default="gaiadr4")
    ex.add_argument("--out", type=Path, default=Path("../web/public/data"))
    ex.set_defaults(func=cmd_export)
    va = sub.add_parser("validate", help="check real data against known stars and the Pleiades")
    va.add_argument("--release", default="gaiadr4")
    va.set_defaults(func=cmd_validate)
    pk = sub.add_parser("package", help="pack exported Gaia data for the website's GitHub release")
    pk.add_argument("--out", type=Path, default=Path("../web/public/data"))
    pk.set_defaults(func=cmd_package)
    al = sub.add_parser("all", help="probe, pull, export and validate in one go (writes a report to send back)")
    al.add_argument("--release", default="gaiadr4")
    al.add_argument("--out", type=Path, default=Path("../web/public/data"))
    al.set_defaults(func=cmd_all)
    pv = sub.add_parser("preview", help="build preview data from the HYG catalogue (not Gaia)")
    pv.add_argument("--hyg", type=Path, required=True)
    pv.add_argument("--out", type=Path, default=Path("../web/public/data"))
    pv.set_defaults(func=cmd_preview)
    co = sub.add_parser("constellations", help="convert d3-celestial constellation lines")
    co.add_argument("--src", type=Path, required=True, help="d3-celestial data/ folder")
    co.add_argument("--out", type=Path, default=Path("../web/public/data"))
    co.set_defaults(func=cmd_constellations)
    xt = sub.add_parser("extras", help="Gaia black holes, planet candidates, bright-star properties, Hyades")
    xt.add_argument("--release", default="gaiadr4")
    xt.add_argument("--props-mag", type=float, default=6.5)
    xt.add_argument("--out", type=Path, default=Path("../web/public/models"))
    xt.set_defaults(func=cmd_extras)
    cl = sub.add_parser("clusters", help="write 3D member stars of the Pleiades for the object viewer")
    cl.add_argument("--release", default="gaiadr4")
    cl.add_argument("--out", type=Path, default=Path("../web/public/models"))
    cl.set_defaults(func=cmd_clusters)
    return p


def cmd_clusters(args) -> int:
    from .clusters import cluster_json, cluster_members
    src = args.data_dir / f"pleiades_{args.release}.parquet"
    if not src.exists():
        print(f"{src} is missing: run `starmap-data pull pleiades` first.")
        return 1
    m = cluster_members(pd.read_parquet(src), plx=(6.6, 8.2), pmra=(15, 25), pmdec=(-51, -39))
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "pleiades.json").write_text(json.dumps(cluster_json(m, "Pleiades"), separators=(",", ":")))
    print(f"Pleiades: {len(m)} members -> {args.out / 'pleiades.json'}")
    return 0


BH_QUERY = ("SELECT b.gaia_black_hole_name, b.source_id, b.m1, b.m2, b.period, b.eccentricity, b.inclination, b.ra, b.dec, "
            "b.parallax, g.phot_g_mean_mag, g.bp_rp FROM {r}.bh_two_body_orbit AS b JOIN {r}.gaia_source AS g "
            "ON g.source_id = b.source_id WHERE b.gaia_black_hole_name IS NOT NULL AND b.refute_reason IS NULL")
EXO_QUERY = ("SELECT e.source_id, e.gaia_confirmed_id, e.gaia_candidate_id, e.known_system, e.solution_type, g.ra, g.dec, "
             "g.parallax, g.phot_g_mean_mag, g.bp_rp FROM {r}.gaia_exoplanet_candidates AS e JOIN {r}.gaia_source AS g "
             "ON g.source_id = e.source_id")
AP_COLS = ["source_id", "teff_gspphot", "radius_flame", "radius_gspphot", "lum_flame", "mass_flame", "age_flame",
           "evolstage_flame", "spectraltype_espels"]


def cmd_extras(args) -> int:
    """Black holes and planets found by Gaia, Gaia's measurements of bright stars, and the Hyades."""
    from .clusters import cluster_json
    from .extras import batched_id_queries, blackholes_json, exoplanets_json, hyades_members, starprops_json
    tap = TapClient()
    out = args.out
    out.mkdir(parents=True, exist_ok=True)
    write = lambda name, obj: (out / name).write_text(json.dumps(obj, separators=(",", ":")))
    bh = tap.run_async(BH_QUERY.format(r=args.release))
    write("blackholes.json", blackholes_json(bh))
    print(f"black holes: {len(bh)}")
    exo = tap.run_async(EXO_QUERY.format(r=args.release))
    write("exoplanets.json", exoplanets_json(exo))
    print(f"planet candidates: {len(exo)} ({int(exo.gaia_confirmed_id.notna().sum())} confirmed)")
    g = pd.read_parquet(args.data_dir / f"g12_{args.release}.parquet", columns=["source_id", "phot_g_mean_mag"])
    ids = g[g.phot_g_mean_mag < args.props_mag].source_id.tolist()
    ap = pd.concat([tap.run_async(q) for q in batched_id_queries(f"{args.release}.ap_xp", AP_COLS, ids)], ignore_index=True)
    va = pd.concat([tap.run_async(q) for q in batched_id_queries(
        f"{args.release}.vari_classifier_result", ["source_id", "classifier_best_class_name", "classifier_best_class_prob"], ids)],
        ignore_index=True)
    write("starprops.json", starprops_json(ap, va))
    sure = int((va.classifier_best_class_prob >= 0.7).sum())
    print(f"star properties: {len(ap)} of {len(ids)} stars brighter than G {args.props_mag}; {sure} confidently classed as variable")
    near = args.data_dir / f"near50pc_{args.release}.parquet"
    if near.exists():
        hy = hyades_members(pd.read_parquet(near))
        write("hyades.json", cluster_json(hy, "Hyades"))
        print(f"Hyades: {len(hy)} members")
    return 0


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
