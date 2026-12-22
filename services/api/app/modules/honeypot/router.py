"""P3 Honeypot REST + WebSocket API (/api/c/*)."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.auth import require_roles
from app.core.config import EXPORTS_DIR, MOCKSITES_DIR
from app.core.db import get_db
from app.core.evidence import build_pdf_bytes, load_disclaimers, sha256_bytes, sha256_text
from app.core.models import User
from app.core.rules import index_indicator
from app.modules.honeypot.models import (
    HoneypotCase,
    HoneypotConnector,
    HoneypotConversation,
    HoneypotCorrelation,
    HoneypotExtractedIndicator,
    HoneypotPolicyEvent,
    HoneypotRawMessage,
)
from app.modules.honeypot.services import (
    adaptive_reply,
    check_inbound,
    check_outbound,
    classify_mo,
    inspect_mocksite_html,
)
from app.modules.patrol.services import extract_indicators

router = APIRouter(prefix="/api/c", tags=["honeypot-p3"])


class WSManager:
    def __init__(self) -> None:
        self.clients: list[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.clients.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.clients:
            self.clients.remove(ws)

    async def broadcast(self, event: dict) -> None:
        dead = []
        for ws in self.clients:
            try:
                await ws.send_json(event)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


ws_manager = WSManager()


class CreateCaseReq(BaseModel):
    complaint_ref: str
    sanction_ref: str = Field(min_length=3)
    fraud_category: str = "ECOMMERCE_FRAUD"
    target_handle: str
    platform: str = "LOCAL_MOCKSITE"
    objective: str


class SendMessageReq(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    sender_type: str = "INVESTIGATOR"  # COUNTERPARTY (demo sim) | INVESTIGATOR | AI_ASSISTANT


class ReasonReq(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class ReviewReq(BaseModel):
    decision: str  # ACCEPTED | REJECTED


class PolicyDryRunReq(BaseModel):
    text: str
    kill_switch: bool = False


def _sync_correlations(db: Session, conv: HoneypotConversation, ind_type: str, val: str) -> None:
    others = db.execute(
        select(HoneypotExtractedIndicator).where(
            HoneypotExtractedIndicator.indicator_type == ind_type,
            HoneypotExtractedIndicator.value == val,
            HoneypotExtractedIndicator.conversation_id != conv.id,
        )
    ).scalars().all()
    for o in others:
        oc = db.execute(select(HoneypotConversation).where(HoneypotConversation.id == o.conversation_id)).scalar_one_or_none()
        if not oc:
            continue
        exists = db.execute(
            select(HoneypotCorrelation).where(
                HoneypotCorrelation.indicator_value == val,
                HoneypotCorrelation.handle_a == conv.counterparty_handle,
                HoneypotCorrelation.handle_b == oc.counterparty_handle,
            )
        ).scalar_one_or_none()
        if not exists:
            db.add(
                HoneypotCorrelation(
                    indicator_value=val,
                    indicator_type=ind_type,
                    handle_a=conv.counterparty_handle,
                    platform_a=conv.platform,
                    handle_b=oc.counterparty_handle,
                    platform_b=oc.platform,
                    match_type="EXACT",
                    score=1.0,
                )
            )


    # Fuzzy correlation detection (Levenshtein <= 2, labelled weaker than EXACT)
    from app.modules.patrol.services import levenshtein
    all_other = db.execute(
        select(HoneypotExtractedIndicator).where(
            HoneypotExtractedIndicator.indicator_type == ind_type,
            HoneypotExtractedIndicator.conversation_id != conv.id,
        )
    ).scalars().all()
    for o in all_other:
        if o.value == val:
            continue
        dist = levenshtein(val.lower(), o.value.lower())
        if 0 < dist <= 2 and len(val) >= 6:
            oc = db.execute(select(HoneypotConversation).where(HoneypotConversation.id == o.conversation_id)).scalar_one_or_none()
            if not oc:
                continue
            exists = db.execute(
                select(HoneypotCorrelation).where(
                    HoneypotCorrelation.indicator_value == f"{val} ~ {o.value}",
                    HoneypotCorrelation.handle_a == conv.counterparty_handle,
                    HoneypotCorrelation.handle_b == oc.counterparty_handle,
                )
            ).scalar_one_or_none()
            if not exists:
                db.add(HoneypotCorrelation(
                    indicator_value=f"{val} ~ {o.value}",
                    indicator_type=ind_type,
                    handle_a=conv.counterparty_handle,
                    platform_a=conv.platform,
                    handle_b=oc.counterparty_handle,
                    platform_b=oc.platform,
                    match_type="FUZZY",
                    score=round(max(0.5, 1.0 - dist * 0.18), 2),
                ))


@router.post("/cases/{case_id}/approve")
def approve_case(case_id: str, user: User = Depends(require_roles("SUPERVISOR")), db: Session = Depends(get_db)):
    c = db.execute(select(HoneypotCase).where(HoneypotCase.id == case_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CASE_NOT_FOUND")
    c.status = "APPROVED"
    c.approved_by = user.user_id
    conv = db.execute(select(HoneypotConversation).where(HoneypotConversation.case_id == c.id)).scalar_one_or_none()
    if conv and conv.status == "AWAITING_APPROVAL":
        conv.status = "ACTIVE"
    db.commit()
    record_audit(db, module_name="HONEYPOT", action_type="CASE_APPROVED", user_id=user.user_id, actor_role=user.role, case_ref=c.complaint_ref)
    return {"case_id": c.id, "status": c.status}


@router.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws_manager.connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)


@router.get("/connectors/status")
def connector_status(_user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL", "ADMIN")), db: Session = Depends(get_db)):
    from app.modules.honeypot.connectors import all_connector_checks
    live_checks = all_connector_checks()
    for ch in live_checks:
        row = db.execute(select(HoneypotConnector).where(HoneypotConnector.platform == ch.platform)).scalar_one_or_none()
        if row:
            row.status = ch.status
            row.can_send = ch.can_send
            row.status_reason = ch.reason
            row.integration_mode = ch.mode
        else:
            db.add(HoneypotConnector(platform=ch.platform, status=ch.status, can_send=ch.can_send, status_reason=ch.reason, integration_mode=ch.mode))
    db.commit()
    rows = db.execute(select(HoneypotConnector).order_by(HoneypotConnector.platform.asc())).scalars().all()
    return {
        "connectors": [
            {
                "platform": c.platform,
                "status": c.status,
                "can_send": c.can_send,
                "status_reason": c.status_reason,
                "integration_mode": c.integration_mode,
            }
            for c in rows
        ],
        "note": "Honest status matrix (NC-12): unconfigured official APIs are never shown as CONNECTED.",
    }


@router.post("/connectors/ecommerce/inspect")
def inspect_ecommerce_mocksites(_user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR"))):
    results = []
    for name in ("site_a.html", "site_b.html"):
        p = MOCKSITES_DIR / name
        if p.exists():
            results.append(inspect_mocksite_html(p))
    return {"sites_inspected": len(results), "results": results}


@router.get("/cases")
def list_cases(_user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")), db: Session = Depends(get_db)):
    rows = db.execute(select(HoneypotCase).order_by(HoneypotCase.created_at.desc())).scalars().all()
    return {
        "cases": [
            {
                "id": c.id, "complaint_ref": c.complaint_ref, "sanction_ref": c.sanction_ref,
                "fraud_category": c.fraud_category, "target_handle": c.target_handle,
                "platform": c.platform, "objective": c.objective, "status": c.status,
            }
            for c in rows
        ]
    }


@router.post("/cases")
def create_case(body: CreateCaseReq, user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")), db: Session = Depends(get_db)):
    if db.execute(select(HoneypotCase).where(HoneypotCase.complaint_ref == body.complaint_ref)).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="COMPLAINT_REF_EXISTS")
    c = HoneypotCase(
        complaint_ref=body.complaint_ref.strip(),
        sanction_ref=body.sanction_ref.strip(),
        fraud_category=body.fraud_category,
        target_handle=body.target_handle.strip(),
        platform=body.platform.upper(),
        objective=body.objective.strip(),
        status="APPROVED" if user.role == "SUPERVISOR" else "PENDING_APPROVAL",
        created_by=user.user_id,
        approved_by=user.user_id if user.role == "SUPERVISOR" else None,
    )
    db.add(c)
    db.flush()
    conv = HoneypotConversation(
        case_id=c.id,
        platform=c.platform,
        counterparty_handle=c.target_handle,
        status="ACTIVE" if c.status == "APPROVED" else "AWAITING_APPROVAL",
        suggested_mo=c.fraud_category,
    )
    db.add(conv)
    db.commit()
    record_audit(db, module_name="HONEYPOT", action_type="CASE_CREATED", user_id=user.user_id, actor_role=user.role, case_ref=c.complaint_ref, details={"sanction_ref": c.sanction_ref, "status": c.status})
    return {"case_id": c.id, "conversation_id": conv.id, "status": c.status}


@router.get("/conversations")
def list_conversations(_user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")), db: Session = Depends(get_db)):
    rows = db.execute(select(HoneypotConversation).order_by(HoneypotConversation.updated_at.desc())).scalars().all()
    out = []
    for cv in rows:
        case = db.execute(select(HoneypotCase).where(HoneypotCase.id == cv.case_id)).scalar_one_or_none()
        last_msg = db.execute(
            select(HoneypotRawMessage).where(HoneypotRawMessage.conversation_id == cv.id).order_by(HoneypotRawMessage.sent_at.desc()).limit(1)
        ).scalar_one_or_none()
        out.append({
            "id": cv.id, "case_id": cv.case_id, "complaint_ref": case.complaint_ref if case else "",
            "sanction_ref": case.sanction_ref if case else "",
            "platform": cv.platform, "counterparty_handle": cv.counterparty_handle,
            "status": cv.status, "kill_switch_active": cv.kill_switch_active,
            "turns_today": cv.turns_today, "suggested_mo": cv.suggested_mo,
            "last_message": last_msg.body_text if last_msg else "",
            "updated_at": cv.updated_at.isoformat() if cv.updated_at else "",
        })
    return {"conversations": out}


@router.get("/conversations/{conv_id}")
def get_conversation(conv_id: str, _user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")), db: Session = Depends(get_db)):
    cv = db.execute(select(HoneypotConversation).where(HoneypotConversation.id == conv_id)).scalar_one_or_none()
    if not cv:
        raise HTTPException(status_code=404, detail="CONVERSATION_NOT_FOUND")
    msgs = db.execute(select(HoneypotRawMessage).where(HoneypotRawMessage.conversation_id == conv_id).order_by(HoneypotRawMessage.sent_at.asc())).scalars().all()
    inds = db.execute(select(HoneypotExtractedIndicator).where(HoneypotExtractedIndicator.conversation_id == conv_id)).scalars().all()
    pevs = db.execute(select(HoneypotPolicyEvent).where(HoneypotPolicyEvent.conversation_id == conv_id).order_by(HoneypotPolicyEvent.created_at.desc()).limit(20)).scalars().all()
    case = db.execute(select(HoneypotCase).where(HoneypotCase.id == cv.case_id)).scalar_one_or_none()
    return {
        "conversation": {
            "id": cv.id, "case_id": cv.case_id, "complaint_ref": case.complaint_ref if case else "",
            "sanction_ref": case.sanction_ref if case else "",
            "platform": cv.platform, "counterparty_handle": cv.counterparty_handle,
            "status": cv.status, "kill_switch_active": cv.kill_switch_active,
            "turns_today": cv.turns_today, "suggested_mo": cv.suggested_mo,
            "objective": case.objective if case else "",
        },
        "messages": [
            {
                "id": m.id, "direction": m.direction, "sender_type": m.sender_type,
                "platform_msg_id": m.platform_msg_id, "body_text": m.body_text,
                "sha256": m.sha256, "sent_at": m.sent_at.isoformat() if m.sent_at else "",
            }
            for m in msgs
        ],
        "indicators": [
            {
                "id": i.id, "source_msg_id": i.source_msg_id, "indicator_type": i.indicator_type,
                "value": i.value, "classification": i.classification, "confidence": i.confidence,
                "review_status": i.review_status,
            }
            for i in inds
        ],
        "policy_events": [
            {"id": p.id, "direction": p.direction, "rule_code": p.rule_code, "decision": p.decision, "reason": p.reason, "created_at": p.created_at.isoformat()}
            for p in pevs
        ],
    }


@router.post("/conversations/{conv_id}/message")
async def post_message(
    conv_id: str,
    body: SendMessageReq,
    request: Request,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    cv = db.execute(select(HoneypotConversation).where(HoneypotConversation.id == conv_id)).scalar_one_or_none()
    if not cv:
        raise HTTPException(status_code=404, detail="CONVERSATION_NOT_FOUND")
    case = db.execute(select(HoneypotCase).where(HoneypotCase.id == cv.case_id)).scalar_one_or_none()
    surface = (request.headers.get("x-client-surface") or "WEB").upper()

    if body.sender_type.upper() == "COUNTERPARTY":
        dec = check_inbound(body.text)
        db.add(HoneypotPolicyEvent(conversation_id=cv.id, direction="INBOUND", rule_code=dec.rule, decision="ALLOW" if dec.allowed else "QUARANTINE", reason=dec.reason))
        digest = sha256_text(f"IN|{cv.id}|{body.text}|{datetime.now(timezone.utc).isoformat()}")
        raw_msg = HoneypotRawMessage(
            conversation_id=cv.id, direction="INBOUND", sender_type="COUNTERPARTY",
            platform_msg_id=f"msg_{uuid4().hex[:10]}", body_text=body.text,
            raw_payload_json=json.dumps({"text": body.text, "quarantined": not dec.allowed}),
            sha256=digest,
        )
        db.add(raw_msg)
        db.flush()
        # Extract indicators linked to source_msg_id
        extracted = extract_indicators(body.text)
        for ex in extracted:
            ind_row = HoneypotExtractedIndicator(
                conversation_id=cv.id, source_msg_id=raw_msg.id,
                indicator_type=ex["indicator_type"], value=ex["normalized_value"],
                classification="OBSERVED", confidence=ex["confidence"],
            )
            db.add(ind_row)
            db.flush()
            _sync_correlations(db, cv, ex["indicator_type"], ex["normalized_value"])
            index_indicator(
                db, indicator_type=ex["indicator_type"], normalized_value=ex["normalized_value"],
                source_module="HONEYPOT", source_case_ref=case.complaint_ref if case else cv.id,
                source_record_id=ind_row.id,
                source_citation=f"P3 {cv.platform} {cv.counterparty_handle} · msg {raw_msg.platform_msg_id}",
            )
        cv.suggested_mo = classify_mo(body.text)
        db.commit()
        draft = adaptive_reply(body.text, [{"type": e["indicator_type"], "value": e["normalized_value"]} for e in extracted])
        await ws_manager.broadcast({"event": "message_inbound", "conversation_id": cv.id})
        return {"message_id": raw_msg.id, "sha256": digest, "extracted": extracted, "ai_suggested_reply": draft}

    # OUTBOUND: deterministic Policy Guard runs on EVERY outbound (AI or manual investigator)
    obs_rows = db.execute(select(HoneypotExtractedIndicator.value).where(HoneypotExtractedIndicator.conversation_id == cv.id)).scalars().all()
    dec = check_outbound(
        body.text,
        kill_switch=cv.kill_switch_active,
        conv_status=cv.status,
        turns_today=cv.turns_today,
        max_turns_per_day=cv.max_turns_per_day,
        observed_values=set(obs_rows),
    )
    db.add(HoneypotPolicyEvent(conversation_id=cv.id, direction="OUTBOUND", rule_code=dec.rule, decision="ALLOW" if dec.allowed else "BLOCK", reason=dec.reason))
    db.commit()
    if not dec.allowed:
        record_audit(db, module_name="HONEYPOT", action_type="POLICY_GUARD_BLOCK", user_id=user.user_id, actor_role=user.role, client_surface=surface, case_ref=cv.id, details={"rule": dec.rule, "reason": dec.reason})
        raise HTTPException(status_code=422, detail=f"POLICY_GUARD_BLOCK ({dec.rule}): {dec.reason}")

    digest = sha256_text(f"OUT|{cv.id}|{body.text}|{datetime.now(timezone.utc).isoformat()}")
    raw_msg = HoneypotRawMessage(
        conversation_id=cv.id, direction="OUTBOUND", sender_type=body.sender_type.upper(),
        platform_msg_id=f"out_{uuid4().hex[:10]}", body_text=body.text,
        raw_payload_json=json.dumps({"text": body.text, "actor": user.username, "surface": surface}),
        sha256=digest,
    )
    db.add(raw_msg)
    cv.turns_today += 1
    db.commit()
    record_audit(db, module_name="HONEYPOT", action_type="OUTBOUND_DISPATCHED", user_id=user.user_id, actor_role=user.role, client_surface=surface, case_ref=cv.id, artifact_sha256=digest)
    await ws_manager.broadcast({"event": "message_outbound", "conversation_id": cv.id})
    return {"message_id": raw_msg.id, "sha256": digest, "guard": "ALLOW"}


@router.post("/conversations/{conv_id}/{action}")
async def control_conversation(
    conv_id: str,
    action: str,
    body: ReasonReq,
    request: Request,
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")),
    db: Session = Depends(get_db),
):
    cv = db.execute(select(HoneypotConversation).where(HoneypotConversation.id == conv_id)).scalar_one_or_none()
    if not cv:
        raise HTTPException(status_code=404, detail="CONVERSATION_NOT_FOUND")
    act = action.lower()
    surface = (request.headers.get("x-client-surface") or "WEB").upper()
    if act == "pause":
        cv.status = "PAUSED"
    elif act == "resume":
        cv.status = "ACTIVE"
        cv.kill_switch_active = False
    elif act == "takeover":
        cv.status = "TAKEOVER"
    elif act == "stop":
        cv.status = "STOPPED"
        cv.kill_switch_active = True
    elif act == "kill-switch":
        cv.status = "PAUSED"
        cv.kill_switch_active = True
    else:
        raise HTTPException(status_code=400, detail="INVALID_CONTROL_ACTION")
    db.commit()
    record_audit(
        db, module_name="HONEYPOT", action_type=f"CONTROL_{act.upper()}",
        user_id=user.user_id, actor_role=user.role, client_surface=surface, case_ref=cv.id,
        details={"reason": body.reason, "new_status": cv.status, "kill_switch": cv.kill_switch_active},
    )
    await ws_manager.broadcast({"event": "control", "conversation_id": cv.id, "status": cv.status, "kill_switch": cv.kill_switch_active})
    return {"conversation_id": cv.id, "status": cv.status, "kill_switch_active": cv.kill_switch_active}


@router.get("/correlations")
def list_correlations(_user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")), db: Session = Depends(get_db)):
    rows = db.execute(select(HoneypotCorrelation).order_by(HoneypotCorrelation.created_at.desc())).scalars().all()
    return {
        "correlations": [
            {
                "id": c.id, "indicator_value": c.indicator_value, "indicator_type": c.indicator_type,
                "handle_a": c.handle_a, "platform_a": c.platform_a,
                "handle_b": c.handle_b, "platform_b": c.platform_b,
                "match_type": c.match_type, "score": c.score, "human_status": c.human_status,
            }
            for c in rows
        ]
    }


@router.post("/correlations/{corr_id}/review")
def review_correlation(corr_id: str, body: ReviewReq, user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR")), db: Session = Depends(get_db)):
    c = db.execute(select(HoneypotCorrelation).where(HoneypotCorrelation.id == corr_id)).scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="CORRELATION_NOT_FOUND")
    if body.decision.upper() not in ("ACCEPTED", "REJECTED"):
        raise HTTPException(status_code=400, detail="INVALID_DECISION")
    c.human_status = body.decision.upper()
    c.reviewer_id = user.user_id
    db.commit()
    record_audit(db, module_name="HONEYPOT", action_type="CORRELATION_REVIEWED", user_id=user.user_id, actor_role=user.role, case_ref=corr_id, details={"decision": c.human_status, "indicator": c.indicator_value})
    return {"id": c.id, "human_status": c.human_status}


@router.get("/profiles")
def list_profiles(_user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")), db: Session = Depends(get_db)):
    convs = db.execute(select(HoneypotConversation)).scalars().all()
    profiles = []
    for cv in convs:
        inds = db.execute(select(HoneypotExtractedIndicator).where(HoneypotExtractedIndicator.conversation_id == cv.id)).scalars().all()
        corrs = db.execute(select(HoneypotCorrelation).where((HoneypotCorrelation.handle_a == cv.counterparty_handle) | (HoneypotCorrelation.handle_b == cv.counterparty_handle))).scalars().all()
        profiles.append({
            "conversation_id": cv.id,
            "handle": cv.counterparty_handle,
            "platform": cv.platform,
            "suggested_mo": cv.suggested_mo,
            "status": cv.status,
            "indicators": [{"type": i.indicator_type, "value": i.value, "classification": i.classification, "review_status": i.review_status} for i in inds],
            "correlations_count": len(corrs),
            "note": "Investigative intelligence profile — not conclusive identity.",
        })
    return {"profiles": profiles}


@router.post("/policy/check")
def policy_dry_run(body: PolicyDryRunReq, _user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL"))):
    d = check_outbound(body.text, kill_switch=body.kill_switch)
    return {"allowed": d.allowed, "rule": d.rule, "reason": d.reason}


@router.get("/conversations/{conv_id}/export")
def export_evidence_bundle(
    conv_id: str,
    fmt: str = "pdf",
    user: User = Depends(require_roles("INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    import csv as _csv, io as _io, openpyxl
    from fastapi.responses import StreamingResponse
    cv = db.execute(select(HoneypotConversation).where(HoneypotConversation.id == conv_id)).scalar_one_or_none()
    if not cv:
        raise HTTPException(status_code=404, detail="CONVERSATION_NOT_FOUND")
    msgs = db.execute(select(HoneypotRawMessage).where(HoneypotRawMessage.conversation_id == conv_id).order_by(HoneypotRawMessage.sent_at.asc())).scalars().all()
    inds = db.execute(select(HoneypotExtractedIndicator).where(HoneypotExtractedIndicator.conversation_id == conv_id)).scalars().all()

    if fmt.lower() == "csv":
        buf = _io.StringIO()
        w = _csv.writer(buf)
        w.writerow(["section", "direction_or_type", "sender_or_class", "content_or_value", "sha256_or_status"])
        for m in msgs:
            w.writerow(["RAW_MESSAGE", m.direction, m.sender_type, m.body_text, m.sha256])
        for i in inds:
            w.writerow(["INDICATOR", i.indicator_type, i.classification, i.value, i.review_status])
        blob = buf.getvalue().encode("utf-8")
        digest = sha256_bytes(blob)
        record_audit(db, module_name="HONEYPOT", action_type="EVIDENCE_EXPORTED", user_id=user.user_id, actor_role=user.role, case_ref=cv.id, artifact_sha256=digest, details={"fmt": "csv"})
        return StreamingResponse(iter([blob]), media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="p3_evidence_{cv.id[:8]}.csv"', "X-Evidence-SHA256": digest})

    if fmt.lower() == "xlsx":
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Raw Messages"
        ws.append(["direction", "sender_type", "body_text", "sha256", "sent_at"])
        for m in msgs:
            ws.append([m.direction, m.sender_type, m.body_text, m.sha256, m.sent_at.isoformat() if m.sent_at else ""])
        ws2 = wb.create_sheet("Indicators")
        ws2.append(["type", "value", "classification", "confidence", "review_status", "source_msg_id"])
        for i in inds:
            ws2.append([i.indicator_type, i.value, i.classification, i.confidence, i.review_status, i.source_msg_id])
        out_io = _io.BytesIO()
        wb.save(out_io)
        blob = out_io.getvalue()
        digest = sha256_bytes(blob)
        record_audit(db, module_name="HONEYPOT", action_type="EVIDENCE_EXPORTED", user_id=user.user_id, actor_role=user.role, case_ref=cv.id, artifact_sha256=digest, details={"fmt": "xlsx"})
        return StreamingResponse(iter([blob]), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": f'attachment; filename="p3_evidence_{cv.id[:8]}.xlsx"', "X-Evidence-SHA256": digest})

    paras = [
        f"Platform: {cv.platform} | Account: {cv.counterparty_handle} | Suggested MO: {cv.suggested_mo}",
        f"Exported by: {user.full_name} ({user.role}) | Status: {cv.status}",
        "--- Immutable Raw Messages ---",
        *[f"[{m.direction}/{m.sender_type}] {m.body_text} (SHA256: {m.sha256[:16]}...)" for m in msgs],
        "--- Extracted Indicators (Separate Annotation Layer) ---",
        *[f"- {i.indicator_type}: {i.value} [{i.classification} / {i.review_status}]" for i in inds],
        load_disclaimers()["global_en"],
    ]
    blob = build_pdf_bytes(f"TN-CIIP P3 Evidence Report — {cv.counterparty_handle}", paras)
    digest = sha256_bytes(blob)
    out = EXPORTS_DIR / f"p3_evidence_{cv.id[:8]}.pdf"
    out.write_bytes(blob)
    record_audit(db, module_name="HONEYPOT", action_type="EVIDENCE_EXPORTED", user_id=user.user_id, actor_role=user.role, case_ref=cv.id, artifact_sha256=digest, details={"fmt": "pdf"})
    return FileResponse(str(out), media_type="application/pdf", filename=out.name, headers={"X-Evidence-SHA256": digest})
