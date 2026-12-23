"""Phase 2 Common Station Operations acceptance tests: Tasks/SLA, Escalations, Notifications, 13 Versioned Forms + PDF/DOCX, Metrics."""
from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

_tmp = tempfile.mkdtemp(prefix="tnciip_p2ops_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/p2ops.db"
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


def test_p2_tasks_isolation_sla_check_and_escalation(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    mdu_io = _hdr(client, "mdu.io@demo.local")
    admin = _hdr(client, "admin@demo.local")

    # Station isolation on tasks
    chn_tasks = client.get("/api/core/station-tasks", headers=chn_io).json()["tasks"]
    assert chn_tasks and all(t["station_id"] == "SYN-TN-CHN-01" for t in chn_tasks)
    mdu_tasks = client.get("/api/core/station-tasks", headers=mdu_io).json()["tasks"]
    assert mdu_tasks and all(t["station_id"] == "SYN-TN-MDU-01" for t in mdu_tasks)
    assert client.get("/api/core/station-tasks?station_id=SYN-TN-MDU-01", headers=chn_io).status_code == 403

    # Cross-station task creation blocked
    assert client.post(
        "/api/core/station-tasks",
        json={"station_id": "SYN-TN-MDU-01", "title": "Cross-station inject"},
        headers=chn_io,
    ).status_code == 403

    # SLA check detects seeded overdue Chennai task & emits CRITICAL notification idempotently
    sla1 = client.post("/api/core/station-tasks/check-sla", headers=chn_io).json()
    assert sla1["overdue_found"] >= 1 and sla1["alerts_emitted"] >= 1
    sla2 = client.post("/api/core/station-tasks/check-sla", headers=chn_io).json()
    assert sla2["alerts_emitted"] == 0

    # Escalate a Chennai task -> creates CRITICAL SLA_ESCALATION notification
    tid = chn_tasks[0]["task_id"]
    esc = client.post(f"/api/core/station-tasks/{tid}/escalate", json={"reason": "No bank reply past SLA"}, headers=chn_io)
    assert esc.status_code == 200 and esc.json()["task"]["escalated"] is True

    # Madurai officer CANNOT escalate Chennai task
    assert client.post(f"/api/core/station-tasks/{tid}/escalate", json={"reason": "Unauthorized"}, headers=mdu_io).status_code == 403

    # Notifications scoped strictly to station & read-all works
    notifs = client.get("/api/core/notifications", headers=chn_io).json()
    assert notifs["unread_count"] >= 2
    assert all(n["station_id"] == "SYN-TN-CHN-01" for n in notifs["notifications"])
    assert any(n["category"] == "SLA_ESCALATION" and n["severity"] == "CRITICAL" for n in notifs["notifications"])

    ra = client.post("/api/core/notifications/read-all", headers=chn_io).json()
    assert ra["marked"] >= 2
    assert client.get("/api/core/notifications", headers=chn_io).json()["unread_count"] == 0

    # Admin receives counts only for tasks
    adm = client.get("/api/core/station-tasks", headers=admin).json()
    assert adm["tasks"] == [] and adm["count"] >= 3


def test_p2_forms_version_pinning_two_person_approval_and_exports(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    chn_sup = _hdr(client, "chn.sup@demo.local")
    mdu_io = _hdr(client, "mdu.io@demo.local")
    admin = _hdr(client, "admin@demo.local")

    case = client.get("/api/core/common-cases", headers=chn_io).json()["cases"][0]
    cid = case["case_id"]
    assert case["template_version"] == "1.0.0"

    # Reject unknown form_type
    assert client.post(f"/api/core/common-cases/{cid}/forms", json={"form_type": "BOGUS_FORM"}, headers=chn_io).status_code == 400

    # Cross-station officer CANNOT view Chennai forms
    assert client.get(f"/api/core/common-cases/{cid}/forms", headers=mdu_io).status_code == 403

    # Create valid §32.4 form instance on v1.0.0 case
    cr = client.post(
        f"/api/core/common-cases/{cid}/forms",
        json={"form_type": "FINANCIAL_ANALYSIS", "payload": {"total_loss_inr": "25000.00", "notes": "Synthetic layer 1 trace"}},
        headers=chn_io,
    )
    assert cr.status_code == 200
    fid = cr.json()["form"]["form_id"]
    assert cr.json()["form"]["template_version"] == "1.0.0"

    # Central publishes template v2.0.0 — historical form MUST remain pinned at v1.0.0
    assert client.post(
        "/api/core/templates/publish",
        json={"version": "2.0.0", "change_note": "Major revision test"},
        headers=admin,
    ).status_code == 200

    # Edit draft increments revision_no while preserving template_version == 1.0.0
    upd = client.patch(
        f"/api/core/forms/{fid}",
        json={"payload": {"total_loss_inr": "25000.00", "notes": "Updated draft after v2.0.0 publish"}},
        headers=chn_io,
    )
    assert upd.status_code == 200
    assert upd.json()["form"]["revision_no"] == 2
    assert upd.json()["form"]["template_version"] == "1.0.0"

    # Submit form -> self-approval by submitter BLOCKED (403); supervisor approval SUCCEEDS
    assert client.post(f"/api/core/forms/{fid}/submit", headers=chn_io).status_code == 200
    # Even supervisor cannot self-approve a form they submitted
    sup_form = client.post(f"/api/core/common-cases/{cid}/forms", json={"form_type": "SUPERVISORY_APPROVAL", "payload": {"check": "self"}}, headers=chn_sup).json()["form"]
    client.post(f"/api/core/forms/{sup_form['form_id']}/submit", headers=chn_sup)
    self_app = client.post(f"/api/core/forms/{sup_form['form_id']}/approve", headers=chn_sup)
    assert self_app.status_code == 403 and "SELF_APPROVAL_FORBIDDEN" in self_app.text

    # Supervisor approves IO's submitted form -> immutable afterwards
    app_ok = client.post(f"/api/core/forms/{fid}/approve", headers=chn_sup)
    assert app_ok.status_code == 200 and app_ok.json()["form"]["status"] == "APPROVED"
    assert client.patch(f"/api/core/forms/{fid}", json={"payload": {"tamper": True}}, headers=chn_io).status_code == 409

    # PDF & DOCX exports return valid binaries stamped with pinned version + SHA-256
    pdf = client.get(f"/api/core/forms/{fid}/export?fmt=pdf", headers=chn_io)
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
    assert pdf.headers["x-template-version"] == "1.0.0"
    assert len(pdf.headers["x-artifact-sha256"]) == 64

    docx = client.get(f"/api/core/forms/{fid}/export?fmt=docx", headers=chn_io)
    assert docx.status_code == 200 and docx.content.startswith(b"PK")
    assert docx.headers["x-template-version"] == "1.0.0"


def test_p2_station_metrics_scoping(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    sup_all = _hdr(client, "supervisor@demo.local")
    admin = _hdr(client, "admin@demo.local")

    m_chn = client.get("/api/core/stations/metrics", headers=chn_io).json()
    assert m_chn["scope_mode"] == "STATION_SCOPED"
    assert [s["station_id"] for s in m_chn["stations"]] == ["SYN-TN-CHN-01"]

    m_sup = client.get("/api/core/stations/metrics", headers=sup_all).json()
    assert {s["station_id"] for s in m_sup["stations"]} >= {"SYN-TN-CHN-01", "SYN-TN-MDU-01"}

    m_adm = client.get("/api/core/stations/metrics", headers=admin).json()
    assert m_adm["scope_mode"] == "METADATA_ONLY_ADMIN"
    assert any(s["forms_approved"] >= 1 for s in m_adm["stations"])
