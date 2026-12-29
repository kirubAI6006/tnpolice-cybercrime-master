"""P1 endpoints: open a reported site in the isolated sandbox, read the evidence, and see patterns across sites."""
from __future__ import annotations

import json
import logging
import os
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.auth import require_roles
from app.core.config import CAPTURES_DIR
from app.core.db import SessionLocal, get_db
from app.core.evidence import load_disclaimers, sha256_bytes
from app.core.models import User
from app.modules.patrol import patterns, sandbox
from app.modules.patrol.models import (
    PatrolCapture, PatrolComplaint, PatrolDomain, PatrolIndicator, PatrolMonitorAlert, PatrolSiteFeature,
)
from app.modules.patrol.services import UnsafeURL, assert_public_url, detect_payment_signals, extract_domain_from_value, score_risk

router = APIRouter(prefix="/api/a", tags=["patrol-p1-capture"])
log = logging.getLogger(__name__)

READERS = ("PATROL_ANALYST", "INVESTIGATING_OFFICER", "SUPERVISOR", "LEGAL_CELL")
OPENERS = ("PATROL_ANALYST", "SUPERVISOR")
PAGE_SEEN = {"CAPTURED", "LOGIN_REQUIRED"}
STALE = timedelta(minutes=10)
# Signals that raise an existing website rule. Payment rules keep using detect_payment_signals.
RULE_FOR_SIGNAL = {
    "CREDENTIAL_FORM": "WEB-06", "OTP_FORM": "WEB-06", "CARD_FORM": "WEB-06", "BRAND_IMPERSONATION": "WEB-07",
    "RETURNS_CLAIM": "WEB-08", "URGENCY": "WEB-08", "NEW_DOMAIN": "WEB-04",
}


class CaptureRequest(BaseModel):
    url: str | None = None  # must be a URL a complainant reported for this domain
    device: str = "desktop"


def _iso(d: datetime | None) -> str | None:
    if d and not d.tzinfo:  # SQLite drops the offset; stored values are always UTC
        d = d.replace(tzinfo=timezone.utc)
    return d.isoformat() if d else None


def _capture_dict(c: PatrolCapture) -> dict:
    return {
        "id": c.id, "domain_id": c.domain_id, "requested_url": c.requested_url, "device": c.device, "status": c.status,
        "final_url": c.final_url, "http_status": c.http_status, "title": c.title, "screenshot_sha256": c.screenshot_sha256,
        "html_sha256": c.html_sha256, "manifest_sha256": c.manifest_sha256, "signals": json.loads(c.signals_json),
        "patterns": json.loads(c.patterns_json), "intel": json.loads(c.intel_json), "error_detail": c.error_detail,
        "created_at": _iso(c.created_at), "finished_at": _iso(c.finished_at),
    }


def _domain_or_404(db: Session, domain_id: str) -> PatrolDomain:
    d = db.get(PatrolDomain, domain_id)
    if not d:
        raise HTTPException(status_code=404, detail="DOMAIN_NOT_FOUND")
    return d


def _urls_for(db: Session, fqdn: str) -> list[str]:
    raw = db.execute(select(PatrolIndicator.raw_value).where(
        PatrolIndicator.indicator_type == "URL", PatrolIndicator.normalized_value.contains(fqdn, autoescape=True))).scalars().all()
    return sandbox.reported_urls(list(raw), fqdn)


def _write_evidence(capture_id: str, files: dict[str, bytes], facts: dict) -> str:
    """Write once, read-only, with a manifest listing each file's SHA-256. Returns the manifest's own hash."""
    folder = CAPTURES_DIR / capture_id
    folder.mkdir(parents=True, exist_ok=False)
    manifest = {**facts, "files": {n: {"sha256": sha256_bytes(b), "bytes": len(b)} for n, b in files.items()}}
    blob = json.dumps(manifest, indent=2, ensure_ascii=False, sort_keys=True).encode()
    for name, data in {**files, "manifest.json": blob}.items():
        with open(folder / name, "xb") as fh:
            fh.write(data)
        os.chmod(folder / name, 0o440)
    return sha256_bytes(blob)


def _feature_set(db: Session, capture_id: str) -> set[tuple[str, str]]:
    return {(k, v) for k, v in db.execute(
        select(PatrolSiteFeature.kind, PatrolSiteFeature.value).where(PatrolSiteFeature.capture_id == capture_id))}


def _all_features(db: Session) -> list[patterns.Feature]:
    rows = db.execute(
        select(PatrolDomain.fqdn, PatrolSiteFeature.kind, PatrolSiteFeature.value, PatrolSiteFeature.capture_id)
        .join(PatrolDomain, PatrolDomain.id == PatrolSiteFeature.domain_id)
        .join(PatrolCapture, PatrolCapture.id == PatrolSiteFeature.capture_id)
        .where(PatrolDomain.human_status != "BENIGN_FALSE_POSITIVE").order_by(PatrolCapture.created_at)).all()
    feats: list[patterns.Feature] = [(f, k, v, f"capture:{c}") for f, k, v, c in rows]
    # Payment IDs reported in the same complaint as a site also count. Phone numbers do not: they may be the victim's own.
    known = set(db.execute(select(PatrolDomain.fqdn).where(PatrolDomain.human_status != "BENIGN_FALSE_POSITIVE")).scalars())
    by_complaint: dict[str, list[PatrolIndicator]] = defaultdict(list)
    for i in db.execute(select(PatrolIndicator).where(
            PatrolIndicator.indicator_type.in_(("URL", "DOMAIN", "UPI_ID", "CRYPTO_WALLET")))).scalars():
        by_complaint[i.complaint_id].append(i)
    refs = dict(db.execute(select(PatrolComplaint.id, PatrolComplaint.ncrp_ref)).all())
    for cid, inds in by_complaint.items():
        doms = {extract_domain_from_value(i.indicator_type, i.normalized_value) for i in inds} & known
        for i in inds:
            kind = {"UPI_ID": "UPI", "CRYPTO_WALLET": "CRYPTO_WALLET"}.get(i.indicator_type)
            if kind:
                value = i.raw_value if kind == "CRYPTO_WALLET" else i.normalized_value
                feats += [(d, kind, value, f"complaint:{refs.get(cid, cid)}") for d in doms]
    return feats


def _apply_to_domain(db: Session, d: PatrolDomain, cap: PatrolCapture, page: sandbox.PageResult, signals: dict, intel: dict) -> None:
    d.capture_status, d.capture_final_url, d.capture_http_status = cap.status, cap.final_url, cap.http_status
    # Fall back to the last real screenshot, never to whatever an older version stored here.
    d.capture_sha256 = cap.screenshot_sha256 or db.execute(select(PatrolCapture.screenshot_sha256).where(
        PatrolCapture.domain_id == d.id, PatrolCapture.screenshot_sha256.is_not(None))
        .order_by(PatrolCapture.created_at.desc())).scalars().first()
    rdap, tls, hosting = (intel.get(k) or {} for k in ("rdap", "tls", "hosting"))
    if rdap.get("registrar"):
        d.registrar = str(rdap["registrar"])[:128]
    age = patterns.domain_age_days(intel)
    if age is not None:
        d.domain_age_days = age
    if ips := (intel.get("dns") or {}).get("A"):
        d.dns_ip = ips[0][:64]
    if org := hosting.get("organisation") or hosting.get("network"):
        d.asn_hosting = str(org)[:128]
    if "trusted" in tls:
        d.ssl_status = "VALID" if tls["trusted"] else f"UNTRUSTED: {tls.get('trust_error')}"[:128]
    if cap.status not in PAGE_SEEN:
        return
    modes, pay_flags = detect_payment_signals(page.text)
    if "QR_PAYMENT" in signals:
        modes.append("QR_CODE")
    if "UPI_PAYMENT" in signals:
        modes.append("UPI")
    if "MULTIPLE_UPI" in signals:
        pay_flags.append("PAY-05")
    d.payment_modes_json = json.dumps(sorted(set(json.loads(d.payment_modes_json)) | set(modes)))
    pay = sorted(set(json.loads(d.payment_flags_json)) | set(pay_flags))
    d.payment_flags_json, pay_score = json.dumps(pay), score_risk("payment_risk_v1.yaml", pay)
    d.payment_risk_pct = pay_score["pct"]
    web = set(json.loads(d.website_flags_json)) | {RULE_FOR_SIGNAL[s] for s in signals if s in RULE_FOR_SIGNAL}
    if pay_score["level"] in ("HIGH", "CRITICAL"):
        web.add("WEB-09")
    db.flush()
    group = next((c for c in patterns.build_clusters(_all_features(db)) if d.fqdn in c["domains"]), None)
    if group and db.execute(select(PatrolDomain.id).where(
            PatrolDomain.fqdn.in_(set(group["domains"]) - {d.fqdn}),
            (PatrolDomain.human_status == "CONFIRMED") | (PatrolDomain.correlation_status == "BLACKLISTED_CONFIRMED"))).first():
        web.add("WEB-10")
    score = score_risk("website_risk_v1.yaml", sorted(web))
    d.website_flags_json, d.risk_pct, d.risk_level = json.dumps(sorted(web)), score["pct"], score["level"]


def run_capture(capture_id: str) -> None:
    """Background job. Every outcome, including failure, ends as a recorded status."""
    with SessionLocal() as db:
        cap = db.get(PatrolCapture, capture_id)
        d = db.get(PatrolDomain, cap.domain_id)
        cap.status = "RUNNING"
        db.commit()
        try:
            got = sandbox.open_site(cap.requested_url, d.fqdn, cap.device)
            page, shot, html = sandbox.parse_result(got["browser"])
            events, intel = sandbox.parse_proxy_log(got["proxy_log"]), got["intel"]
            status = sandbox.refine_status(page.status, d.fqdn, events)
            if status != page.status:  # the "page" was our own proxy's refusal, not the site: never keep it as evidence
                page.status, page.http_status, page.text, shot, html = status, None, "", None, None
            signals = patterns.derive_signals(page, d.fqdn, intel) if page.status in PAGE_SEEN | {"DOWNLOAD_ONLY"} else {}
            found = patterns.match_patterns(signals)
            files = {n: b for n, b in (("screenshot.png", shot), ("page.html.txt", html), ("text.txt", page.text.encode())) if b}
            cap.manifest_sha256 = _write_evidence(cap.id, files, {
                "capture_id": cap.id, "domain": d.fqdn, "sandbox": got["sandbox"], "page": page.model_dump(exclude={"text", "tags"}),
                "network": events, "intel": intel, "signals": signals, "patterns": found,
                "pattern_rules_version": patterns.config().get("version"),
            })
            cap.status, cap.final_url, cap.http_status, cap.title = page.status, page.final_url or None, page.http_status, page.title
            cap.screenshot_sha256 = sha256_bytes(shot) if shot else None
            cap.html_sha256 = sha256_bytes(html) if html else None
            cap.signals_json, cap.patterns_json, cap.intel_json = json.dumps(signals), json.dumps(found), json.dumps(intel)
            cap.error_detail = "; ".join(e.get("error", "") for e in page.errors)[:1000]
            if page.status in PAGE_SEEN:
                prev = db.execute(select(PatrolCapture.id).where(
                    PatrolCapture.domain_id == d.id, PatrolCapture.id != cap.id, PatrolCapture.status.in_(PAGE_SEEN))
                    .order_by(PatrolCapture.created_at.desc())).scalars().first()
                feats = patterns.extract_features(page, d.fqdn, intel, events)
                db.add_all(PatrolSiteFeature(capture_id=cap.id, domain_id=d.id, kind=k, value=v) for k, v in sorted(feats))
                for change, summary in patterns.changes_between(_feature_set(db, prev), feats) if prev else []:
                    db.add(PatrolMonitorAlert(domain_id=d.id, domain_fqdn=d.fqdn, change_type=change, summary=summary,
                                              severity="HIGH" if change.startswith("PAYMENT") else "MEDIUM"))
            _apply_to_domain(db, d, cap, page, signals, intel)
        except Exception as exc:
            if not isinstance(exc, sandbox.SandboxError):
                log.exception("capture %s failed", capture_id)
            db.rollback()
            cap.status = "SANDBOX_ERROR"
            cap.error_detail = (str(exc) if isinstance(exc, sandbox.SandboxError) else f"INTERNAL: {type(exc).__name__}")[:1000]
        cap.finished_at = datetime.now(timezone.utc)
        db.commit()
        user = db.get(User, cap.requested_by) if cap.requested_by else None
        record_audit(db, module_name="PATROL", action_type="DOMAIN_CAPTURE_FINISHED", user_id=cap.requested_by,
                     actor_role=user.role if user else "SYSTEM", case_ref=d.fqdn, artifact_sha256=cap.manifest_sha256,
                     details={"capture_id": cap.id, "status": cap.status, "screenshot_sha256": cap.screenshot_sha256})


@router.get("/sandbox/status")
def sandbox_status(_user: User = Depends(require_roles(*READERS))):
    return sandbox.readiness()


@router.post("/domains/{domain_id}/capture")
def capture_domain(
    domain_id: str,
    background: BackgroundTasks,
    body: CaptureRequest | None = None,
    user: User = Depends(require_roles(*OPENERS)),
    db: Session = Depends(get_db),
):
    """Queue one passive visit in a disposable container. Nothing is fetched if the sandbox is not ready."""
    from app.modules.patrol.router import _domain_dict

    d = _domain_or_404(db, domain_id)
    body = body or CaptureRequest()
    if body.device not in ("desktop", "mobile"):
        raise HTTPException(status_code=400, detail="INVALID_DEVICE")
    urls = _urls_for(db, d.fqdn)
    if body.url and body.url not in urls:
        raise HTTPException(status_code=400, detail="URL_NOT_REPORTED: choose one of the URLs reported for this domain.")
    url = body.url or urls[0]

    def audit(status: str) -> None:
        record_audit(db, module_name="PATROL", action_type="DOMAIN_CAPTURE_REQUESTED", user_id=user.user_id,
                     actor_role=user.role, case_ref=d.fqdn, details={"capture_status": status, "url": url})

    try:
        assert_public_url(url, resolve=False)
    except UnsafeURL as exc:
        d.capture_status = f"BLOCKED_{exc}"
        db.commit()
        audit(d.capture_status)
        return {"status": d.capture_status, "detail": "SSRF guard blocked unsafe target URL."}
    state = sandbox.readiness()
    if not state["ready"]:
        audit(f"NOT_RUN: {state['reason']}")
        return {"domain": _domain_dict(d), "status": "NOT_RUN_OFFLINE", "sandbox": state,
                "note": f"Site was not opened: {state['reason']}. {state['fix']}"}
    now = datetime.now(timezone.utc)
    for c in db.execute(select(PatrolCapture).where(
            PatrolCapture.domain_id == d.id, PatrolCapture.status.in_(("QUEUED", "RUNNING")))).scalars():
        started = c.created_at if c.created_at.tzinfo else c.created_at.replace(tzinfo=timezone.utc)
        if now - started < STALE:
            raise HTTPException(status_code=409, detail="CAPTURE_ALREADY_RUNNING")
        c.status, c.error_detail, c.finished_at = "SANDBOX_ERROR", "Interrupted before it finished.", now
    cap = PatrolCapture(domain_id=d.id, requested_url=url, device=body.device, requested_by=user.user_id)
    db.add(cap)
    db.commit()
    audit("QUEUED")
    background.add_task(run_capture, cap.id)
    return {"status": "QUEUED", "capture": _capture_dict(cap)}


@router.get("/domains/{domain_id}/captures")
def list_captures(domain_id: str, _user: User = Depends(require_roles(*READERS)), db: Session = Depends(get_db)):
    d = _domain_or_404(db, domain_id)
    rows = db.execute(select(PatrolCapture).where(PatrolCapture.domain_id == d.id)
                      .order_by(PatrolCapture.created_at.desc()).limit(20)).scalars().all()
    return {"captures": [_capture_dict(c) for c in rows], "reported_urls": _urls_for(db, d.fqdn), "sandbox": sandbox.readiness(),
            "disclaimer": load_disclaimers()["global_en"]}


@router.get("/captures/{capture_id}/{artifact}")
def read_capture_file(capture_id: str, artifact: str, _user: User = Depends(require_roles(*READERS)), db: Session = Depends(get_db)):
    """Serve evidence after checking it against its recorded hash. Page HTML is only ever sent as a plain-text download."""
    names = {"screenshot": ("screenshot.png", "image/png"), "html": ("page.html.txt", "text/plain; charset=utf-8"),
             "text": ("text.txt", "text/plain; charset=utf-8"), "manifest": ("manifest.json", "application/json")}
    cap = db.get(PatrolCapture, capture_id)
    if not cap or not cap.manifest_sha256 or artifact not in names:
        raise HTTPException(status_code=404, detail="CAPTURE_FILE_NOT_FOUND")
    folder, (name, media) = CAPTURES_DIR / cap.id, names[artifact]
    try:
        manifest = (folder / "manifest.json").read_bytes()
        ok = sha256_bytes(manifest) == cap.manifest_sha256
        data = manifest
        if ok and artifact != "manifest":
            entry = json.loads(manifest)["files"].get(name)
            if not entry:
                raise HTTPException(status_code=404, detail="CAPTURE_FILE_NOT_FOUND")
            data = (folder / name).read_bytes()
            ok = sha256_bytes(data) == entry["sha256"]
    except FileNotFoundError:
        raise HTTPException(status_code=410, detail="EVIDENCE_FILE_MISSING")
    if not ok:
        raise HTTPException(status_code=409, detail="HASH_MISMATCH: stored evidence no longer matches its recorded SHA-256.")
    where = "inline" if artifact == "screenshot" else "attachment"
    return Response(data, media_type=media, headers={
        "Content-Disposition": f'{where}; filename="{cap.id}_{name}"', "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "no-store"})


@router.get("/patterns")
def site_patterns(_user: User = Depends(require_roles(*READERS)), db: Session = Depends(get_db)):
    """Playbooks seen per site, and groups of sites that share traits."""
    doms = {d.fqdn: d for d in db.execute(select(PatrolDomain)).scalars()}
    by_id = {d.id: d for d in doms.values()}
    latest: dict[str, PatrolCapture] = {}
    for c in db.execute(select(PatrolCapture).where(PatrolCapture.status.in_(PAGE_SEEN | {"DOWNLOAD_ONLY"}))
                        .order_by(PatrolCapture.created_at)).scalars():
        latest[by_id[c.domain_id].fqdn] = c
    codes = {f: json.loads(c.patterns_json) for f, c in latest.items() if doms[f].human_status != "BENIGN_FALSE_POSITIVE"}

    complaints: dict[str, set[str]] = defaultdict(set)
    for i in db.execute(select(PatrolIndicator).where(PatrolIndicator.indicator_type.in_(("URL", "DOMAIN")))).scalars():
        if f := extract_domain_from_value(i.indicator_type, i.normalized_value):
            complaints[f].add(i.complaint_id)
    district = dict(db.execute(select(PatrolComplaint.id, PatrolComplaint.district)).all())

    clusters = patterns.build_clusters(_all_features(db))
    for c in clusters:
        ids = set().union(*(complaints[f] for f in c["domains"]))
        c["members"] = [{"id": doms[f].id, "fqdn": f, "risk_level": doms[f].risk_level, "human_status": doms[f].human_status,
                         "category": doms[f].human_category or doms[f].ai_category, "captured": f in latest,
                         "patterns": [p["code"] for p in codes.get(f, [])]} for f in c["domains"]]
        c["complaint_count"] = len(ids)
        c["districts"] = dict(Counter(district[i] for i in ids if i in district).most_common())
        c["patterns"] = dict(Counter(p["code"] for f in c["domains"] for p in codes.get(f, [])).most_common())
    cfg = patterns.config()
    playbooks = []
    for p in cfg.get("patterns") or []:
        seen = sorted(f for f, hits in codes.items() if any(h["code"] == p["code"] for h in hits))
        playbooks.append({"code": p["code"], "title": p["title"], "category": p["category"], "ncrb_motive": p["motive"], "domains": seen})
    return {
        "sites_captured": len(latest), "clusters": clusters, "playbooks": playbooks, "rules_version": cfg.get("version"),
        "ncrb_reference": cfg.get("ncrb_reference"),
        "relationship_note": "Shared traits indicate a possible relationship only - never ownership or guilt.",
        "disclaimer": load_disclaimers()["global_en"],
    }
