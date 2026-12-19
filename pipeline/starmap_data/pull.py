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


def _run_range(s: Slice, release: str, a: int, b: int, tap, depth: int = 0) -> pd.DataFrame:
    """Query one source_id range; if the archive keeps aborting it, split it in four."""
    q = build_query(s, release, extra_where=f"source_id BETWEEN {a} AND {b}")
    try:
        return tap.run_async(q)
    except RuntimeError as e:
        if depth >= 4 or b - a < 4 or "ABORTED" not in str(e):
            raise
    print(f"    range too slow for one job; splitting it in four")
    edges = [a + i * (b - a) // 4 for i in range(5)]
    parts = [_run_range(s, release, edges[i] if i == 0 else edges[i] + 1, edges[i + 1], tap, depth + 1)
             for i in range(4)]
    parts = [p for p in parts if len(p)]
    return pd.concat(parts, ignore_index=True) if parts else pd.DataFrame()


def pull_slice(s: Slice, release: str, data_dir: Path, tap, workers: int = 1) -> Path:
    """Pull every chunk not already on disk, merge them, write a manifest.

    With workers > 1, several archive jobs run at once (each with its own connection)."""
    data_dir = Path(data_dir)
    stem = f"{s.name}_{release}"
    raw = data_dir / "raw" / stem
    raw.mkdir(parents=True, exist_ok=True)
    queries = _part_queries(s, release)

    def one(i: int, client) -> None:
        part = raw / f"part_{i:03d}.parquet"
        if part.exists():
            print(f"  {stem} chunk {i + 1}/{len(queries)}: already done")
            return
        print(f"  {stem} chunk {i + 1}/{len(queries)}: querying", flush=True)
        if s.chunks > 1:
            a, b = chunk_ranges(s.chunks)[i]
            df = _run_range(s, release, a, b, client)
        else:
            df = client.run_async(queries[i])
        tmp = part.with_suffix(f".{i}.tmp")
        df.to_parquet(tmp, index=False)
        tmp.rename(part)  # only complete parts ever carry the final name

    if workers <= 1:
        for i in range(len(queries)):
            one(i, tap)
    else:
        import copy
        import threading
        from concurrent.futures import ThreadPoolExecutor
        local = threading.local()

        def client():  # one connection per thread
            if not hasattr(local, "tap"):
                local.tap = copy.copy(tap)
                if hasattr(local.tap, "session"):
                    local.tap.session = type(tap.session)()
            return local.tap
        with ThreadPoolExecutor(workers) as pool:
            list(pool.map(lambda i: one(i, client()), range(len(queries))))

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
