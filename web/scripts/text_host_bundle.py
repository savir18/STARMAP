"""Copy web/dist into a folder for hosts that only serve text files.

Binary band files become {"data": "<base64>"} JSON (the site reads either).
Usage: python scripts/text_host_bundle.py dist OUT_DIR [--bands 8,10]
"""
import argparse
import base64
import json
import shutil
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("dist", type=Path)
ap.add_argument("out", type=Path)
ap.add_argument("--bands", default="8,10")
a = ap.parse_args()
keep = {float(b) for b in a.bands.split(",")}

if a.out.exists():
    shutil.rmtree(a.out)
shutil.copytree(a.dist, a.out, ignore=shutil.ignore_patterns("*.bin", "ATTRIBUTION.md", "tiles", "tiles.json", "sw.js"))
manifest = json.loads((a.dist / "data" / "manifest.json").read_text())
bands = []
for b in manifest["bands"]:
    if b["gmax"] not in keep:
        continue
    raw = (a.dist / "data" / b["file"]).read_bytes()
    name = Path(b["file"]).stem + ".b64.json"
    (a.out / "data" / name).write_text(json.dumps({"data": base64.b64encode(raw).decode()}))
    bands.append({**b, "file": name})
manifest["bands"] = bands
(a.out / "data" / "manifest.json").write_text(json.dumps(manifest, indent=1))
(a.out / "data" / "ATTRIBUTION.txt").write_text((a.dist / "data" / "ATTRIBUTION.md").read_text())
for p in sorted(a.out.rglob("*")):
    if p.is_file():
        print(f"{p.stat().st_size:>10,}  {p.relative_to(a.out)}")
