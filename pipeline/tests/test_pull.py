import json

import pandas as pd

from starmap_data.pull import pull_slice
from starmap_data.slices import Slice

BIG = 6917528997577384320  # > 2**53


def three_chunk_slice():
    return Slice("demo", "{release}.gaia_source", ("source_id", "ra"), "g < 8", 3, "test")


class FakeTap:
    def __init__(self, frames):
        self.frames = frames
        self.calls = []

    def run_async(self, adql):
        self.calls.append(adql)
        return self.frames[len(self.calls) - 1]


def frames(ids_per_chunk):
    return [pd.DataFrame({"source_id": ids, "ra": [1.0] * len(ids)}) for ids in ids_per_chunk]


def test_pull_merges_chunks(tmp_path):
    tap = FakeTap(frames([[1, 2], [3, 4], [5, 6]]))
    out = pull_slice(three_chunk_slice(), "gaiadr4", tmp_path, tap)
    df = pd.read_parquet(out)
    manifest = json.loads((tmp_path / "demo_gaiadr4.manifest.json").read_text())
    assert len(df) == 6
    assert manifest["rows"] == 6 and manifest["chunks"] == 3
    assert manifest["release"] == "gaiadr4"
    assert "source_id BETWEEN" in tap.calls[0]


def test_resume_skips_finished_chunks(tmp_path):
    raw = tmp_path / "raw" / "demo_gaiadr4"
    raw.mkdir(parents=True)
    frames([[1, 2]])[0].to_parquet(raw / "part_000.parquet")
    tap = FakeTap(frames([[3, 4], [5, 6]]))
    pull_slice(three_chunk_slice(), "gaiadr4", tmp_path, tap)
    assert len(tap.calls) == 2


def test_source_id_stays_int64(tmp_path):
    tap = FakeTap(frames([[BIG], [], [7]]))
    df = pd.read_parquet(pull_slice(three_chunk_slice(), "gaiadr4", tmp_path, tap))
    assert BIG in df.source_id.tolist()
    assert str(df.source_id.dtype) == "int64"


def test_duplicates_dropped_on_merge(tmp_path):
    tap = FakeTap(frames([[1, 2], [2, 3], [4]]))
    df = pd.read_parquet(pull_slice(three_chunk_slice(), "gaiadr4", tmp_path, tap))
    assert sorted(df.source_id) == [1, 2, 3, 4]


def test_single_chunk_slice_has_no_range_clause(tmp_path):
    s = Slice("one", "{release}.gaia_source", ("source_id",), "g < 6", 1, "t")
    tap = FakeTap([pd.DataFrame({"source_id": [1]})])
    pull_slice(s, "gaiadr4", tmp_path, tap)
    assert "BETWEEN" not in tap.calls[0]


def test_slow_chunk_is_split_into_smaller_ranges(tmp_path):
    import re
    import pandas as pd
    from starmap_data.pull import pull_slice
    from starmap_data.slices import Slice

    class SlowTap:
        def __init__(self): self.calls = 0
        def run_async(self, q):
            self.calls += 1
            a, b = map(int, re.search(r"BETWEEN (\d+) AND (\d+)", q).groups())
            if b - a > 1000:
                raise RuntimeError("async job failed after 4 tries: job ABORTED by the archive")
            return pd.DataFrame({"source_id": [a]})

    s = Slice("t", "x", ("source_id",), None, 1, "test")
    tap = SlowTap()
    from starmap_data import pull
    out = pull._run_range(s, "r", 0, 3000, tap)
    assert len(out) == 4 and out["source_id"].tolist() == sorted(out["source_id"].tolist())
