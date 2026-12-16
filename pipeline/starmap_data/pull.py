"""Pull a slice from the archive into Parquet, in resumable chunks."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from .slices import Slice, build_query, chunk_ranges


def _part_queries(s: Slice, release: str) -> list[str]:
    if s.chunks <= 1:
        return [build_query(s, release)]
    return [build_query(s, release, extra_where=f"source_id BETWEEN {a} AND {b}")
            for a, b in chunk_ranges(s.chunks)]


def pull_slice(s: Slice, release: str, data_dir: Path, tap) -> Path:
    """Pull every chunk not already on disk, merge them, write a manifest."""
    data_dir = Path(data_dir)
    stem = f"{s.name}_{release}"
    raw = data_dir / "raw" / stem
    raw.mkdir(parents=True, exist_ok=True)
    queries = _part_queries(s, release)

    for i, q in enumerate(queries):
        part = raw / f"part_{i:03d}.parquet"
        if part.exists():
            print(f"  {stem} chunk {i + 1}/{len(queries)}: already done")
            continue
        print(f"  {stem} chunk {i + 1}/{len(queries)}: querying")
        df = tap.run_async(q)
        tmp = part.with_suffix(".tmp")
        df.to_parquet(tmp, index=False)
        tmp.rename(part)  # only complete parts ever carry the final name

    parts = [pd.read_parquet(raw / f"part_{i:03d}.parquet") for i in range(len(queries))]
    parts = [p for p in parts if len(p)]  # empty parts would upcast int64 ids to float
    merged = pd.concat(parts, ignore_index=True) if parts else pd.DataFrame()
    if "source_id" in merged.columns:
        merged["source_id"] = merged["source_id"].astype("int64")
        merged = merged.drop_duplicates("source_id", ignore_index=True)

    out = data_dir / f"{stem}.parquet"
    merged.to_parquet(out, index=False)
    manifest = {
        "slice": s.name,
        "purpose": s.purpose,
        "release": release,
        "query": queries[0] if len(queries) == 1 else queries,
        "rows": len(merged),
        "columns": list(merged.columns),
        "chunks": len(queries),
        "pulled_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    (data_dir / f"{stem}.manifest.json").write_text(json.dumps(manifest, indent=2))
    print(f"  {stem}: {len(merged):,} rows -> {out}")
    return out
