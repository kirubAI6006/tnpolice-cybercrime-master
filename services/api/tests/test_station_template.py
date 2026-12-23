"""Section 32.8 & 33.6 acceptance tests: One common TN station template, two synthetic stations, strict isolation, versioning, shares, audit."""
from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

_tmp = tempfile.mkdtemp(prefix="tnciip_stations_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/stations.db"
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
    assert r.status_code == 200, f"Login failed for {username}: {r.text}"
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_st_1_2_3_two_synthetic_stations_same_template_immutable_ids(client: TestClient):
    sup_all = _hdr(client, "supervisor@demo.local")
    res = client.get("/api/core/stations", headers=sup_all)
    assert res.status_code == 200
    data = res.json()
    assert data["state_code"] == "TN"
    assert data["template_id"] == "TPL-TN-CCPS"

    by_id = {s["station_id"]: s for s in data["stations"]}
    assert "SYN-TN-CHN-01" in by_id and "SYN-TN-MDU-01" in by_id

    chn, mdu = by_id["SYN-TN-CHN-01"], by_id["SYN-TN-MDU-01"]
    assert chn["data_origin"] == "SYNTHETIC_DEMO" and mdu["data_origin"] == "SYNTHETIC_DEMO"
    assert chn["verification_status"] == "UNVERIFIED" and mdu["verification_status"] == "UNVERIFIED"
    assert chn["station_code"] is None and mdu["station_code"] is None
    # Same standard 15-module template
    assert chn["modules_enabled"] == mdu["modules_enabled"]
    assert len(chn["modules_enabled"]) == 15
    assert chn["provisioned_template_version"] == "1.0.0"
    assert mdu["provisioned_template_version"] == "1.0.0"


def test_st_4_5_station_case_isolation_and_scoped_supervisors(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    mdu_io = _hdr(client, "mdu.io@demo.local")
    chn_sup = _hdr(client, "chn.sup@demo.local")
    sup_all = _hdr(client, "supervisor@demo.local")
    admin = _hdr(client, "admin@demo.local")

    # Station A officer sees ONLY Chennai cases
    chn_cases = client.get("/api/core/common-cases", headers=chn_io).json()["cases"]
    assert chn_cases and all(c["station_id"] == "SYN-TN-CHN-01" for c in chn_cases)

    # Station B officer sees ONLY Madurai cases
    mdu_cases = client.get("/api/core/common-cases", headers=mdu_io).json()["cases"]
    assert mdu_cases and all(c["station_id"] == "SYN-TN-MDU-01" for c in mdu_cases)

    # Cross-station direct ID access MUST return 403
    mdu_case_id = mdu_cases[0]["case_id"]
    deny = client.get(f"/api/core/common-cases/{mdu_case_id}", headers=chn_io)
    assert deny.status_code == 403 and "STATION_ACCESS_DENIED" in deny.text

    # Station-scoped supervisor (Chennai only) CANNOT see or open Madurai case
    chn_sup_cases = client.get("/api/core/common-cases", headers=chn_sup).json()["cases"]
    assert all(c["station_id"] == "SYN-TN-CHN-01" for c in chn_sup_cases)
    assert client.get(f"/api/core/common-cases/{mdu_case_id}", headers=chn_sup).status_code == 403

    # Multi-station supervisor sees BOTH authorised stations
    both = {c["station_id"] for c in client.get("/api/core/common-cases", headers=sup_all).json()["cases"]}
    assert {"SYN-TN-CHN-01", "SYN-TN-MDU-01"}.issubset(both)

    # Central ADMIN receives metadata counts only (403 on case content)
    adm_list = client.get("/api/core/common-cases", headers=admin).json()
    assert adm_list["cases"] == [] and adm_list["admin_metadata_counts"]["SYN-TN-CHN-01"] >= 1
    assert client.get(f"/api/core/common-cases/{mdu_case_id}", headers=admin).status_code == 403

    # Cannot create a case inside another officer's station
    bad_create = client.post(
        "/api/core/common-cases",
        json={"station_id": "SYN-TN-MDU-01", "title": "Unauthorized cross-station filing"},
        headers=chn_io,
    )
    assert bad_create.status_code == 403


def test_st_6_7_8_9_template_versioning_add_station_and_non_destructive_config(client: TestClient):
    admin = _hdr(client, "admin@demo.local")
    chn_io = _hdr(client, "chn.io@demo.local")

    # Version 1 rejects non-TN operational station
    non_tn = client.post(
        "/api/core/stations",
        json={"station_id": "SYN-KA-BLR-01", "state_code": "KA", "station_name": "Invalid KA", "district": "Bengaluru"},
        headers=admin,
    )
    assert non_tn.status_code == 400 and "TN_ONLY_VERSION_1" in non_tn.text

    # Add 3rd TN station via config only (no code fork)
    add_cbe = client.post(
        "/api/core/stations",
        json={
            "station_id": "SYN-TN-CBE-01",
            "state_code": "TN",
            "station_name": "Synthetic Coimbatore Cyber Crime PS (Demo)",
            "district": "Coimbatore",
            "commissionerate_or_range": "Coimbatore City",
            "zone": "West Zone",
        },
        headers=admin,
    )
    assert add_cbe.status_code == 200
    assert len(add_cbe.json()["station"]["modules_enabled"]) == 15

    # Publish central template v1.1.0
    pub = client.post(
        "/api/core/templates/publish",
        json={"version": "1.1.0", "change_note": "Added Digital Forensics annexure form (synthetic test)."},
        headers=admin,
    )
    assert pub.status_code == 200 and pub.json()["version"] == "1.1.0"

    # Existing Chennai case MUST retain historical template_version = 1.0.0
    old_case = client.get("/api/core/common-cases", headers=chn_io).json()["cases"][0]
    assert old_case["template_version"] == "1.0.0"

    # New Chennai case gets latest template_version = 1.1.0
    new_case = client.post(
        "/api/core/common-cases",
        json={"station_id": "SYN-TN-CHN-01", "title": "New v1.1.0 Case"},
        headers=chn_io,
    )
    assert new_case.status_code == 200 and new_case.json()["case"]["template_version"] == "1.1.0"

    # Transition old case — workflow event still pins v1.0.0
    tr = client.post(
        f"/api/core/common-cases/{old_case['case_id']}/stage",
        json={"to_stage": "CASE_REGISTRATION_OR_LINKING", "note": "Progressed after v1.1.0 publish"},
        headers=chn_io,
    )
    assert tr.status_code == 200
    hist = client.get(f"/api/core/common-cases/{old_case['case_id']}", headers=chn_io).json()["workflow_events"]
    assert hist[-1]["template_version"] == "1.0.0"

    # Updating station display config does not alter immutable station_id or existing case
    upd = client.patch(
        "/api/core/stations/SYN-TN-CHN-01",
        json={"station_name": "Synthetic Chennai CCPS (Renamed Display)", "change_reason": "Display label verification"},
        headers=admin,
    )
    assert upd.status_code == 200
    assert upd.json()["station"]["station_id"] == "SYN-TN-CHN-01"
    assert upd.json()["station"]["config_version"] >= 2
    after_case = client.get(f"/api/core/common-cases/{old_case['case_id']}", headers=chn_io).json()["case"]
    assert after_case["station_id"] == "SYN-TN-CHN-01"


def test_st_10_cross_station_share_revoke_and_audit(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    mdu_io = _hdr(client, "mdu.io@demo.local")
    admin = _hdr(client, "admin@demo.local")

    mdu_case_id = client.get("/api/core/common-cases", headers=mdu_io).json()["cases"][0]["case_id"]
    assert client.get(f"/api/core/common-cases/{mdu_case_id}", headers=chn_io).status_code == 403

    # Madurai grants explicit time-limited share to Chennai
    sh = client.post(
        f"/api/core/common-cases/{mdu_case_id}/share",
        json={"to_station_id": "SYN-TN-CHN-01", "share_type": "TEMPORARY_VIEW", "reason": "Linked UPI investigation coordination", "expires_hours": 24},
        headers=mdu_io,
    )
    assert sh.status_code == 200
    share_id = sh.json()["share"]["share_id"]

    # Now Chennai can read case via CROSS_STATION_SHARE
    ok = client.get(f"/api/core/common-cases/{mdu_case_id}", headers=chn_io)
    assert ok.status_code == 200 and ok.json()["case"]["access_via"] == "CROSS_STATION_SHARE"

    # Revoke share -> access immediately blocked again
    rv = client.post(f"/api/core/common-cases/{mdu_case_id}/shares/{share_id}/revoke", headers=mdu_io)
    assert rv.status_code == 200
    assert client.get(f"/api/core/common-cases/{mdu_case_id}", headers=chn_io).status_code == 403

    # Audit log captures deny, share, revoke, template publish, station provision/update
    logs = client.get("/api/core/audit", headers=admin).json()["events"]
    actions = {e["action_type"] for e in logs}
    for expected in (
        "CROSS_STATION_ACCESS_DENIED",
        "CROSS_STATION_SHARE_GRANTED",
        "CROSS_STATION_SHARE_REVOKED",
        "STATION_PROVISIONED",
        "STATION_CONFIG_UPDATED",
        "TEMPLATE_VERSION_PUBLISHED",
    ):
        assert expected in actions, f"Missing audit action: {expected}"
