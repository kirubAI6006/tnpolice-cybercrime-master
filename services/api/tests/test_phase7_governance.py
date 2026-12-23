"""Phase 7 Governance & Coordination acceptance tests (§25-§28, §33.4-33.5)."""
from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

_tmp = tempfile.mkdtemp(prefix="tnciip_p7gov_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/p7gov.db"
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


def test_p7_legal_consultation_workflow_and_rbac(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    mdu_io = _hdr(client, "mdu.io@demo.local")
    legal = _hdr(client, "legal@demo.local")

    op = client.post(
        "/api/core/consultations",
        json={"station_id": "SYN-TN-CHN-01", "case_ref": "TN-SYN-CHN-2026-0001", "domain": "LEGAL", "priority": "HIGH", "question": "Confirm draft notice admissibility criteria for synthetic demo."},
        headers=chn_io,
    )
    assert op.status_code == 200
    tid = op.json()["ticket_id"]

    # IO cannot answer own legal consultation (403)
    assert client.post(f"/api/core/consultations/{tid}/answer", json={"opinion_text": "Self opinion", "citations_ref": "None"}, headers=chn_io).status_code == 403
    # Madurai IO cannot see Chennai consultation
    assert all(t["ticket_id"] != tid for t in client.get("/api/core/consultations", headers=mdu_io).json()["consultations"])

    # Legal Cell answers with explicit citation ref
    ans = client.post(
        f"/api/core/consultations/{tid}/answer",
        json={"opinion_text": "Verify SHA-256 hash chain and attach officer affidavit prior to filing.", "citations_ref": "BSA §63 checklist (pending verified circular)"},
        headers=legal,
    )
    assert ans.status_code == 200 and ans.json()["status"] == "ANSWERED"


def test_p7_ai_report_validation_blocks_placeholders_and_guilt_then_passes(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    chn_sup = _hdr(client, "chn.sup@demo.local")

    cid = client.get("/api/core/common-cases", headers=chn_io).json()["cases"][0]["case_id"]
    f = client.post(
        f"/api/core/common-cases/{cid}/forms",
        json={"form_type": "PROGRESS_REPORT", "payload": {"notes": "Subject [INSERT] is guilty verdict"}},
        headers=chn_io,
    ).json()["form"]
    fid = f["form_id"]

    # Submit triggers auto-revalidation -> BLOCK (placeholder + guilt assertion)
    sub = client.post(f"/api/core/forms/{fid}/submit", headers=chn_io).json()
    assert sub["validation"]["verdict"] == "BLOCK"
    codes = {i["code"] for i in sub["validation"]["issues"]}
    assert {"PLACEHOLDER_DETECTED", "AUTOMATED_GUILT_ASSERTION"}.issubset(codes)

    # Approval MUST be blocked (HTTP 409 VALIDATION_BLOCKED)
    blk = client.post(f"/api/core/forms/{fid}/approve", headers=chn_sup)
    assert blk.status_code == 409 and "VALIDATION_BLOCKED" in blk.text

    # Edit draft removes placeholders/guilt -> auto-revalidates PASS -> Supervisor approves
    upd = client.patch(
        f"/api/core/forms/{fid}",
        json={"payload": {"notes": "Neutral factual summary awaiting judicial determination; SHA-256 attached."}},
        headers=chn_io,
    ).json()
    assert upd["validation"]["verdict"] == "PASS"

    ok = client.post(f"/api/core/forms/{fid}/approve", headers=chn_sup)
    assert ok.status_code == 200 and ok.json()["form"]["status"] == "APPROVED"

    runs = client.get(f"/api/core/report-validations?form_id={fid}", headers=chn_io).json()["runs"]
    assert {r["stage_trigger"] for r in runs} >= {"SUBMIT", "EDIT", "APPROVE"}


def test_p7_citizen_intake_privacy_public_advisories_and_experts(client: TestClient):
    patrol = _hdr(client, "patrol@demo.local")
    sup = _hdr(client, "supervisor@demo.local")

    # Unauthenticated citizen submission returns opaque tracking code
    sub = client.post(
        "/api/public/submissions",
        json={"district": "Chennai", "category": "UPI Fraud", "summary": "Synthetic public test report regarding suspicious SMS link."},
    )
    assert sub.status_code == 200
    tcode = sub.json()["tracking_code"]
    assert tcode.startswith("TN-SUB-2026-")

    # Officer triages with confidential internal note
    subs = client.get("/api/core/citizen-submissions", headers=patrol).json()["submissions"]
    sid = next(x["sub_id"] for x in subs if x["tracking_code"] == tcode)
    assert client.post(
        f"/api/core/citizen-submissions/{sid}/triage",
        json={"status": "UNDER_TRIAGE", "internal_triage_note": "CONFIDENTIAL INTERNAL NOTE DO NOT LEAK"},
        headers=patrol,
    ).status_code == 200

    # Public tracking endpoint MUST NOT leak internal_triage_note or triaged_by
    pub_track = client.get(f"/api/public/submissions/{tcode}").json()
    assert pub_track["status"] == "UNDER_TRIAGE"
    assert "internal_triage_note" not in pub_track
    assert "CONFIDENTIAL" not in str(pub_track)

    # Draft advisory stays HIDDEN from public feed until approved by second person
    adv = client.post(
        "/api/core/advisories",
        json={"title": "Test Public Advisory Draft", "category": "PHISHING", "body": "Do not share OTP or PIN with unknown callers."},
        headers=patrol,
    ).json()
    adv_id = adv["adv_id"]
    assert all(a["title"] != "Test Public Advisory Draft" for a in client.get("/api/public/advisories").json()["advisories"])

    # Author cannot self-approve
    assert client.post(f"/api/core/advisories/{adv_id}/approve", headers=patrol).status_code == 403
    # Supervisor approves -> now visible on public feed
    assert client.post(f"/api/core/advisories/{adv_id}/approve", headers=sup).status_code == 200
    assert any(a["title"] == "Test Public Advisory Draft" for a in client.get("/api/public/advisories").json()["advisories"])

    # Expert directory returns unverified demo queues only (no fake phones)
    exp = client.get("/api/core/experts?specialty=DIGITAL_FORENSICS", headers=patrol).json()["experts"]
    assert exp and all(e["verification_status"] == "UNVERIFIED_DEMO" for e in exp)
