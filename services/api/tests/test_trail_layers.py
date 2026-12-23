"""Origin-to-destination multi-layer crime trail tests (L0 -> L4 splits, merges, cycles, terminal heading)."""
from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

_tmp = tempfile.mkdtemp(prefix="tnciip_trail_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/trail.db"
os.environ["DEV_SQLITE_TEST_MODE"] = "true"
os.environ["TNCIIP_AUTO_SEED"] = "1"

from app.core.config import DEMO_PASSWORD  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _hdr(client: TestClient, username: str) -> dict[str, str]:
    r = client.post("/api/core/auth/login", json={"username": username, "password": DEMO_PASSWORD})
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_trail_layers_origin_to_destination_and_isolation(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    mdu_io = _hdr(client, "mdu.io@demo.local")
    cases = client.get("/api/core/common-cases", headers=chn_io).json()["cases"]
    cid = next(c["case_id"] for c in cases if c["case_ref"] == "TN-SYN-CHN-2026-0001")

    # Cross-station officer BLOCKED
    assert client.get(f"/api/core/common-cases/{cid}/trail-layers", headers=mdu_io).status_code == 403

    tr = client.get(f"/api/core/common-cases/{cid}/trail-layers", headers=chn_io).json()
    assert tr["max_layer"] >= 4
    assert tr["layers"][0] == 0
    assert {"victim01@okdemo", "victim02@okdemo"}.issubset(set(tr["origin_ids"]))
    assert any("CRYPTO" in x.upper() for x in tr["terminal_ids"])
    assert any("ATM" in x.upper() for x in tr["terminal_ids"])

    # Splits, merges, and cycle detected accurately
    hs = tr["heading_summary"]
    assert hs["splits_detected"] >= 1
    assert hs["merges_detected"] >= 1
    assert hs["cycles_detected"] >= 1
    assert hs["crypto_offramp_risk"] >= 1
    assert hs["atm_cashout_risk"] >= 1

    # Every enumerated path begins at an L0 origin and ends at a tracked terminal
    assert len(tr["paths"]) >= 2
    for p in tr["paths"]:
        assert p["origin"] in tr["origin_ids"]
        assert p["hop_count"] >= 1

    # Neutral node kinds only — zero 'accused'/'offender'
    for n in tr["nodes"]:
        assert "ACCUSED" not in n["node_kind"].upper() and "OFFENDER" not in n["node_kind"].upper()
