"""Complete FRD Gap Tests: FR-FIN-01..12, FR-CASE-01/04/09, FR-JUR-02, FR-REP-05, FR-AUTH-02, FR-P1-02, FR-CIT-03."""
from __future__ import annotations

import io
import os
import tempfile

import pytest
from fastapi.testclient import TestClient

_tmp = tempfile.mkdtemp(prefix="tnciip_frd_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/frd.db"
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


def test_fr_fin_reconciliation_competing_claims_and_isolation(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    mdu_io = _hdr(client, "mdu.io@demo.local")
    chn_case = client.get("/api/core/common-cases", headers=chn_io).json()["cases"][0]
    cid = chn_case["case_id"]

    # Cross-station officer BLOCKED
    assert client.get(f"/api/core/common-cases/{cid}/financial", headers=mdu_io).status_code == 403

    fin = client.get(f"/api/core/common-cases/{cid}/financial", headers=chn_io).json()
    rec = fin["reconciliation"]
    assert rec["balanced"] is True
    assert rec["layer1_reported"] == "40000.00"
    assert rec["held"] == "25000.00"
    assert rec["seized"] == "15000.00"
    assert "UNAVAILABLE" in fin["cfcfrms_api_status"]
    assert len(fin["competing_claims"]) == 1
    assert fin["competing_claims"][0]["victims"] == ["VICTIM-01", "VICTIM-02"]
    assert fin["grievances"] and fin["grievances"][0]["auto_allocated"] is False

    # Update account hold status & add grievance (never auto-allocates)
    assert client.post(
        f"/api/core/common-cases/{cid}/financial/account-status",
        json={"identifier": "newmule@okdemo", "status": "HOLD_REQUESTED"},
        headers=chn_io,
    ).status_code == 200
    g = client.post(
        f"/api/core/common-cases/{cid}/financial/grievances",
        json={"account_identifier": "newmule@okdemo", "stage": "PROPORTIONALITY_REVIEW", "applicant_note": "Synthetic request"},
        headers=chn_io,
    )
    assert g.status_code == 200 and g.json()["auto_allocated"] is False


def test_fr_case_types_multi_jurisdiction_duplicates_and_redaction(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")

    # Distinct record type + multi-jurisdiction tags
    cr = client.post(
        "/api/core/common-cases",
        json={
            "station_id": "SYN-TN-CHN-01",
            "title": "Synthetic UPI Phishing Triage Clone",
            "record_type": "FIR_CASE",
            "secondary_jurisdictions": ["MADURAI", "AVADI"],
        },
        headers=chn_io,
    )
    assert cr.status_code == 200
    assert cr.json()["case"]["record_type"] == "FIR_CASE"
    assert cr.json()["case"]["secondary_jurisdictions"] == ["MADURAI", "AVADI"]

    # Duplicate detection finds candidate, never auto-merges
    dup = client.get("/api/core/common-cases/duplicates?title=Synthetic UPI Phishing Triage", headers=chn_io).json()
    assert dup["auto_merged"] is False and len(dup["candidates"]) >= 1

    # Redacted vs full form PDF export
    cid = cr.json()["case"]["case_id"]
    f = client.post(
        f"/api/core/common-cases/{cid}/forms",
        json={"form_type": "COMPLAINT_INTELLIGENCE_INTAKE", "payload": {"contact": "+91 9840123456", "upi": "suspect@okaxis", "account": "123456789012"}},
        headers=chn_io,
    ).json()["form"]
    fid = f["form_id"]
    full_pdf = client.get(f"/api/core/forms/{fid}/export?fmt=pdf&redacted=false", headers=chn_io)
    assert full_pdf.status_code == 200 and full_pdf.headers["x-redacted"] == "false"
    red_pdf = client.get(f"/api/core/forms/{fid}/export?fmt=pdf&redacted=true", headers=chn_io)
    assert red_pdf.status_code == 200 and red_pdf.headers["x-redacted"] == "true" and red_pdf.content.startswith(b"%PDF")


def test_fr_auth_mfa_p1_mapping_and_citizen_attachment_scan(client: TestClient):
    patrol = _hdr(client, "patrol@demo.local")

    # MFA step-up stub
    assert client.post("/api/core/auth/mfa-verify", json={"otp_code": "000000"}, headers=patrol).status_code == 403
    ok_mfa = client.post("/api/core/auth/mfa-verify", json={"otp_code": "123456"}, headers=patrol)
    assert ok_mfa.status_code == 200 and ok_mfa.json()["verified"] is True

    # P1 CSV column mapping preview
    csv_raw = b"Acknowledgement No,Date,District,Crime Additional Information\nACK-1,2026-12-23,Chennai,Test phishing\n"
    mp = client.post("/api/a/imports/preview-mapping", files={"file": ("sample.csv", io.BytesIO(csv_raw), "text/csv")}, headers=patrol)
    assert mp.status_code == 200
    assert mp.json()["suggested_mapping"]["ncrp_ref"] == "Acknowledgement No"
    assert mp.json()["suggested_mapping"]["narrative"] == "Crime Additional Information"

    # Citizen unsafe attachment rejected (.apk), safe (.txt) accepted w/ SHA-256
    bad_att = client.post("/api/public/submissions/validate-attachment", files={"file": ("payload.apk", io.BytesIO(b"MZ"), "application/octet-stream")})
    assert bad_att.status_code == 400 and "UNSAFE_ATTACHMENT_EXT" in bad_att.text
    ok_att = client.post("/api/public/submissions/validate-attachment", files={"file": ("receipt.txt", io.BytesIO(b"Synthetic receipt"), "text/plain")})
    assert ok_att.status_code == 200 and len(ok_att.json()["sha256"]) == 64
