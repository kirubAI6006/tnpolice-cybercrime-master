"""Comprehensive pytest suite for Phases 1–7 (Intake, Bank, Telecom, Crypto/Alerts/Geo, 10 AI Specialists, 21-Sec Report PDF/DOCX, Help & Learning Centre CMS)."""
from __future__ import annotations

from decimal import Decimal
from fastapi.testclient import TestClient

from app.core.db import SessionLocal, init_db
from app.main import app
from app.seed import seed_all

init_db()
with SessionLocal() as _db:
    seed_all(_db)


def _login(client: TestClient, username: str) -> dict[str, str]:
    r = client.post("/api/core/auth/login", json={"username": username, "password": "ChangeMe-Demo-2026"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _chn_case(client: TestClient, hdr: dict[str, str]) -> str:
    cases = client.get("/api/core/common-cases", headers=hdr).json()["cases"]
    return next(c["case_id"] for c in cases if c["case_ref"] == "TN-SYN-CHN-2026-0001")


def test_phase1_intake_autodetect_duplicates_and_no_double_counting():
    client = TestClient(app)
    io_h = _login(client, "chn.io@demo.local")
    cid = _chn_case(client, io_h)

    csv_text = "\n".join([
        "Debit Account,Beneficiary,Txn Amount,Payment Mode,Ref,Layer",
        "ACCT-SYN-L3-7721,NEW-WALLET-P1,1100.00,IMPS,UTR-P1-UNIQUE-01,4",
        "ACCT-SYN-L3-7721,NEW-WALLET-DUP,1100.00,IMPS,UTR-P1-UNIQUE-01,4",
        ",MISSING-SRC,500.00,UPI,UTR-P1-BAD,4",
    ])
    pv = client.post(f"/api/core/common-cases/{cid}/intake/preview", headers=io_h, json={"file_name": "ncrp_var.csv", "csv_text": csv_text})
    assert pv.status_code == 200, pv.text
    assert pv.json()["detected_mapping"]["source_identifier"] == "Debit Account"
    assert len(pv.json()["duplicate_warnings"]) == 1

    cm = client.post(f"/api/core/common-cases/{cid}/intake/commit", headers=io_h, json={"file_name": "ncrp_var.csv", "csv_text": csv_text, "default_layer_no": 4})
    assert cm.status_code == 200, cm.text
    assert cm.json()["rows_accepted"] == 1
    assert cm.json()["duplicates_flagged"] == 1
    assert cm.json()["rows_rejected"] == 1

    calc = client.get(f"/api/core/common-cases/{cid}/financial/calculations", headers=io_h)
    assert calc.status_code == 200
    m = calc.json()["metrics"]
    assert calc.json()["double_counting_prevented"] is True
    assert Decimal(m["reported_victim_loss"]) == Decimal("40000.00")
    assert Decimal(m["gross_throughput_all_layers"]) > Decimal(m["reported_victim_loss"])
    assert Decimal(m["total_atm_withdrawals"]) >= Decimal("5500.00")


def test_phases_2_3_4_bank_telecom_crypto_alerts_and_geospatial():
    client = TestClient(app)
    io_h = _login(client, "chn.io@demo.local")
    sup_h = _login(client, "chn.sup@demo.local")
    cid = _chn_case(client, io_h)

    # Phase 2: Bank Investigation & 7-step lifecycle w/ 2-person approval
    bi = client.get(f"/api/core/common-cases/{cid}/bank-investigation", headers=io_h)
    assert bi.status_code == 200 and len(bi.json()["account_profiles"]) >= 2
    nr = client.post(
        f"/api/core/common-cases/{cid}/bank-investigation/requests",
        headers=io_h,
        json={"request_type": "STATEMENT", "bank_name": "DemoBank", "account_identifier": "ACCT-SYN-L3-7721", "amount_involved": "16500.00", "justification": "Full statement needed for L3 hub."},
    )
    assert nr.status_code == 200
    rid = nr.json()["req_id"]
    assert client.post(f"/api/core/bank-investigation/requests/{rid}/advance", headers=io_h).status_code == 403
    adv = client.post(f"/api/core/bank-investigation/requests/{rid}/advance", headers=sup_h)
    assert adv.status_code == 200 and adv.json()["lifecycle_stage"] == "APPROVAL"

    # Phase 3: Telecom Investigation
    tel = client.get(f"/api/core/common-cases/{cid}/telecom", headers=io_h)
    assert tel.status_code == 200
    assert "does NOT establish" in tel.json()["attribution_caveat"]
    assert len(tel.json()["correlations"]) >= 2

    # Phase 4: Crypto Wallets, Movement Alerts & Geospatial Uncertainty
    cw = client.get(f"/api/core/common-cases/{cid}/crypto-wallets", headers=io_h)
    assert cw.status_code == 200 and len(cw.json()["wallets"]) >= 2
    ma = client.get(f"/api/core/common-cases/{cid}/movement-alerts", headers=io_h)
    assert ma.status_code == 200 and len(ma.json()["alerts"]) >= 2
    ack = client.post(f"/api/core/movement-alerts/{ma.json()['alerts'][0]['alert_id']}/ack", headers=io_h)
    assert ack.status_code == 200 and ack.json()["ack_status"] == "ACKNOWLEDGED"

    geo = client.get(f"/api/core/common-cases/{cid}/geospatial", headers=io_h)
    assert geo.status_code == 200 and len(geo.json()["points"]) >= 3
    assert all(p["caveat_note"] for p in geo.json()["points"])


def test_phases_5_6_7_ai_specialists_21sec_report_and_help_centre_cms():
    client = TestClient(app)
    io_h = _login(client, "chn.io@demo.local")
    sup_h = _login(client, "supervisor@demo.local")
    cid = _chn_case(client, io_h)

    # Phase 5: 10 AI Specialists + EN/TA correlation + refusal
    sp = client.get("/api/core/ai/specialists", headers=io_h)
    assert sp.status_code == 200 and sp.json()["count"] == 10
    atm_q = client.post(f"/api/core/common-cases/{cid}/ai/correlate", headers=io_h, json={"question": "Which accounts have ATM withdrawals?"})
    assert atm_q.status_code == 200 and atm_q.json()["refusal"] is False and "5500.00" in atm_q.json()["answer"]
    ta_q = client.post(f"/api/core/common-cases/{cid}/ai/correlate", headers=io_h, json={"question": "பணப் பாதை சுருக்கம் காட்டு"})
    assert ta_q.status_code == 200 and ta_q.json()["refusal"] is False
    unk_q = client.post(f"/api/core/common-cases/{cid}/ai/correlate", headers=io_h, json={"question": "Who won the cricket match on Pluto?"})
    assert unk_q.status_code == 200 and unk_q.json()["refusal"] is True

    # Phase 6: 21-Section Investigation Report JSON + PDF + DOCX
    rep = client.get(f"/api/core/common-cases/{cid}/investigation-report", headers=io_h)
    assert rep.status_code == 200 and rep.json()["section_count"] == 21
    pdf = client.get(f"/api/core/common-cases/{cid}/investigation-report/download?format=pdf", headers=io_h)
    assert pdf.status_code == 200 and len(pdf.headers.get("X-Artifact-SHA256", "")) == 64
    docx = client.get(f"/api/core/common-cases/{cid}/investigation-report/download?format=docx", headers=io_h)
    assert docx.status_code == 200 and len(docx.headers.get("X-Artifact-SHA256", "")) == 64

    # Phase 7: Help & Learning Centre (12 categories, search, CMS versioning, RBAC)
    hc = client.get("/api/core/help/articles", headers=io_h)
    assert hc.status_code == 200 and hc.json()["count"] >= 12
    hp = client.get("/api/core/help/articles/honeypot-engagement", headers=io_h)
    assert hp.status_code == 200 and len(hp.json()["article"]["tutorial"]["steps"]) == 10
    # IO cannot edit CMS -> 403
    assert client.post("/api/core/help/articles", headers=io_h, json={"slug": "test-cms", "category_title": "Test", "title": "Test Title", "description": "Test desc"}).status_code == 403
    # Supervisor saves v1 -> v2 (preserves versions) -> approves
    s1 = client.post("/api/core/help/articles", headers=sup_h, json={"slug": "sop-demo-guide", "category_no": 13, "category_title": "SOP", "title": "Demo SOP v1", "description": "First version", "content_class": "OFFICIAL_GUIDANCE"})
    assert s1.status_code == 200 and s1.json()["version_no"] == 1
    s2 = client.post("/api/core/help/articles", headers=sup_h, json={"slug": "sop-demo-guide", "category_no": 13, "category_title": "SOP", "title": "Demo SOP v2", "description": "Second version", "content_class": "OFFICIAL_GUIDANCE"})
    assert s2.status_code == 200 and s2.json()["version_no"] == 2
    hist = client.get("/api/core/help/articles/sop-demo-guide", headers=sup_h).json()["versions"]
    assert len(hist) == 2
    app_r = client.post("/api/core/help/articles/sop-demo-guide/approve", headers=sup_h)
    assert app_r.status_code == 200 and app_r.json()["approval_status"] == "PUBLISHED"
