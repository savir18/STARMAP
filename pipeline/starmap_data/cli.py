"""`starmap-data` command line."""
from __future__ import annotations

import argparse
import json
from dataclasses import asdict
from pathlib import Path

import sys

from .probe import probe_schema
from .pull import pull_slice
from .slices import SLICES, STARTER, build_query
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
        pull_slice(SLICES[name], args.release, args.data_dir, tap)
    return 0


def cmd_pull(args) -> int:
    return _pull(args.slices, args)


def cmd_starter(args) -> int:
    return _pull(STARTER, args)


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
        c.set_defaults(func=func)
    st = sub.add_parser("starter", help="pull the starter set")
    st.add_argument("--release", default="gaiadr4")
    st.set_defaults(func=cmd_starter)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
