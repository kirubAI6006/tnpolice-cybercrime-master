"""P1 isolated site capture: containment flags, hostile-output handling, evidence integrity, and cross-site patterns."""
from __future__ import annotations

import base64
import json
import os
import sys
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

_tmp = tempfile.mkdtemp(prefix="tnciip_capture_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["DEV_SQLITE_TEST_MODE"] = "true"
os.environ["TNCIIP_AUTO_SEED"] = "1"

from app.core.config import DEMO_PASSWORD  # noqa: E402
from app.core.db import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.patrol import capture_routes, patterns, sandbox  # noqa: E402
from app.modules.patrol.models import PatrolCapture, PatrolDomain  # noqa: E402

WORKER = Path(__file__).resolve().parents[3] / "services" / "capture-worker"
PNG = b"\x89PNG\r\n\x1a\n" + b"synthetic"
READY = {"ready": True, "runtime": "docker", "image": "test"}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def captures_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(capture_routes, "CAPTURES_DIR", tmp_path)
    return tmp_path


def _auth(client, who="patrol@demo.local"):
    r = client.post("/api/core/auth/login", json={"username": who, "password": DEMO_PASSWORD, "client_surface": "WEB"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _import(client, h, ref, narrative):
    r = client.post("/api/a/imports", headers=h, files={"file": ("n.csv", f'ncrp_ref,district,narrative\n{ref},Chennai,"{narrative}"\n', "text/csv")})
    assert r.json()["rows_accepted"] == 1, r.text


def _domain(client, h, fqdn):
    return next(d for d in client.get("/api/a/domains", headers=h).json()["domains"] if d["fqdn"] == fqdn)


def _page(host, **over):
    base = {"schema": 1, "status": "CAPTURED", "requested_url": f"https://{host}/", "final_url": f"https://{host}/kyc", "http_status": 200,
            "title": "SBI KYC", "text": "State Bank of India. Your account will be blocked. Pay to fee@okaxis immediately.",
            "forms": [{"action": f"https://{host}/s", "method": "post", "fields": [{"type": "password", "name": "pw"}, {"type": "text", "name": "otp"}]}],
            "trackers": ["G-SHARED1234"], "screenshot_b64": base64.b64encode(PNG).decode(), "html_b64": base64.b64encode(b"<script>x</script>").decode()}
    return json.dumps({**base, **over}).encode()


def _fake(monkeypatch, raw, log="", intel=None):
    seen = []

    def open_site(url, host, device="desktop"):
        seen.append((url, host, device))
        return {"browser": raw(host) if callable(raw) else raw, "proxy_log": log, "intel": intel or {}, "sandbox": {"runtime": "fake"}}

    monkeypatch.setattr(sandbox, "readiness", lambda: READY)
    monkeypatch.setattr(sandbox, "open_site", open_site)
    return seen


def test_browser_container_is_locked_down():
    cmd = sandbox.browser_command("docker", "b", "isolated-net")
    joined = " ".join(cmd)
    for flag in ("--rm", "--read-only", "--cap-drop ALL", "no-new-privileges", "seccomp=", "--pids-limit", "--memory", "--log-driver none", "--network isolated-net", "--pull never"):
        assert flag in joined, flag
    for forbidden in ("-v", "--volume", "--mount", "--privileged", "--env", "-e", "-p", "--cap-add"):
        assert forbidden not in cmd, forbidden
    assert sandbox.SECCOMP.exists()
    assert "USER pwuser" in (WORKER / "Dockerfile").read_text()


def test_browser_network_is_internal_and_everything_is_removed(monkeypatch):
    calls = []

    class Done:
        returncode, stderr = 0, ""
        stdout = '{"action": "READY"}'

    monkeypatch.setattr(sandbox, "readiness", lambda: READY)
    monkeypatch.setattr(sandbox, "_runtime", lambda: "docker")
    monkeypatch.setattr(sandbox.subprocess, "run", lambda cmd, **k: calls.append(cmd) or Done())

    def boom(*a):
        raise sandbox.SandboxError("OUTPUT_TOO_LARGE")

    monkeypatch.setattr(sandbox, "_run_capped", boom)
    with pytest.raises(sandbox.SandboxError):
        sandbox.open_site("https://x.example/", "x.example")
    created = next(c for c in calls if c[1:4] == ["network", "create", "--internal"])[4]
    assert calls[-2][1:3] == ["rm", "-f"] and len(calls[-2]) == 6
    assert calls[-1] == ["docker", "network", "rm", created]


def test_output_cap_and_timeout():
    with pytest.raises(sandbox.SandboxError, match="OUTPUT_TOO_LARGE"):
        old, sandbox.MAX_OUTPUT = sandbox.MAX_OUTPUT, 1000
        try:
            sandbox._run_capped([sys.executable, "-c", "import sys\nwhile 1: sys.stdout.write('x'*999)"], b"", 20)
        finally:
            sandbox.MAX_OUTPUT = old
    assert sandbox._run_capped([sys.executable, "-c", "import time; time.sleep(30)"], b"", 1) == b""


def test_address_guard_blocks_internal_and_tunnelled_ranges():
    sys.path.insert(0, str(WORKER))
    try:
        import netguard
    finally:
        sys.path.remove(str(WORKER))
    for bad in ("10.0.0.1", "127.0.0.1", "169.254.169.254", "100.64.0.1", "192.168.1.1", "::1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2002:a00:1::", "fd00::1", "224.0.0.1"):
        assert not netguard.is_public(bad), bad
    assert netguard.is_public("8.8.8.8") and netguard.is_public("2606:4700::1111")


@pytest.mark.parametrize("raw", [
    b"", b"not json", b"[]", b'{"status": "CONFIRMED"}', json.dumps({"status": "CAPTURED", "title": "x" * 501}).encode(),
    json.dumps({"status": "CAPTURED", "screenshot_b64": base64.b64encode(b"<svg onload=x>").decode()}).encode(),
    json.dumps({"status": "CAPTURED", "favicon_sha256": "../../etc"}).encode()])
def test_hostile_worker_output_is_rejected(raw):
    with pytest.raises(sandbox.SandboxError):
        sandbox.parse_result(raw)


def test_nothing_is_opened_or_hashed_when_sandbox_is_not_ready(client, monkeypatch):
    monkeypatch.delenv("CAPTURE_SANDBOX_ENABLED", raising=False)
    monkeypatch.setattr(sandbox, "open_site", lambda *a, **k: pytest.fail("site must not be opened"))
    h = _auth(client)
    d = client.get("/api/a/domains", headers=h).json()["domains"][0]
    r = client.post(f"/api/a/domains/{d['id']}/capture", headers=h).json()
    assert r["status"] == "NOT_RUN_OFFLINE" and r["sandbox"]["reason"] == "CAPTURE_DISABLED"
    assert r["domain"]["capture_sha256"] is None
    with SessionLocal() as db:  # rows written by the old placeholder must not surface as evidence either
        db.get(PatrolDomain, d["id"]).capture_sha256 = "a" * 64
        db.commit()
    assert client.get(f"/api/a/domains/{d['id']}", headers=h).json()["capture_sha256"] is None


def test_capture_evidence_signals_and_tamper_check(client, monkeypatch, captures_dir):
    h = _auth(client)
    _import(client, h, "CAP-1", "SMS link hxxps://yono-verify-one[.]top/Kyc/Login?id=Ab9 asked for OTP")
    d = _domain(client, h, "yono-verify-one.top")
    seen = _fake(monkeypatch, _page)
    assert client.post(f"/api/a/domains/{d['id']}/capture", headers=h, json={"url": "https://elsewhere.example/"}).status_code == 400
    assert client.post(f"/api/a/domains/{d['id']}/capture", headers=_auth(client, "legal@demo.local")).status_code == 403
    assert client.post(f"/api/a/domains/{d['id']}/capture", headers=h).json()["status"] == "QUEUED"
    assert seen == [("https://yono-verify-one.top/Kyc/Login?id=Ab9", "yono-verify-one.top", "desktop")]  # path and case kept

    cap = client.get(f"/api/a/domains/{d['id']}/captures", headers=h).json()["captures"][0]
    assert cap["finished_at"].endswith("+00:00")
    assert cap["status"] == "CAPTURED" and [p["code"] for p in cap["patterns"]] == ["PAT-01"]
    assert {"CREDENTIAL_FORM", "OTP_FORM", "BRAND_IMPERSONATION", "UPI_PAYMENT"} <= set(cap["signals"])
    dom = _domain(client, h, "yono-verify-one.top")
    assert dom["capture_sha256"] == cap["screenshot_sha256"] and {"WEB-06", "WEB-07"} <= set(dom["website_flags"])
    assert dom["human_status"] == "PENDING_VERIFICATION"  # a capture never verifies anything by itself

    shot = client.get(f"/api/a/captures/{cap['id']}/screenshot", headers=h)
    assert shot.content == PNG and shot.headers["cache-control"] == "no-store"
    html = client.get(f"/api/a/captures/{cap['id']}/html", headers=h)
    assert html.headers["content-type"].startswith("text/plain") and "attachment" in html.headers["content-disposition"]
    assert client.get(f"/api/a/captures/{cap['id']}/screenshot").status_code in (401, 403)
    f = captures_dir / cap["id"] / "screenshot.png"
    f.chmod(0o640)
    f.write_bytes(PNG + b"!")
    assert client.get(f"/api/a/captures/{cap['id']}/screenshot", headers=h).status_code == 409


def test_blocked_and_failed_visits_are_recorded_honestly(client, monkeypatch):
    h = _auth(client)
    _import(client, h, "CAP-2", "Site https://internal-pointer.top asked for payment")
    d = _domain(client, h, "internal-pointer.top")
    log = '{"host": "internal-pointer.top", "port": 443, "action": "BLOCK", "reason": "NON_PUBLIC_ADDRESS"}\njunk\n'
    _fake(monkeypatch, _page("internal-pointer.top", status="ACCESS_DENIED", http_status=403), log)
    client.post(f"/api/a/domains/{d['id']}/capture", headers=h)
    cap = client.get(f"/api/a/domains/{d['id']}/captures", headers=h).json()["captures"][0]
    assert cap["status"] == "BLOCKED_PRIVATE_TARGET" and cap["screenshot_sha256"] is None and cap["signals"] == {}
    _fake(monkeypatch, b"garbage")
    client.post(f"/api/a/domains/{d['id']}/capture", headers=h)
    cap = client.get(f"/api/a/domains/{d['id']}/captures", headers=h).json()["captures"][0]
    assert cap["status"] == "SANDBOX_ERROR" and "MALFORMED_RESULT" in cap["error_detail"]
    with SessionLocal() as db:
        db.add(PatrolCapture(domain_id=d["id"], requested_url="x", status="RUNNING"))
        db.commit()
    assert client.post(f"/api/a/domains/{d['id']}/capture", headers=h).status_code == 409


def test_sites_sharing_traits_are_grouped_and_payment_change_alerts(client, monkeypatch):
    h = _auth(client)
    for i, host in enumerate(("kit-alpha.top", "kit-beta.top", "loner.top")):
        _import(client, h, f"GRP-{i}", f"Reported https://{host} page")
        _fake(monkeypatch, lambda x: _page(x, text="hello", trackers=[] if x == "loner.top" else ["G-GROUP00001"]))
        client.post(f"/api/a/domains/{_domain(client, h, host)['id']}/capture", headers=h)
    out = client.get("/api/a/patterns", headers=h).json()
    group = next(c for c in out["clusters"] if "kit-alpha.top" in c["domains"])
    assert group["domains"] == ["kit-alpha.top", "kit-beta.top"] and group["complaint_count"] == 2
    reason = group["links"][0]["reasons"][0]
    assert reason["kind"] == "TRACKER_ID" and all(s.startswith("capture:") for s in reason["sources"])
    assert "possible relationship only" in out["relationship_note"]
    ref = out["ncrb_reference"]
    assert ref["year"] == 2023 and round(100 * ref["motives"]["FRAUD"]["cases"] / ref["total_cyber_cases"], 1) == 68.9

    d = _domain(client, h, "loner.top")
    for upi in ("one@okaxis", "two@okaxis"):
        _fake(monkeypatch, _page("loner.top", text=f"pay {upi}"))
        client.post(f"/api/a/domains/{d['id']}/capture", headers=h)
    alerts = [a for a in client.get("/api/a/monitor/alerts", headers=h).json()["alerts"] if a["domain_fqdn"] == "loner.top"]
    assert any(a["change_type"] == "PAYMENT_IDENTIFIER_CHANGED" and "one@okaxis -> two@okaxis" in a["summary"] for a in alerts)


def test_clustering_ignores_weak_and_widespread_traits():
    weak = [("a.top", "NS", "ns1.x", "s"), ("b.top", "NS", "ns1.x", "s"), ("a.top", "IP", "8.8.8.8", "s"), ("b.top", "IP", "8.8.8.8", "s")]
    assert patterns.build_clusters(weak) == []
    many = [(f"d{i}.top", "UPI", "x@ybl", "s") for i in range(26)]
    assert patterns.build_clusters(many) == []
    assert len(patterns.build_clusters(many[:25])[0]["domains"]) == 25
    images = [(d, "ASSET_SHA256", str(i) * 64, "s") for d in ("a.top", "b.top") for i in range(9)]
    assert patterns.build_clusters(images) == []  # nine shared images count once


def test_official_site_is_not_flagged_as_impersonation():
    page = sandbox.PageResult(status="CAPTURED", title="State Bank of India", text="YONO SBI login", final_url="https://www.onlinesbi.sbi/",
                              forms=[{"fields": [{"type": "password", "name": "pw"}]}])
    assert "BRAND_IMPERSONATION" not in patterns.derive_signals(page, "onlinesbi.sbi", {})
    assert "BRAND_IMPERSONATION" in patterns.derive_signals(page.model_copy(update={"final_url": "https://onlinesbi.sbi.evil.top/"}), "onlinesbi.sbi.evil.top", {})
