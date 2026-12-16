"""`starmap-data` command line."""
from __future__ import annotations

import argparse
import json
from dataclasses import asdict
from pathlib import Path

from .probe import probe_schema
from .tap import TAP_URL, TapClient


def make_tap(url: str) -> TapClient:
    return TapClient(url)


def cmd_probe(args) -> int:
    report = probe_schema(make_tap(args.tap_url), args.release)
    print(report)
    args.data_dir.mkdir(parents=True, exist_ok=True)
    (args.data_dir / f"schema_{args.release}.json").write_text(json.dumps(asdict(report), indent=2))
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="starmap-data", description="StarMap data pipeline")
    p.add_argument("--data-dir", type=Path, default=Path("data"))
    p.add_argument("--tap-url", default=TAP_URL)
    sub = p.add_subparsers(dest="command", required=True)
    pr = sub.add_parser("probe", help="check DR4 tables and columns on the live archive")
    pr.add_argument("--release", default="gaiadr4")
    pr.set_defaults(func=cmd_probe)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
