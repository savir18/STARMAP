import pytest
import responses

from starmap_data import tap as tapmod
from starmap_data.tap import QueryError, TapClient

BASE = "https://example.test/tap"


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch):
    monkeypatch.setattr(tapmod.time, "sleep", lambda s: None)


@responses.activate
def test_sync_returns_dataframe():
    responses.post(f"{BASE}/sync", body="n\n42\n")
    df = TapClient(BASE).sync("SELECT COUNT(*) AS n FROM t")
    assert df.n[0] == 42


@responses.activate
def test_async_polls_until_completed():
    job = f"{BASE}/async/123"
    responses.post(f"{BASE}/async", status=303, headers={"Location": job})
    for phase in ("QUEUED", "EXECUTING", "COMPLETED"):
        responses.get(f"{job}/phase", body=phase)
    responses.get(f"{job}/results/result", body="a,b\n1,2\n3,4\n5,6\n")
    df = TapClient(BASE, poll_s=0).run_async("SELECT a, b FROM t")
    assert len(df) == 3


@responses.activate
def test_retries_on_503_then_succeeds():
    responses.post(f"{BASE}/sync", status=503)
    responses.post(f"{BASE}/sync", body="n\n7\n")
    df = TapClient(BASE).sync("q")
    assert df.n[0] == 7
    assert len(responses.calls) == 2


@responses.activate
def test_query_error_not_retried():
    job = f"{BASE}/async/9"
    responses.post(f"{BASE}/async", status=303, headers={"Location": job})
    responses.get(f"{job}/phase", body="ERROR")
    responses.get(f"{job}/error", body="Column 'xyz' not found")
    with pytest.raises(QueryError, match="xyz"):
        TapClient(BASE, poll_s=0).run_async("SELECT xyz FROM t")
    submits = [c for c in responses.calls if c.request.url == f"{BASE}/async"]
    assert len(submits) == 1


@responses.activate
def test_large_source_id_stays_int64():
    responses.post(f"{BASE}/sync", body="source_id\n6917528997577384320\n")
    df = TapClient(BASE).sync("q")
    assert df.source_id[0] == 6917528997577384320
    assert str(df.source_id.dtype) == "int64"
