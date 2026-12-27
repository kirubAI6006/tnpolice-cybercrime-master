"""Automated tests for Gokul Track 1 (P2 Investigate) & Track 2 (P1 Patrol) parity endpoints."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app


def _login(client: TestClient, username: str, password: str = "ChangeMe-Demo-2026") -> dict[str, str]:
    r = client.post("/api/core/auth/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_p1_six_agent_patrol_rules_and_template():
    with TestClient(app) as client:
        h = _login(client, "patrol@demo.local")

        # 1. Demo NCRP CSV template download
        tpl = client.get("/api/a/imports/template", headers=h)
        assert tpl.status_code == 200
        assert "NCRP-2026-TN-94101" in tpl.text
        assert "onlinesbi-kyc-verify.com" in tpl.text

        # 2. 6-Agent Patrol pipeline run
        run = client.post("/api/a/patrol/run", headers=h)
        assert run.status_code == 200, run.text
        data = run.json()
        assert data["pipeline_status"] == "COMPLETED"
        assert len(data["agents"]) == 6
        assert data["agents"][0]["agent"] == "Extraction Agent"
        assert data["agents"][5]["agent"] == "Scoring & Classification Agent"

        # 3. Get & update live scoring rules + thresholds
        gr = client.get("/api/a/rules", headers=h)
        assert gr.status_code == 200
        rules = gr.json()
        assert "thresholds" in rules
        assert isinstance(rules["website_rules"], list)
        assert isinstance(rules["payment_rules"], list)

        ur = client.put(
            "/api/a/rules",
            headers=h,
            json={"thresholds": {"medium": 30, "high": 55, "critical": 80}},
        )
        assert ur.status_code == 200
        assert ur.json()["thresholds"] == {"medium": 30, "high": 55, "critical": 80}


def test_p2_correlation_cowork_ondemand_legal_and_bnss_docgen():
    with TestClient(app) as client:
        io_h = _login(client, "io@demo.local")
        admin_h = _login(client, "admin@demo.local")

        cases = client.get("/api/b/cases", headers=io_h).json()["cases"]
        assert len(cases) >= 1
        cid = cases[0]["id"]

        # 1. Admin strictly blocked (HTTP 403) on new P2 endpoints
        assert client.get(f"/api/b/cases/{cid}/correlation", headers=admin_h).status_code == 403
        assert client.get(f"/api/b/cases/{cid}/cowork", headers=admin_h).status_code == 403

        # 2. CDR<->Bank Correlation (±30m) + mandatory FR-8.6 banner
        corr = client.get(f"/api/b/cases/{cid}/correlation?window_mins=30", headers=io_h)
        assert corr.status_code == 200, corr.text
        cj = corr.json()
        assert cj["window_mins"] == 30
        assert "FR-8.6" in cj["fr_8_6_banner"]

        # 3. CoWork default: legal_provisions MUST be hidden (FR-10.1)
        cw = client.get(f"/api/b/cases/{cid}/cowork", headers=io_h)
        assert cw.status_code == 200, cw.text
        cwj = cw.json()
        assert cwj["legal_revealed"] is False
        assert cwj["legal_provisions"] is None
        assert len(cwj["next_steps"]) >= 3

        # 4. On-Demand Legal reveal (include_legal=true)
        cw_leg = client.get(f"/api/b/cases/{cid}/cowork?include_legal=true", headers=io_h)
        assert cw_leg.status_code == 200
        assert cw_leg.json()["legal_revealed"] is True
        assert len(cw_leg.json()["legal_provisions"]["provisions"]) >= 4

        # 5. Case-isolated memory note
        nt = client.post(
            f"/api/b/cases/{cid}/cowork/notes",
            headers=io_h,
            json={"tag": "VERIFIED", "text": "Confirmed Layer-1 mule account via bank statement row 2."},
        )
        assert nt.status_code == 200
        assert nt.json()["note"]["tag"] == "VERIFIED"

        # 6. BNSS §94 Telecom & §94/106 Bank Requisition Drafts
        for dtype in ("BNSS_94_TELECOM", "BNSS_94_106_BANK"):
            dg = client.post(
                f"/api/b/cases/{cid}/docgen",
                headers=io_h,
                json={
                    "doc_type": dtype,
                    "title": f"Draft {dtype}",
                    "recipient": "Nodal Officer — Demo Bank / Telecom",
                    "subject": f"Statutory Requisition {dtype}",
                },
            )
            assert dg.status_code == 200, dg.text
            assert dg.json()["doc_type"] == dtype
            assert len(dg.json()["sha256"]) == 64
