"""Synthetic DEMO seed data for TN-CIIP (users, P1 NCRP, P2 readonly folder, P3 connectors/mocksites)."""
from __future__ import annotations

import json
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import record_audit
from app.core.auth import hash_password
from app.core.config import DEMO_PASSWORD, EVIDENCE_READONLY_DIR, OLLAMA_MODEL_NAME
from app.core.db import SessionLocal, init_db
from app.core.evidence import sha256_text
from app.core.models import AIModelRegistry, User
from app.core.rules import index_indicator
from app.modules.honeypot.models import (
    HoneypotCase,
    HoneypotConnector,
    HoneypotConversation,
    HoneypotCorrelation,
    HoneypotExtractedIndicator,
    HoneypotRawMessage,
)
from app.modules.investigate.models import InvCase
from app.modules.patrol.models import (
    PatrolBlacklist,
    PatrolComplaint,
    PatrolDomain,
    PatrolMonitorAlert,
)
from app.modules.patrol.router import _process_complaint_iocs


def _seed_synthetic_evidence_folder() -> str:
    folder = EVIDENCE_READONLY_DIR / "case_ccw_2026_104"
    folder.mkdir(parents=True, exist_ok=True)
    cdr = folder / "cdr_sample_airtel.csv"
    if not cdr.exists():
        cdr.write_text(
            "Operator: DemoTel TN Circle\n"
            "Request Ref: CCW/2026/104\n"
            "calling_number,called_number,datetime,duration,imei,cell_id\n"
            "9840123456,9444112233,2026-12-10 02:14:05,182,356789012345678,TN-CHE-101\n"
            "9840123456,9444112233,2026-12-10 02:40:12,95,356789012345678,TN-CHE-101\n"
            "9840123456,9884009988,2026-12-10 11:05:30,240,356789012345678,TN-CHE-204\n"
            "9840123456,9789001122,2026-12-11 03:08:44,64,356789012345678,TN-CHE-101\n"
            ",9789001122,2026-12-11 03:10:00,12,356789012345678,TN-CHE-101\n",
            encoding="utf-8",
        )
    bank = folder / "bank_statement_sbi.csv"
    if not bank.exists():
        bank.write_text(
            "date,narration,debit,credit,balance,counterparty\n"
            "2026-12-10,UPI/flashdeal.pay@okaxis/TV order,10000,0,42500,flashdeal.pay@okaxis\n"
            "2026-12-10,IMPS/QuickMart settlement,25000,0,17500,9840123456\n"
            "2026-12-11,UPI/taskreward@ybl/deposit,5000,0,12500,taskreward@ybl\n",
            encoding="utf-8",
        )
    ipdr = folder / "ipdr_sample.csv"
    if not ipdr.exists():
        ipdr.write_text(
            "source_ip,dest_ip,port,start_time,bytes\n"
            "100.64.10.12,203.0.113.45,443,2026-12-10 02:12:00,48210\n"
            "100.64.10.12,198.51.100.77,443,2026-12-10 11:02:15,15200\n",
            encoding="utf-8",
        )
    return str(folder)


def seed_all(db: Session) -> None:
    # 1. Demo Users (synthetic only)
    users_spec = [
        ("patrol@demo.local", "SI Malligai", "PATROL_ANALYST", "TN-CCW-1042", "Cyber Crime PS", "Chennai"),
        ("io@demo.local", "Insp. Kanagambaram (CCW South)", "INVESTIGATING_OFFICER", "TN-CCW-2081", "CCW South", "Coimbatore"),
        ("supervisor@demo.local", "DSP Karthigai", "SUPERVISOR", "TN-CCW-0091", "TN-S4C HQ", "Chennai"),
        ("legal@demo.local", "Adv. Thamarai", "LEGAL_CELL", "TN-LEG-0014", "Legal Cell HQ", "Chennai"),
        ("admin@demo.local", "Admin Magizham (Restricted)", "ADMIN", "TN-IT-0001", "IT Cell HQ", "Chennai"),
    ]
    user_map: dict[str, User] = {}
    for uname, fname, role, badge, stn, dist in users_spec:
        u = db.execute(select(User).where(User.username == uname)).scalar_one_or_none()
        if not u:
            u = User(
                username=uname, full_name=fname, role=role, badge_number=badge,
                station_name=stn, district=dist, password_hash=hash_password(DEMO_PASSWORD),
            )
            db.add(u)
            db.flush()
        elif u.full_name != fname:
            u.full_name = fname
        user_map[role] = u
    db.commit()

    # 2. Local Model Registry
    if not db.execute(select(AIModelRegistry).where(AIModelRegistry.model_name == OLLAMA_MODEL_NAME)).scalar_one_or_none():
        db.add(
            AIModelRegistry(
                model_name=OLLAMA_MODEL_NAME, model_version="1.0-quant-demo",
                license_name="Apache-2.0 / Open Weights",
                weights_sha256=sha256_text(OLLAMA_MODEL_NAME),
                supported_langs="en,ta",
            )
        )
        db.commit()

    # 3. P1 Blacklist + Synthetic NCRP Complaints
    if not db.execute(select(PatrolBlacklist)).scalars().first():
        db.add_all([
            PatrolBlacklist(indicator_value="sbi-kyc-update-alert.xyz", list_type="BLACKLISTED_CONFIRMED", category="FAKE_BANK"),
            PatrolBlacklist(indicator_value="flashdeal.pay@okaxis", list_type="PREVIOUSLY_REPORTED", category="ECOMMERCE_FRAUD"),
        ])
        db.commit()

    if not db.execute(select(PatrolComplaint)).scalars().first():
        samples = [
            ("NCRP-2026-TN-9001", "2026-12-19", "Chennai", "Banking KYC Fraud",
             "Victim received urgent SMS claiming SBI KYC suspended. Link hxxps://sbi-kyc-update-alert[.]xyz asked OTP and Rs 25,000 via UPI sbi.verify@okhdfcbank. Contact +91 9840123456.",
             "Telegram @kyc_desk_help"),
            ("NCRP-2026-TN-9002", "2026-12-20", "Madurai", "E-Commerce Fraud",
             "Prepaid 4K TV offer on https://flashdeal-electronics-demo.shop requested payment to flashdeal.pay@okaxis and quickpay@ybl. WhatsApp wa.me/919840123456.",
             "Personal account demanded for invoice"),
            ("NCRP-2026-TN-9003", "2026-12-20", "Coimbatore", "Task / Crypto Fraud",
             "Part-time YouTube rating task on https://taskearn-vip.online promised guaranteed daily return via USDT TRC20 wallet TY7mX9pL3kQvN2rW8cB4dF6hJ1sA5eU9zK and gift card voucher.",
             "Telegram https://t.me/task_daily_tn"),
        ]
        for idx, (ref, dt, dist, cat, narr, susp) in enumerate(samples, 1):
            c = PatrolComplaint(
                ncrp_ref=ref, received_at=dt, district=dist, reported_category=cat,
                narrative=narr, suspect_details=susp, source_row=idx,
            )
            db.add(c)
            db.flush()
            _process_complaint_iocs(db, c)

        bl_dom = db.execute(select(PatrolDomain).where(PatrolDomain.fqdn == "sbi-kyc-update-alert.xyz")).scalar_one_or_none()
        if bl_dom:
            db.add(PatrolMonitorAlert(
                domain_id=bl_dom.id, domain_fqdn=bl_dom.fqdn,
                change_type="DNS_IP_ROTATION", severity="CRITICAL",
                summary="Synthetic demo alert: A-record changed across two ASNs within 24h.",
            ))
            db.commit()

    # 4. P2 Sample Case (linked to synthetic read-only folder)
    folder = _seed_synthetic_evidence_folder()
    if not db.execute(select(InvCase).where(InvCase.crime_no == "CCW/2026/104")).scalar_one_or_none():
        db.add(InvCase(
            crime_no="CCW/2026/104", incident_date="2026-12-10",
            station="CCW South", district="Coimbatore",
            description="Synthetic demo CDR/IPDR/Bank correlation case (air-gapped Zone B).",
            folder_path=folder, owner_id=user_map["INVESTIGATING_OFFICER"].user_id,
        ))
        db.commit()

    # 5. P3 Connectors (HONEST status matrix — NC-12)
    conn_specs = [
        ("LOCAL_MOCKSITE", "CONNECTED", True, "Authorised synthetic storefronts site_a.html & site_b.html ready.", "ADAPTIVE_DOM_RUNNER"),
        ("TELEGRAM", "PENDING_APPROVAL", False, "Telegram Bot API token not configured in local env.", "OFFICIAL_API_ADAPTER"),
        ("WHATSAPP_CLOUD", "PENDING_APPROVAL", False, "Meta WhatsApp Cloud API credentials & webhook pending approval.", "OFFICIAL_API_ADAPTER"),
        ("INSTAGRAM_DM", "RESTRICTED", False, "Meta Graph API business verification required.", "OFFICIAL_API_ADAPTER"),
        ("FACEBOOK_MESSENGER", "RESTRICTED", False, "Meta App Review permission pending.", "OFFICIAL_API_ADAPTER"),
        ("X_DM", "PENDING_APPROVAL", False, "X API v2 DM tier approval required.", "OFFICIAL_API_ADAPTER"),
    ]
    for plat, st, can_s, rsn, mode in conn_specs:
        if not db.execute(select(HoneypotConnector).where(HoneypotConnector.platform == plat)).scalar_one_or_none():
            db.add(HoneypotConnector(platform=plat, status=st, can_send=can_s, status_reason=rsn, integration_mode=mode))
    db.commit()

    # 6. P3 Synthetic Sanctioned Cases & Cross-Platform Correlation
    if not db.execute(select(HoneypotCase)).scalars().first():
        io_u = user_map["INVESTIGATING_OFFICER"]
        sup_u = user_map["SUPERVISOR"]
        c1 = HoneypotCase(
            complaint_ref="NCRP-2026-TN-9002", sanction_ref="SAN-CCW-2026-019",
            fraud_category="ECOMMERCE_FRAUD", target_handle="@flashdeal_seller",
            platform="LOCAL_MOCKSITE", objective="Document disclosed payment & dispatch identifiers within approved scope.",
            status="APPROVED", created_by=io_u.user_id, approved_by=sup_u.user_id,
        )
        c2 = HoneypotCase(
            complaint_ref="NCRP-2026-TN-9004", sanction_ref="SAN-CCW-2026-021",
            fraud_category="ECOMMERCE_FRAUD", target_handle="quickmart-imports-test",
            platform="LOCAL_MOCKSITE", objective="Compare disclosed seller UPI and phone reference against synthetic storefront B.",
            status="APPROVED", created_by=io_u.user_id, approved_by=sup_u.user_id,
        )
        db.add_all([c1, c2])
        db.flush()
        cv1 = HoneypotConversation(case_id=c1.id, platform="LOCAL_MOCKSITE", counterparty_handle="@flashdeal_seller", status="ACTIVE", suggested_mo="ECOMMERCE_FRAUD", turns_today=1)
        cv2 = HoneypotConversation(case_id=c2.id, platform="LOCAL_MOCKSITE", counterparty_handle="quickmart-imports-test", status="AWAITING_APPROVAL", suggested_mo="ECOMMERCE_FRAUD", turns_today=0)
        db.add_all([cv1, cv2])
        db.flush()
        m1_txt = "Special 4K TV offer Rs 9,999 prepaid only. Contact +91 9840123456 or UPI flashdeal.pay@okaxis for order confirmation."
        m1 = HoneypotRawMessage(conversation_id=cv1.id, direction="INBOUND", sender_type="COUNTERPARTY", platform_msg_id="demo_msg_001", body_text=m1_txt, raw_payload_json=json.dumps({"synthetic": True}), sha256=sha256_text(m1_txt))
        m2_txt = "Smartphone bundle available from Chennai branch. Support UPI flashdeal.pay@okaxis | phone 9840123456."
        m2 = HoneypotRawMessage(conversation_id=cv2.id, direction="INBOUND", sender_type="COUNTERPARTY", platform_msg_id="demo_msg_002", body_text=m2_txt, raw_payload_json=json.dumps({"synthetic": True}), sha256=sha256_text(m2_txt))
        db.add_all([m1, m2])
        db.flush()
        db.add_all([
            HoneypotExtractedIndicator(conversation_id=cv1.id, source_msg_id=m1.id, indicator_type="UPI_ID", value="flashdeal.pay@okaxis", classification="OBSERVED", confidence=0.95),
            HoneypotExtractedIndicator(conversation_id=cv1.id, source_msg_id=m1.id, indicator_type="PHONE", value="+919840123456", classification="OBSERVED", confidence=0.92),
            HoneypotExtractedIndicator(conversation_id=cv2.id, source_msg_id=m2.id, indicator_type="UPI_ID", value="flashdeal.pay@okaxis", classification="OBSERVED", confidence=0.95),
            HoneypotExtractedIndicator(conversation_id=cv2.id, source_msg_id=m2.id, indicator_type="PHONE", value="+919840123456", classification="OBSERVED", confidence=0.92),
            HoneypotCorrelation(indicator_value="flashdeal.pay@okaxis", indicator_type="UPI_ID", handle_a="@flashdeal_seller", platform_a="LOCAL_MOCKSITE", handle_b="quickmart-imports-test", platform_b="LOCAL_MOCKSITE", match_type="EXACT", score=1.0),
            HoneypotCorrelation(indicator_value="+919840123456", indicator_type="PHONE", handle_a="@flashdeal_seller", platform_a="LOCAL_MOCKSITE", handle_b="quickmart-imports-test", platform_b="LOCAL_MOCKSITE", match_type="EXACT", score=1.0),
        ])
        index_indicator(db, indicator_type="UPI_ID", normalized_value="flashdeal.pay@okaxis", source_module="HONEYPOT", source_case_ref="NCRP-2026-TN-9002", source_record_id=m1.id, source_citation="P3 @flashdeal_seller · demo_msg_001")
        index_indicator(db, indicator_type="PHONE", normalized_value="+919840123456", source_module="HONEYPOT", source_case_ref="NCRP-2026-TN-9002", source_record_id=m1.id, source_citation="P3 @flashdeal_seller · demo_msg_001")
        db.commit()

    from app.core.comms import seed_directory_and_messages
    from app.core.flags import seed_feature_flags
    from app.core.stations import seed_stations_and_templates
    from app.core.station_ops import seed_station_ops
    from app.core.workbench import seed_workbench
    from app.core.governance import seed_governance
    from app.core.financial_ops import seed_financial_ops
    from app.core.custody import seed_custody
    from app.core.hold_recovery import seed_hold_recovery
    from app.core.records_crypto_court import seed_records_crypto_court
    from app.core.intel_modules import seed_intel_modules
    from app.core.help_centre import seed_help_centre
    from app.modules.ref.router import seed_ref_data
    seed_feature_flags(db)
    seed_ref_data(db)
    seed_stations_and_templates(db)
    seed_station_ops(db)
    seed_workbench(db)
    seed_governance(db)
    seed_financial_ops(db)
    seed_custody(db)
    seed_hold_recovery(db)
    seed_records_crypto_court(db)
    seed_intel_modules(db)
    seed_help_centre(db)
    seed_directory_and_messages(db)
    record_audit(db, module_name="CORE", action_type="SEED_INITIALIZED", actor_type="SYSTEM", details={"ts": datetime.now(timezone.utc).isoformat()})


if __name__ == "__main__":
    init_db()
    with SessionLocal() as session:
        seed_all(session)
    print("TN-CIIP synthetic demo seed complete.")
