"""Phase 3 Investigation Workbench acceptance tests (Annex A §2, §4-§6 & §33.4-33.5)."""
from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

_tmp = tempfile.mkdtemp(prefix="tnciip_p3wb_")
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/p3wb.db"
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


def test_p3_knowledge_base_index_and_rbac(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    legal = _hdr(client, "legal@demo.local")

    kb = client.get("/api/core/knowledge-base", headers=chn_io).json()
    assert kb["count"] >= 4
    assert all(r["verification_status"] == "UNVERIFIED_REFERENCE_INDEX" for r in kb["refs"])

    # Investigating Officer cannot publish reference entries
    assert client.post(
        "/api/core/knowledge-base",
        json={"category": "TN_STATE_REF", "title": "Unauthorized SOP", "issuing_authority": "Test", "summary": "Should block"},
        headers=chn_io,
    ).status_code == 403

    # Legal Cell can add reference index pointer
    ok = client.post(
        "/api/core/knowledge-base",
        json={"category": "TN_STATE_REF", "title": "Verified Legal Cell Checklist Slot", "issuing_authority": "TN Legal Cell", "summary": "Reference index entry awaiting approved circular PDF."},
        headers=legal,
    )
    assert ok.status_code == 200 and ok.json()["verification_status"] == "UNVERIFIED_REFERENCE_INDEX"


def test_p3_workbench_epistemic_tags_isolation_draft_and_5_views(client: TestClient):
    chn_io = _hdr(client, "chn.io@demo.local")
    mdu_io = _hdr(client, "mdu.io@demo.local")
    admin = _hdr(client, "admin@demo.local")

    chn_cases = client.get("/api/core/common-cases", headers=chn_io).json()["cases"]
    chn_case = next(c for c in chn_cases if c["case_ref"] == "TN-SYN-CHN-2026-0001")
    cid = chn_case["case_id"]

    # Cross-station officer BLOCKED from Chennai 5-view Investigation Map & claims
    assert client.get(f"/api/core/common-cases/{cid}/investigation-map", headers=mdu_io).status_code == 403
    assert client.post(
        f"/api/core/common-cases/{cid}/claims",
        json={"statement": "Cross inject", "epistemic_tag": "ALLEGED", "source_provenance": "Bad"},
        headers=mdu_io,
    ).status_code == 403

    # Central ADMIN BLOCKED from raw investigation map content
    assert client.get(f"/api/core/common-cases/{cid}/investigation-map", headers=admin).status_code == 403

    # Invalid epistemic tag rejected (400)
    bad_tag = client.post(
        f"/api/core/common-cases/{cid}/claims",
        json={"statement": "Unfounded guilt claim", "epistemic_tag": "GUILTY_AI", "source_provenance": "none"},
        headers=chn_io,
    )
    assert bad_tag.status_code == 400 and "INVALID_EPISTEMIC_TAG" in bad_tag.text

    # Missing source_provenance rejected (422)
    assert client.post(
        f"/api/core/common-cases/{cid}/claims",
        json={"statement": "Missing provenance claim", "epistemic_tag": "INFERRED", "source_provenance": ""},
        headers=chn_io,
    ).status_code == 422

    # Record valid CONTRADICTED claim
    cl = client.post(
        f"/api/core/common-cases/{cid}/claims",
        json={"statement": "Alternate timestamp conflicts with SMS screenshot.", "epistemic_tag": "CONTRADICTED", "source_provenance": "Synthetic telecom log row 3"},
        headers=chn_io,
    )
    assert cl.status_code == 200

    # Add entity + link metadata-only cross-module ref (M2 ID ref, no raw evidence)
    ent = client.post(
        f"/api/core/common-cases/{cid}/entities",
        json={"entity_kind": "WALLET", "label": "TY7mX9pL3kQvN2rW8cB4dF6hJ1sA5eU9zK", "epistemic_tag": "OBSERVED", "source_provenance": "Synthetic NCRP-2026-TN-9003"},
        headers=chn_io,
    )
    assert ent.status_code == 200
    xref = client.post(
        f"/api/core/common-cases/{cid}/cross-module-refs",
        json={"source_module": "M2_INVESTIGATE_REF", "external_ref_id": "CCW/2026/104", "metadata_note": "Metadata ID only; raw evidence stays offline in P2"},
        headers=chn_io,
    )
    assert xref.status_code == 200

    # Inspect 5-view Investigation Map
    imap = client.get(f"/api/core/common-cases/{cid}/investigation-map", headers=chn_io).json()
    views = imap["views"]
    assert set(views.keys()) == {"timeline", "entity_graph", "money_trail", "infra_location", "offence_matrix"}
    assert len(views["timeline"]) >= 4
    # Neutral entity kinds — zero 'accused' or 'offender' labels
    for n in views["entity_graph"]["nodes"]:
        assert "ACCUSED" not in n["kind"].upper() and "OFFENDER" not in n["kind"].upper()
    assert views["money_trail"]["reconciled"] is True
    assert views["infra_location"]["external_map_tiles"].startswith("DISABLED")
    assert views["offence_matrix"]["status"] == "Requires legal review"
    assert views["offence_matrix"]["suggested_sections"] == []
    assert views["offence_matrix"]["epistemic_counts"]["CONTRADICTED"] >= 1
    assert any(x["external_ref_id"] == "CCW/2026/104" for x in views["offence_matrix"]["cross_module_refs"])

    # Draft requisition from missing-info gap (never auto-sends)
    gap_id = views["offence_matrix"]["missing_info"][0]["gap_id"]
    dr = client.post(f"/api/core/common-cases/{cid}/missing-info/{gap_id}/draft-request", headers=chn_io).json()
    assert dr["status"] == "REQUEST_DRAFTED" and "DRAFT ONLY" in dr["draft_request_text"]

    # Audit events written
    logs = client.get("/api/core/audit", headers=admin).json()["events"]
    acts = {e["action_type"] for e in logs}
    for exp in ("KB_REFERENCE_ADDED", "CLAIM_RECORDED", "CROSS_MODULE_REF_LINKED", "REQUEST_DRAFT_CREATED"):
        assert exp in acts, f"Missing audit action: {exp}"
