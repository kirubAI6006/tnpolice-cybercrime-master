"""Enterprise architecture acceptance tests: S0 profiles, SH-FLAGS, REF NCRB 2024, M4 graph reconciliation, MB privacy, M3 kill-switch < 5s."""
from __future__ import annotations

import os
import tempfile
import time
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

_tmp = tempfile.mkdtemp(prefix="tnciip_master_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/master.db"
os.environ["DEV_SQLITE_TEST_MODE"] = "true"
os.environ["TNCIIP_AUTO_SEED"] = "1"

from app.core.config import DEMO_PASSWORD  # noqa: E402
from app.core.profiles import resolve_profile  # noqa: E402
from app.main import app, build_app  # noqa: E402
from app.modules.dashboard.graph_engine import FlowEdge, analyze_flow_graph, synthetic_demo_chain  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _tok(client: TestClient, username: str) -> str:
    r = client.post("/api/core/auth/login", json={"username": username, "password": DEMO_PASSWORD})
    assert r.status_code == 200
    return r.json()["access_token"]


def _routes(fastapi_app) -> set[str]:
    return set(fastapi_app.openapi()["paths"].keys())


# --- S0 Profile Tests (T0-1..T0-5) ---
def test_t0_1_central_excludes_m2():
    paths = _routes(build_app("CENTRAL"))
    assert any(p.startswith("/api/a/") for p in paths)
    assert any(p.startswith("/api/c/") for p in paths)
    assert not any(p.startswith("/api/b/") for p in paths)


def test_t0_2_station_offline_excludes_m1_and_m3():
    paths = _routes(build_app("STATION_OFFLINE"))
    assert any(p.startswith("/api/b/") for p in paths)
    assert not any(p.startswith("/api/a/") for p in paths)
    assert not any(p.startswith("/api/c/") for p in paths)


def test_t0_3_mobile_loads_mb_only():
    paths = _routes(build_app("MOBILE"))
    assert any(p.startswith("/api/mb/") for p in paths)
    assert not any(p.startswith("/api/b/") for p in paths)
    assert not any(p.startswith("/api/m4/") for p in paths)


def test_t0_5_unknown_profile_fails_closed():
    with pytest.raises(RuntimeError):
        resolve_profile("INVALID_BOGUS_PROFILE")


# --- S0 Feature Flag Tests (T0-4) ---
def test_t0_4_flags_default_off_and_require_approval(client: TestClient):
    hdr = {"Authorization": f"Bearer {_tok(client, 'supervisor@demo.local')}"}
    flags = client.get("/api/core/flags", headers=hdr).json()["flags"]
    assert len(flags) >= 14
    assert all(f["enabled"] is False for f in flags)

    # Cannot enable without approval_ref
    bad = client.post("/api/core/flags/M3_REAL_ENGAGEMENT", json={"enabled": True, "approval_ref": ""}, headers=hdr)
    assert bad.status_code == 400

    # Permanently hard-locked EXTERNAL_CLOUD_LLM cannot be enabled even with approval_ref
    locked = client.post("/api/core/flags/EXTERNAL_CLOUD_LLM", json={"enabled": True, "approval_ref": "APP-999"}, headers=hdr)
    assert locked.status_code == 403

    # Valid approval_ref enables + writes audit; then reset OFF
    ok = client.post("/api/core/flags/M1_EXTERNAL_ENRICHMENT", json={"enabled": True, "approval_ref": "CCW-GO-2026-12"}, headers=hdr)
    assert ok.status_code == 200 and ok.json()["enabled"] is True
    client.post("/api/core/flags/M1_EXTERNAL_ENRICHMENT", json={"enabled": False, "approval_ref": ""}, headers=hdr)


# --- S2 REF TN-Only & NCRB 2024 Reconciliation Tests (T0-6) ---
def test_t0_6_and_s2_tn_only_and_ncrb_assertions(client: TestClient):
    hdr = {"Authorization": f"Bearer {_tok(client, 'supervisor@demo.local')}"}
    units_res = client.get("/api/ref/units", headers=hdr).json()
    assert units_res["state_code"] == "TN"
    assert units_res["count"] == 50
    assert all(u["state_code"] == "TN" for u in units_res["units"])
    assert all(u["jurisdiction_status"] == "UNVERIFIED" for u in units_res["units"])

    by_name = {u["unit_name"]: u for u in units_res["units"]}
    assert by_name["Chennai"]["ncrb_2024_total"] == 1882
    assert by_name["Avadi"]["ncrb_2024_total"] == 668
    assert by_name["Coimbatore City"]["ncrb_2024_total"] == 300
    assert by_name["Coimbatore"]["unit_id"] != by_name["Coimbatore City"]["unit_id"]
    assert by_name["Railway Chennai"]["ncrb_2024_total"] == 0
    assert by_name["Railway Trichy"]["ncrb_2024_total"] == 0

    ncrb = client.get("/api/ref/ncrb-2024", headers=hdr).json()
    assert ncrb["total_cases"] == 5793
    assert ncrb["it_act_cases"] == 2417
    assert ncrb["ipc_bns_cases"] == 3340
    assert ncrb["sll_cases"] == 36
    assert ncrb["unit_count"] == 50
    assert ncrb["reconciled"] is True


# --- S9 M4 Financial Flow & Layer Graph Reconciliation ---
@pytest.mark.parametrize("depth", [1, 2, 3, 4, 5, 6])
def test_m4_graph_layers_1_to_6_exact_reconciliation(depth: int):
    edges = [
        FlowEdge(f"e{i}", f"N{i-1}", f"N{i}", Decimal("50000.00"), "TRACED", i, f"row {i}")
        for i in range(1, depth + 1)
    ]
    res = analyze_flow_graph(f"CMP-{depth}", Decimal("50000.00"), "N0", edges)
    assert res["reconciled"] is True
    assert res["max_layer"] == depth
    total_check = Decimal(res["traced_amount"]) + Decimal(res["untraced_amount"]) + Decimal(res["in_transit_amount"])
    assert total_check == Decimal("50000.00")


def test_m4_synthetic_split_merge_cycle_and_empty_offence(client: TestClient):
    chain = synthetic_demo_chain()
    assert chain["reconciled"] is True
    assert len(chain["splits"]) >= 1
    assert len(chain["merges"]) >= 1
    assert len(chain["cycles_detected"]) >= 1

    hdr = {"Authorization": f"Bearer {_tok(client, 'supervisor@demo.local')}"}
    ov = client.get("/api/m4/overview", headers=hdr).json()
    assert ov["reconciliation_sample"]["reconciled"] is True
    assert "unset" in ov["severity_thresholds"].lower()
    assert "requires legal review" in ov["offence_mapping_status"].lower()
    assert all(n["status"] == "UNAVAILABLE" for n in ov["national_interfaces"])

    off = client.get("/api/m4/offences", headers=hdr).json()
    assert off["mappings"] == [] and off["status"] == "Requires legal review"

    s9 = client.get("/api/m4/supervisor-s9", headers=hdr).json()
    assert s9["ncrb_reference_panel"]["total"] == 5793


# --- S15 Mobile IDs-Only Privacy & M3 Kill-Switch < 5s ---
def test_mb_ids_only_alerts_and_kill_switch_under_5s(client: TestClient):
    hdr = {"Authorization": f"Bearer {_tok(client, 'supervisor@demo.local')}"}
    al = client.get("/api/mb/alerts", headers=hdr).json()
    for a in al["alerts"]:
        assert set(a.keys()) == {"id", "module", "type", "severity"}  # R9: zero PII/case content

    convs = client.get("/api/c/conversations", headers=hdr).json()["conversations"]
    cid = convs[0]["id"]
    t0 = time.perf_counter()
    res = client.post(f"/api/mb/emergency-stop/{cid}", json={"reason": "Latency bench"}, headers=hdr)
    dt = time.perf_counter() - t0
    assert res.status_code == 200 and res.json()["kill_switch_active"] is True
    assert dt < 5.0


# --- ADR-006 Two-Person Verification & R5 Zero Auto-Push M1 -> M3 ---
def test_m1_two_person_verification_and_no_auto_push_to_m3(client: TestClient):
    import io

    patrol_hdr = {"Authorization": f"Bearer {_tok(client, 'patrol@demo.local')}"}
    sup_hdr = {"Authorization": f"Bearer {_tok(client, 'supervisor@demo.local')}"}

    before_cases = len(client.get("/api/c/cases", headers=sup_hdr).json()["cases"])
    before_convs = len(client.get("/api/c/conversations", headers=sup_hdr).json()["conversations"])

    csv_bytes = (
        "ncrp_ref,received_at,district,category,narrative\n"
        "NCRP-EA-9001,2026-12-23,Madurai,Phishing,"
        "\"Scam link hxxps://ea-twoperson-test[.]invalid asking KYC and UPI ea9001@ybl\"\n"
    ).encode("utf-8")
    imp = client.post("/api/a/imports", files={"file": ("ea.csv", io.BytesIO(csv_bytes), "text/csv")}, headers=patrol_hdr)
    assert imp.status_code == 200 and imp.json()["rows_accepted"] == 1

    # R5: M1 import MUST NOT auto-create M3 cases or conversations
    after_cases = len(client.get("/api/c/cases", headers=sup_hdr).json()["cases"])
    after_convs = len(client.get("/api/c/conversations", headers=sup_hdr).json()["conversations"])
    assert after_cases == before_cases
    assert after_convs == before_convs

    doms = client.get("/api/a/domains", headers=patrol_hdr).json()["domains"]
    dom = next(d for d in doms if d["fqdn"] == "ea-twoperson-test.invalid")

    # Analyst proposes modification (sets proposed_by)
    prop = client.post(
        f"/api/a/domains/{dom['id']}/verify",
        json={"decision": "MODIFIED", "category": "PHISHING", "remarks": "Proposed category"},
        headers=patrol_hdr,
    )
    assert prop.status_code == 200 and prop.json()["domain"]["proposed_by"] is not None

    # Same user CANNOT confirm own proposal
    self_ok = client.post(
        f"/api/a/domains/{dom['id']}/verify",
        json={"decision": "CONFIRMED", "remarks": "Trying self-approval"},
        headers=patrol_hdr,
    )
    assert self_ok.status_code == 403 and "SELF_VERIFICATION_FORBIDDEN" in self_ok.text

    # Second reviewer (Supervisor) CAN confirm
    sup_ok = client.post(
        f"/api/a/domains/{dom['id']}/verify",
        json={"decision": "CONFIRMED", "remarks": "Independent second-person verification"},
        headers=sup_hdr,
    )
    assert sup_ok.status_code == 200 and sup_ok.json()["domain"]["human_status"] == "CONFIRMED"
