"""Small client for the Gaia archive's TAP service (ADQL queries)."""
from __future__ import annotations

import io
import time
from urllib.parse import urljoin

import pandas as pd
import requests

TAP_URL = "https://gea.esac.esa.int/tap-server/tap"


class QueryError(Exception):
    """The archive rejected the query. Retrying will not help."""


class _Transient(Exception):
    """A server or network hiccup worth retrying."""


def _read_csv(text: str) -> pd.DataFrame:
    return pd.read_csv(io.StringIO(text))


class TapClient:
    def __init__(self, base_url: str = TAP_URL, poll_s: float = 3.0,
                 timeout_s: float = 3600, retries: int = 4):
        self.base = base_url.rstrip("/")
        self.poll_s, self.timeout_s, self.retries = poll_s, timeout_s, retries
        self.session = requests.Session()

    def _with_retries(self, fn, what: str):
        delay = 5.0
        for attempt in range(1, self.retries + 1):
            try:
                return fn()
            except (_Transient, requests.ConnectionError, requests.Timeout, requests.exceptions.ChunkedEncodingError) as e:
                if attempt == self.retries:
                    raise RuntimeError(f"{what} failed after {attempt} tries: {e}") from e
                print(f"    {what} failed ({e}); retrying in {delay:.0f}s")
                time.sleep(delay)
                delay *= 2

    @staticmethod
    def _check(r: requests.Response) -> None:
        if r.status_code >= 500:
            raise _Transient(f"HTTP {r.status_code}")
        if r.status_code >= 400:
            raise QueryError(f"HTTP {r.status_code}: {r.text[:500]}")

    def sync(self, adql: str) -> pd.DataFrame:
        """Run a small query and return the result."""
        def go():
            r = self.session.post(f"{self.base}/sync", timeout=300, data={
                "REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv", "QUERY": adql})
            self._check(r)
            return _read_csv(r.text)
        return self._with_retries(go, "sync query")

    def run_async(self, adql: str) -> pd.DataFrame:
        """Submit a job, wait for it to finish and return the result."""
        def go():
            r = self.session.post(f"{self.base}/async", allow_redirects=False, timeout=120, data={
                "REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv",
                "PHASE": "RUN", "MAXREC": "10000000", "QUERY": adql})
            self._check(r)
            job = r.headers.get("Location")
            if not job:
                raise _Transient(f"no job URL (HTTP {r.status_code})")
            job = urljoin(self.base + "/", job)
            start = time.monotonic()
            while True:
                pr = self.session.get(f"{job}/phase", timeout=60)
                self._check(pr)
                phase = pr.text.strip()
                if phase == "COMPLETED":
                    break
                if phase == "ABORTED":  # the archive aborts jobs under load; try again
                    raise _Transient("job ABORTED by the archive")
                if phase == "ERROR":
                    err = self.session.get(f"{job}/error", timeout=60).text
                    raise QueryError(f"job {phase}: {err[:500]}")
                if time.monotonic() - start > self.timeout_s:
                    raise _Transient(f"job still {phase} after {self.timeout_s}s")
                time.sleep(self.poll_s)
            res = self.session.get(f"{job}/results/result", timeout=600)
            self._check(res)
            return _read_csv(res.text)
        return self._with_retries(go, "async job")
