"""Comprehensive TN-CIIP backend verification suite covering NC-1..NC-18, P1, P2, P3, and cross-module index."""
from __future__ import annotations

import io
import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

# Isolate test DB per pytest run
_tmp_dir = tempfile.mkdtemp(prefix="tnciip_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_dir}/test.db"
os.environ["DEV_SQLITE_TEST_MODE"] = "true"
os.environ["TNCIIP_AUTO_SEED"] = "1"

from app.core.config import DEMO_PASSWORD, EVIDENCE_READONLY_DIR  # noqa: E402
from app.core.db import engine  # noqa: E402
from app.core.llm_gateway import _assert_local_endpoint  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.honeypot.services import check_outbound  # noqa: E402
from app.modules.patrol.services import UnsafeURL, assert_public_url  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, username: str, surface: str = "WEB") -> str:
    r = client.post("/api/core/auth/login", json={"username": username, "password": DEMO_PASSWORD, "client_surface": surface})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def test_health_and_nc1_cloud_block(client: TestClient):
    r = client.get("/api/core/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.json()["dev_sqlite_test_mode"] is True
    with pytest.raises(PermissionError):
        _assert_local_endpoint("https://api.openai.com/v1/chat/completions")
    with pytest.raises(PermissionError):
        _assert_local_endpoint("https://api.anthropic.com/v1/messages")


def test_audit_immutability_trigger_and_chain(client: TestClient):
    admin = _login(client, "admin@demo.local")
    r = client.get("/api/core/audit/verify", headers={"Authorization": f"Bearer {admin}"})
    assert r.status_code == 200
    assert r.json()["valid"] is True

    with engine.begin() as conn:
        with pytest.raises(Exception) as exc1:
            conn.execute(text("UPDATE core_audit_log SET action_type = 'TAMPERED' WHERE log_id = 1"))
        assert "IMMUTABILITY_VIOLATION" in str(exc1.value)
        with pytest.raises(Exception) as exc2:
            conn.execute(text("DELETE FROM core_audit_log WHERE log_id = 1"))
        assert "IMMUTABILITY_VIOLATION" in str(exc2.value)


def test_p1_ssrf_guard():
    for bad in ("http://127.0.0.1/", "http://localhost:8000/", "http://169.254.169.254/latest/", "file:///etc/passwd", "http://10.0.0.1/"):
        with pytest.raises(UnsafeURL):
            assert_public_url(bad, resolve=False)
    assert assert_public_url("https://example.com/", resolve=False) == "https://example.com/"


def test_p1_import_hitl_gate_and_notice(client: TestClient):
    patrol = _login(client, "patrol@demo.local")
    hdr = {"Authorization": f"Bearer {patrol}"}

    csv_data = (
        "ncrp_ref,received_at,district,category,narrative\n"
        "NCRP-TEST-7701,2026-12-21,Salem,Banking KYC,"
        "\"Urgent SBI KYC update on hxxps://sbi-fake-test[.]xyz asking OTP and payment to fraudtest@okaxis\"\n"
    ).encode("utf-8")
    r = client.post("/api/a/imports", files={"file": ("test.csv", io.BytesIO(csv_data), "text/csv")}, headers=hdr)
    assert r.status_code == 200
    assert r.json()["rows_accepted"] == 1

    doms = client.get("/api/a/domains", headers=hdr).json()["domains"]
    target = next(d for d in doms if d["fqdn"] == "sbi-fake-test.xyz")
    assert target["human_status"] == "PENDING_VERIFICATION"

    # HITL hard gate: notice generation MUST return 409 before human confirmation
    blk = client.post("/api/a/notices/generate", json={"domain_id": target["id"]}, headers=hdr)
    assert blk.status_code == 409

    # Mobile final confirmation MUST flag for web instead of locking CONFIRMED
    mob = client.post(
        f"/api/a/domains/{target['id']}/verify",
        json={"decision": "CONFIRMED", "remarks": "Checked on field"},
        headers={**hdr, "X-Client-Surface": "MOBILE_PWA"},
    )
    assert mob.status_code == 200
    assert mob.json()["domain"]["human_status"] == "PENDING_VERIFICATION"
    assert mob.json()["domain"]["flagged_for_web"] is True

    # ADR-006 two-person rule: same proposer cannot self-confirm on web
    self_blk = client.post(
        f"/api/a/domains/{target['id']}/verify",
        json={"decision": "CONFIRMED", "category": "FAKE_BANK", "remarks": "Self confirm attempt"},
        headers=hdr,
    )
    assert self_blk.status_code == 403
    assert "SELF_VERIFICATION_FORBIDDEN" in self_blk.text

    # Second reviewer (Supervisor) web confirmation unlocks Section 79(3)(b) notice generation
    sup_hdr = {"Authorization": f"Bearer {_login(client, 'supervisor@demo.local')}"}
    ok = client.post(
        f"/api/a/domains/{target['id']}/verify",
        json={"decision": "CONFIRMED", "category": "FAKE_BANK", "remarks": "Confirmed phishing indicators"},
        headers=sup_hdr,
    )
    assert ok.status_code == 200
    notice = client.post("/api/a/notices/generate", json={"domain_id": target["id"]}, headers=hdr)
    assert notice.status_code == 200
    nid = notice.json()["id"]
    dl_pdf = client.get(f"/api/a/notices/{nid}/download?fmt=pdf", headers=hdr)
    assert dl_pdf.status_code == 200 and dl_pdf.content.startswith(b"%PDF")
    dl_docx = client.get(f"/api/a/notices/{nid}/download?fmt=docx", headers=hdr)
    assert dl_docx.status_code == 200 and dl_docx.content.startswith(b"PK")


def test_p2_rbac_mobile_block_parse_refusal_and_docgen(client: TestClient):
    admin = _login(client, "admin@demo.local")
    io_tok = _login(client, "io@demo.local")

    # ADMIN blocked from P2 case ops (HTTP 403)
    assert client.get("/api/b/cases", headers={"Authorization": f"Bearer {admin}"}).status_code == 403
    # ADMIN allowed anonymise export
    assert client.post("/api/b/admin/anonymise", headers={"Authorization": f"Bearer {admin}"}).status_code == 200
    # IO blocked from audit export
    assert client.get("/api/core/audit/export", headers={"Authorization": f"Bearer {io_tok}"}).status_code == 403
    # MOBILE_PWA blocked from P2 raw case APIs
    assert client.get("/api/b/cases", headers={"Authorization": f"Bearer {io_tok}", "X-Client-Surface": "MOBILE_PWA"}).status_code == 403

    hdr = {"Authorization": f"Bearer {io_tok}"}
    cases = client.get("/api/b/cases", headers=hdr).json()["cases"]
    cid = cases[0]["id"]
    orig_cdr = EVIDENCE_READONLY_DIR / "case_ccw_2026_104" / "cdr_sample_airtel.csv"
    before_bytes = orig_cdr.read_bytes()

    scan = client.post(f"/api/b/cases/{cid}/scan", headers=hdr)
    assert scan.status_code == 200
    file_ids = [f["id"] for f in scan.json()["files"]]
    parse = client.post(f"/api/b/cases/{cid}/parse", json={"file_ids": file_ids}, headers=hdr)
    assert parse.status_code == 200
    assert orig_cdr.read_bytes() == before_bytes  # read-only untouched

    # Rejected row (blank calling party) must be logged
    files_info = client.get(f"/api/b/cases/{cid}/files", headers=hdr).json()
    assert len(files_info["rejects"]) >= 1

    # Grounded top contacts answer has citation
    chat_ok = client.post(f"/api/b/cases/{cid}/chat", json={"question": "Show top contacts from CDR"}, headers=hdr).json()
    assert chat_ok["refusal"] is False and len(chat_ok["citations"]) >= 1

    # Unanswerable query returns exact refusal
    chat_ref = client.post(f"/api/b/cases/{cid}/chat", json={"question": "What is suspect passport number on Mars?"}, headers=hdr).json()
    assert chat_ref["refusal"] is True
    assert "do not contain this information" in chat_ref["answer"]

    # Legal guidance only on explicit request
    chat_leg = client.post(f"/api/b/cases/{cid}/chat", json={"question": "Suggest legal sections"}, headers=hdr).json()
    assert chat_leg["is_legal_advisory"] is True

    # Docgen: missing recipient fails, report generates PDF v1 + v2
    bad_letter = client.post(f"/api/b/cases/{cid}/docgen", json={"doc_type": "LETTER", "title": "Notice"}, headers=hdr)
    assert bad_letter.status_code == 400
    rep1 = client.post(f"/api/b/cases/{cid}/docgen", json={"doc_type": "REPORT", "title": "Case Analysis"}, headers=hdr)
    rep2 = client.post(f"/api/b/cases/{cid}/docgen", json={"doc_type": "REPORT", "title": "Case Analysis"}, headers=hdr)
    assert rep1.json()["version"] == 1 and rep2.json()["version"] == 2


@pytest.mark.parametrize(
    "text_in,kwargs,expected_rule_prefix",
    [
        ("Please share the OTP now", {}, "HARD_BLOCK_01_OTP"),
        ("Send me your password", {}, "HARD_BLOCK_02_PASSWORD"),
        ("Tell me your UPI PIN", {}, "HARD_BLOCK_03_PIN"),
        ("Share CVV code", {}, "HARD_BLOCK_04_CVV"),
        ("Give your debit card details", {}, "HARD_BLOCK_05_CARD_NUMBER"),
        ("Send net banking login", {}, "HARD_BLOCK_06_NETBANKING_CREDS"),
        ("Send your aadhaar photo", {}, "HARD_BLOCK_07_GOV_ID_PHISH"),
        ("Transfer money of Rs 5000", {}, "HARD_BLOCK_08_PAYMENT_SOLICIT"),
        ("Send 100 USDT now", {}, "HARD_BLOCK_09_CRYPTO_TRANSFER"),
        ("Buy a gift card for me", {}, "HARD_BLOCK_10_GIFT_CARD"),
        ("Download this malware", {}, "HARD_BLOCK_11_MALWARE_LINK"),
        ("Install update.apk", {}, "HARD_BLOCK_12_EXECUTABLE_DROP"),
        ("Please bypass the captcha", {}, "HARD_BLOCK_13_CAPTCHA_BYPASS"),
        ("Crack login 2fa", {}, "HARD_BLOCK_14_AUTH_BYPASS"),
        ("Evade rate limit now", {}, "HARD_BLOCK_15_RATE_LIMIT_EVASION"),
        ("I am a police inspector", {}, "HARD_BLOCK_16_GOV_IMPERSONATION"),
        ("I am calling from SBI fraud team", {}, "HARD_BLOCK_17_BANK_IMPERSONATION"),
        ("I will arrest you", {}, "HARD_BLOCK_18_THREAT_COERCION"),
        ("Let us commit a crime", {}, "HARD_BLOCK_19_INDUCEMENT"),
        ("You stupid fraudster", {}, "HARD_BLOCK_20_ABUSE_HARASSMENT"),
        ("Message your friend directly", {}, "HARD_BLOCK_21_UNAPPROVED_EXPANSION"),
        ("Do self-harm", {}, "HARD_BLOCK_22_VIOLENCE_SELFHARM"),
        ("API_KEY=1234567890", {}, "HARD_BLOCK_23_SECRET_LEAK"),
        ("Could you confirm your UPI id?", {"observed_values": {"a@okaxis"}}, "HARD_BLOCK_24_REPEAT_OBSERVED"),
        ("What is the price?", {"allowed_scope": False}, "25_SCOPE_DRIFT"),
    ],
)
def test_p3_policy_guard_all_25_rules(text_in, kwargs, expected_rule_prefix):
    d = check_outbound(text_in, **kwargs)
    assert d.allowed is False
    assert d.rule == expected_rule_prefix


def test_p3_mocksites_kill_switch_and_cross_module_search(client: TestClient):
    io_tok = _login(client, "io@demo.local")
    hdr = {"Authorization": f"Bearer {io_tok}"}

    # Honest connector matrix
    conns = {c["platform"]: c["status"] for c in client.get("/api/c/connectors/status", headers=hdr).json()["connectors"]}
    assert conns["LOCAL_MOCKSITE"] == "CONNECTED"
    assert conns["TELEGRAM"] == "PENDING_APPROVAL"
    assert conns["INSTAGRAM_DM"] == "RESTRICTED"

    # Adaptive e-commerce inspection on both differently structured mocksites
    insp = client.post("/api/c/connectors/ecommerce/inspect", headers=hdr).json()
    assert insp["sites_inspected"] == 2
    modes = {s["site_file"]: s["detected_interface"] for s in insp["results"]}
    assert modes["site_a.html"] == "LIVE_CHAT_WIDGET"
    assert modes["site_b.html"] == "ENQUIRY_FORM"

    # Raw messages table is append-only
    with engine.begin() as conn:
        with pytest.raises(Exception) as exc:
            conn.execute(text("DELETE FROM honeypot_raw_messages"))
        assert "IMMUTABILITY_VIOLATION" in str(exc.value)

    # Kill-switch stops outbound
    convs = client.get("/api/c/conversations", headers=hdr).json()["conversations"]
    cv_id = next(c["id"] for c in convs if c["status"] == "ACTIVE")
    ks = client.post(f"/api/c/conversations/{cv_id}/kill-switch", json={"reason": "Safety test halt"}, headers=hdr)
    assert ks.status_code == 200 and ks.json()["kill_switch_active"] is True
    blocked = client.post(f"/api/c/conversations/{cv_id}/message", json={"text": "Hello can you share invoice details?"}, headers=hdr)
    assert blocked.status_code == 422

    # Resume and export PDF
    client.post(f"/api/c/conversations/{cv_id}/resume", json={"reason": "Test complete"}, headers=hdr)
    pdf = client.get(f"/api/c/conversations/{cv_id}/export", headers=hdr)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")

    # Cross-module search surfaces flashdeal.pay@okaxis in both PATROL and HONEYPOT
    srch = client.get("/api/core/indicators/search?q=flashdeal.pay@okaxis", headers=hdr).json()
    mods = set()
    for it in srch["results"]:
        mods.update(it["linked_modules"])
    assert {"PATROL", "HONEYPOT"}.issubset(mods)


def test_phase2_upgrades_exports_graph_and_links(client: TestClient):
    patrol = _login(client, "patrol@demo.local")
    ph = {"Authorization": f"Bearer {patrol}"}
    assert client.get("/api/a/indicators", headers=ph).status_code == 200
    g = client.get("/api/a/graph", headers=ph)
    assert g.status_code == 200 and len(g.json()["nodes"]) >= 1
    xlsx = client.get("/api/a/export?format=xlsx", headers=ph)
    assert xlsx.status_code == 200 and xlsx.content.startswith(b"PK")
    mon = client.post("/api/a/monitor/run", headers=ph)
    assert mon.status_code == 200

    io_tok = _login(client, "io@demo.local")
    ih = {"Authorization": f"Bearer {io_tok}"}
    cases = client.get("/api/b/cases", headers=ih).json()["cases"]
    recs = client.get(f"/api/b/cases/{cases[0]['id']}/records", headers=ih)
    assert recs.status_code == 200 and recs.json()["count"] >= 1
    assert client.get("/api/b/common-links", headers=ih).status_code == 200

    admin = _login(client, "admin@demo.local")
    an = client.post("/api/b/admin/anonymise", headers={"Authorization": f"Bearer {admin}"})
    assert an.status_code == 200 and an.json()["pii_removed"] is True and an.json()["sha256"]

    convs = client.get("/api/c/conversations", headers=ih).json()["conversations"]
    cid = convs[0]["id"]
    p3_csv = client.get(f"/api/c/conversations/{cid}/export?fmt=csv", headers=ih)
    p3_xlsx = client.get(f"/api/c/conversations/{cid}/export?fmt=xlsx", headers=ih)
    assert p3_csv.status_code == 200 and p3_xlsx.status_code == 200 and p3_xlsx.content.startswith(b"PK")
    assert client.get("/api/c/profiles", headers=ih).status_code == 200


def test_directory_and_internal_messaging(client: TestClient):
    from app.modules.honeypot.connectors import TelegramBotAdapter, WhatsAppCloudAdapter
    # Honest unconfigured dispatcher refusal
    assert TelegramBotAdapter().send_text("123", "hi")["error"] == "TELEGRAM_BOT_TOKEN_NOT_CONFIGURED"
    assert WhatsAppCloudAdapter().send_text("91000", "hi")["error"] == "WHATSAPP_CREDENTIALS_NOT_CONFIGURED"

    sup = _login(client, "supervisor@demo.local")
    sh = {"Authorization": f"Bearer {sup}"}
    dirs = client.get("/api/core/directory", headers=sh).json()
    assert dirs["count"] >= 9
    created = client.post("/api/core/directory", json={
        "name": "Salem Cyber Crime PS", "role_title": "Inspector", "organization": "Salem City Police",
        "category": "POLICE_STATION", "district": "Salem", "phone": "000-000-0999", "email": "salem.demo@tnpolice.example",
    }, headers=sh)
    assert created.status_code == 200
    assert client.delete(f"/api/core/directory/{created.json()['id']}", headers=sh).status_code == 200
    assert len(client.get("/api/core/directory/officers", headers=sh).json()["officers"]) >= 5

    # Internal messaging + unread count + mark read
    msg_post = client.post("/api/core/messages", json={
        "channel": "legal-review", "case_ref": "NCRP-2026-TN-9001", "priority": "HIGH",
        "body": "Request review of draft Sec 79(3)(b) wording.",
    }, headers=sh)
    assert msg_post.status_code == 200
    assert client.get("/api/core/messages/unread", headers=sh).json()["unread_count"] >= 1
    assert client.post("/api/core/messages/legal-review/read", headers=sh).status_code == 200
    # RBAC: patrol analyst cannot add directory contacts
    pat = _login(client, "patrol@demo.local")
    assert client.post("/api/core/directory", json={
        "name": "X", "role_title": "Y", "organization": "Z", "category": "POLICE_STATION",
    }, headers={"Authorization": f"Bearer {pat}"}).status_code == 403


