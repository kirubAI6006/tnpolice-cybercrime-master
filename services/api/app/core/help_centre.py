"""Phase 7: Visual Help & Learning Centre — 12 Mandatory Categories, 10-Point Tutorials,
Contextual Help Routing, Glossary/FAQ, and Versioned Help Content Administration (CMS).
"""
from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, Integer, String, Text, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.audit import record_audit
from app.core.auth import get_current_user, require_roles
from app.core.db import Base, get_db
from app.core.models import User

router = APIRouter(prefix="/api/core/help", tags=["phase7-help-learning-centre"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uid() -> str:
    return str(uuid.uuid4())


class HelpArticle(Base):
    __tablename__ = "core_help_articles"
    slug: Mapped[str] = mapped_column(String(80), primary_key=True)
    category_no: Mapped[int] = mapped_column(Integer, default=1)
    category_title: Mapped[str] = mapped_column(String(120))
    title: Mapped[str] = mapped_column(String(180))
    description: Mapped[str] = mapped_column(Text)
    content_class: Mapped[str] = mapped_column(String(32), default="EDUCATIONAL")  # OFFICIAL_GUIDANCE|EDUCATIONAL|LEGAL_REFERENCE
    diagram_type: Mapped[str] = mapped_column(String(48), default="PLATFORM_OVERVIEW")
    related_route: Mapped[str] = mapped_column(String(80), default="/")
    tutorial_json: Mapped[str] = mapped_column(Text, default="{}")
    version_no: Mapped[int] = mapped_column(Integer, default=1)
    author: Mapped[str] = mapped_column(String(80), default="system")
    reviewer: Mapped[str] = mapped_column(String(80), default="")
    approval_status: Mapped[str] = mapped_column(String(32), default="APPROVED_DEMO")  # DRAFT|APPROVED_DEMO|PUBLISHED
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class HelpArticleVersion(Base):
    __tablename__ = "core_help_article_versions"
    version_id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uid)
    slug: Mapped[str] = mapped_column(String(80), index=True)
    version_no: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(180))
    description: Mapped[str] = mapped_column(Text)
    tutorial_json: Mapped[str] = mapped_column(Text)
    author: Mapped[str] = mapped_column(String(80))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


SEED_HELP_ARTICLES: list[dict] = [
    {
        "slug": "platform-introduction", "category_no": 1, "category_title": "Platform Introduction",
        "title": "TN-CIIP Overview: Single App, 3 Trust Zones & AI Boundaries",
        "description": "What TN-CIIP does, why it is needed, who uses it, core modules (P1/P2/P3/M4), lifecycle, and AI guardrails.",
        "content_class": "OFFICIAL_GUIDANCE", "diagram_type": "PLATFORM_OVERVIEW", "related_route": "/",
        "tutorial": {
            "purpose": "Unify Tamil Nadu cybercrime patrolling (P1), offline forensic investigation (P2), and sanctioned engagement (P3) under one audited platform.",
            "why": "Eliminates duplicate spreadsheets, manual arrow-drawing on paper, and fragmented audit trails across stations.",
            "who": "Investigating Officers, Supervisors/DSPs, Patrol Analysts, Legal Cell Reviewers, Forensic Experts, Auditors, System Admins.",
            "inputs": "Authorised NCRP/NCRB extracts, read-only case evidence folders, bank/telecom/VASP replies.",
            "steps": ["Sign in with role-scoped account", "Check Command Overview KPIs & RAG alerts", "Open assigned station case or P1/P2 module", "Verify findings & obtain 2nd-person approval before dispatch"],
            "outcome": "Single source-linked case record with append-only audit trail.",
            "example": "SI Mullai opens TN-SYN-CHN-2026-0001, traces ₹40,000 across 4 layers, drafts hold letter, and DSP Vaagai approves.",
            "mistakes": "Treating AI hints as verified facts or assuming software automatically freezes bank accounts.",
            "security_legal": "Zero cloud LLM calls (NC-1); P2 stays offline on loopback; every consequential action requires human sign-off.",
        },
    },
    {
        "slug": "case-management", "category_no": 2, "category_title": "Case Management",
        "title": "Case Lifecycle, Station Isolation, Versioned Forms & Closure",
        "description": "Creating cases, importing records, assigning officers, maintaining immutable notes, cross-station sharing, and closing cases.",
        "content_class": "OFFICIAL_GUIDANCE", "diagram_type": "CASE_FLOW", "related_route": "/stations",
        "tutorial": {
            "purpose": "Standardise every TN cybercrime police station on one versioned workflow template (TPL-TN-CCPS v1.0.0).",
            "why": "Prevents cross-station data leakage while allowing audited temporary sharing when crime spans districts.",
            "who": "Station IOs, Station Heads, Range Supervisors.",
            "inputs": "Complaint reference, incident summary, assigned IO, station scope.",
            "steps": ["Open Stations & Cases", "Register case or view shared case", "Fill versioned forms & track SLA tasks", "Append immutable dated notes", "Complete closure checklist"],
            "outcome": "Audited 12-stage case record with historical template pinning.",
            "example": "Chennai IO shares TN-SYN-CHN-2026-0001 with Madurai station for 72 hours with logged reason; access auto-expires.",
            "mistakes": "Trying to edit past notes instead of appending a CORRECTION note; bypassing second-officer approval.",
            "security_legal": "Strict station isolation (HTTP 403 across stations); Admins cannot read case content.",
        },
    },
    {
        "slug": "financial-trail", "category_no": 3, "category_title": "Financial Trail",
        "title": "L0→L4+ Money Trail Reconstruction & Avoiding Double Counting",
        "description": "Victim origin, Layer-1 to Layer-4 hops, splits, merges, cycles, ATM cash-outs, hold status, and exact Decimal reconciliation.",
        "content_class": "EDUCATIONAL", "diagram_type": "FINANCIAL_FLOW", "related_route": "/financial",
        "tutorial": {
            "purpose": "Reconstruct exactly where victim money started (L0) and where every rupee is heading (L1→L4+).",
            "why": "Funds split across mule accounts, gateways, ATMs, and crypto off-ramps within hours.",
            "who": "Investigating Officers, Financial Analysts, Supervisors.",
            "inputs": "NCRP spreadsheets (XLSX/CSV), bank statements, UTR/RRN references.",
            "steps": ["Import statement via Intake Mapper", "Inspect L0→L4 interactive swimlane graph", "Click any account to highlight full upstream origin & downstream heading", "Verify exact Decimal totals (loss ≠ gross throughput)"],
            "outcome": "Source-linked multi-layer graph identifying recoverable balances vs dissipation risks.",
            "example": "₹40,000 enters sbi.verify@okhdfcbank (L1), splits to IMPS & DemoPay (L2), merges at L3, exits to ATM & TRC-20 (L4). Victim loss remains ₹40,000, not ₹1,00,000+.",
            "mistakes": "Summing every hop as victim loss (double counting) or trusting unverified mule notes as proof of guilt.",
            "security_legal": "Deterministic Python/SQL Decimal math only; zero LLM arithmetic; every edge cites file & row.",
        },
    },
    {
        "slug": "bank-investigation", "category_no": 4, "category_title": "Bank Investigation",
        "title": "Bank Account Profiles, 7-Step Request Lifecycle, Holds & Restoration",
        "description": "Account KYC, statements, ATM records, holds vs freezes vs seizures, grievances, and victim restoration workflows.",
        "content_class": "OFFICIAL_GUIDANCE", "diagram_type": "BANK_LIFECYCLE", "related_route": "/financial",
        "tutorial": {
            "purpose": "Track bank accounts, prepare legally reviewed requisitions, and distinguish holds, freezes, seizures, and restorations.",
            "why": "Incomplete letters cause bank rejections and lost recovery windows; indiscriminate freezes trigger court scrutiny.",
            "who": "Investigating Officers, Supervisors, Legal Cell, Bank Nodal Liaison.",
            "inputs": "Account/UPI ID, linked UTRs, amount, date range, approved legal template.",
            "steps": ["Inspect account profile & ranked hold candidates", "Draft request using approved template", "Obtain 2nd-officer approval", "Dispatch via official channel", "Record acknowledgement, bank confirmation & victim updates"],
            "outcome": "Audited 7-step lifecycle from Draft to Closure with reconciled recovery ledger.",
            "example": "Drafting hold with unapproved template returns 409 LEGAL_REVIEW_REQUIRED; second officer DSP Vaagai approves valid draft.",
            "mistakes": "Marking a drafted letter as 'Held' before bank confirmation, or auto-allocating funds across competing victims.",
            "security_legal": "App never sends notices or freezes accounts automatically; proportional lien & grievance workflow mandatory.",
        },
    },
    {
        "slug": "telecom-investigation", "category_no": 5, "category_title": "Telecom Investigation",
        "title": "CDR, IPDR, CAF Analysis & Bank↔Telecom Correlation",
        "description": "Incoming/outgoing calls, IMEI/IMSI, cell towers, IPDR sessions, repeated contacts, and subscriber attribution limits.",
        "content_class": "EDUCATIONAL", "diagram_type": "TELECOM_CORR", "related_route": "/financial",
        "tutorial": {
            "purpose": "Correlate telecom call/data records with financial transaction timestamps while preserving technical caveats.",
            "why": "Fraudsters coordinate mule transfers by phone/data minutes before UPI debits.",
            "who": "Investigating Officers, Technical Analysts, Telecom Nodal Liaison.",
            "inputs": "Authorised operator CDR, IPDR, and CAF CSV/XLSX replies.",
            "steps": ["Import operator files read-only (rejected rows shown)", "Inspect repeated contacts & call bursts", "Review AI-inferred bank↔telecom timestamp correlations", "Track pending CDR/CAF requests in Gap List"],
            "outcome": "Source-referenced telecom timeline linked to financial events.",
            "example": "Call on +919840123456 at 02:14 IST correlates within 6 minutes of ₹25,000 UPI debit (labelled AI_INFERRED).",
            "mistakes": "Assuming the CAF subscriber is automatically the physical person who used the handset or assuming a tower equals exact GPS.",
            "security_legal": "Subscriber identity or IP/cell tower alone never proves physical user identity without independent corroboration.",
        },
    },
    {
        "slug": "crypto-investigation", "category_no": 6, "category_title": "Crypto Investigation",
        "title": "Offline VDA / Blockchain Analysis (TRON, Ethereum, Bitcoin, USDT)",
        "description": "Wallet addresses, transaction hashes, USDT TRC-20/ERC-20 transfers, exchange replies, and explorer limitations.",
        "content_class": "EDUCATIONAL", "diagram_type": "CRYPTO_CHAIN", "related_route": "/financial",
        "tutorial": {
            "purpose": "Trace fiat-to-crypto conversions and wallet hops strictly from imported exchange or approved-tool files.",
            "why": "Fraud proceeds frequently exit through P2P USDT TRC-20/ERC-20 rails.",
            "who": "Investigating Officers, Financial/Crypto Analysts, VASP Liaison.",
            "inputs": "Exchange compliance CSV replies or approved online-connector export packages.",
            "steps": ["Verify CRYPTO_PUBLIC_CHAIN remains OFF on P2", "Import exchange reply CSV offline with SHA-256", "Inspect chronological wallet-to-wallet graph", "Draft VASP KYC requisition for exit wallet"],
            "outcome": "Ordered, row-cited crypto timeline preserving P2 offline boundary.",
            "example": "demo_exchange_reply.csv traces 105 USDT across 3 TRC-20 hops to CRYPTO-TRC20-OFFRAMP.",
            "mistakes": "Claiming a wallet belongs to a named individual from public chain data alone without exchange KYC.",
            "security_legal": "Read-only analysis; zero transaction signing; public-chain queries blocked 403 until D-2 approval.",
        },
    },
    {
        "slug": "ai-assistant", "category_no": 7, "category_title": "AI Investigation Assistant",
        "title": "Grounded Bilingual AI Queries (Tamil & English) & 10 Specialist Agents",
        "description": "Asking case questions in Tamil/English/Tanglish, source citations, 6-way epistemic tags, refusals, and prompt-injection safety.",
        "content_class": "EDUCATIONAL", "diagram_type": "AI_GROUNDING", "related_route": "/investigate",
        "tutorial": {
            "purpose": "Accelerate evidence search, correlation, and gap discovery without hallucination or cloud data leaks.",
            "why": "Officers face thousands of CDR/bank rows and need instant cited answers in Tamil or English.",
            "who": "Investigating Officers (case-isolated context).",
            "inputs": "Parsed case records + officer query in English, தமிழ், or Tanglish.",
            "steps": ["Open Investigate P2 or Financial AI Correlator", "Ask specific factual query (e.g. 'Which accounts have ATM withdrawals?' or 'பணப் பாதை சுருக்கம் காட்டு')", "Verify cited source file & row", "Review classification tag (Observed vs AI-Inferred)"],
            "outcome": "Cited factual response or honest refusal ('Not found in the supplied case material').",
            "example": "EN: 'Which telecom records are missing?' | TA: 'ATM பணம் எடுத்தல் விவரம் காட்டு'. Out-of-record questions are strictly refused.",
            "mistakes": "Asking AI to decide guilt or calculate custom financial totals outside deterministic code.",
            "security_legal": "100% local/offline; prompt-injection guard wraps untrusted OCR/web text strictly as DATA.",
        },
    },
    {
        "slug": "digital-evidence-forensics", "category_no": 8, "category_title": "Digital Evidence & Forensics",
        "title": "Original Evidence Preservation, SHA-256, OCR & Chain of Custody",
        "description": "Read-only originals, SHA-256 hashing, append-only custody logs, OCR confidence flags, and derivative vs original records.",
        "content_class": "OFFICIAL_GUIDANCE", "diagram_type": "EVIDENCE_LIFECYCLE", "related_route": "/workbench?tab=custody",
        "tutorial": {
            "purpose": "Maintain verifiable byte-level integrity and unbroken custody history for seized devices and files.",
            "why": "Courts examine provenance, hash continuity, and separation between originals and AI/OCR extracts.",
            "who": "First Responders, Investigating Officers, Digital Forensic Examiners.",
            "inputs": "Seized handset/storage media, seal tag, power/Faraday state, initial SHA-256.",
            "steps": ["Register exhibit with seal tag & state", "Preserve original folder strictly read-only", "Log every transfer/lab check-in (append-only DB trigger)", "Verify SHA-256 on each handover & export signed package"],
            "outcome": "Tamper-evident custody log and HMAC-signed case backup package.",
            "example": "A mismatched SHA-256 on lab check-in automatically flags MISMATCH and writes a CUSTODY_HASH_MISMATCH audit alert.",
            "mistakes": "Saving generated reports inside the read-only evidence folder or assuming a hash alone proves court admissibility.",
            "security_legal": "DB triggers block UPDATE/DELETE on custody transfers; hash proves integrity since hashing only.",
        },
    },
    {
        "slug": "cyber-patrolling", "category_no": 9, "category_title": "Cyber Patrolling & Intelligence",
        "title": "P1 Passive Patrolling, IOC Extraction, Risk Scoring & HITL Verification",
        "description": "Importing NCRP batches, extracting domains/UPIs, 16 payment red flags, explainable risk scores, and two-person verification.",
        "content_class": "OFFICIAL_GUIDANCE", "diagram_type": "PATROL_FLOW", "related_route": "/patrol",
        "tutorial": {
            "purpose": "Identify look-alike phishing domains and payment red flags early from authorised complaint batches.",
            "why": "Early detection links multiple victims to one fraud infrastructure before losses multiply.",
            "who": "Patrol Analysts (P1), Supervisors.",
            "inputs": "Authorised NCRP CSV/XLSX batch.",
            "steps": ["Preview column mapping & import batch", "Extract normalized IOCs with source spans", "Review explainable 16-rule payment risk breakdown", "Complete 2-person HITL verification before drafting notice"],
            "outcome": "Verified intelligence indicators linked safely across modules via metadata index.",
            "example": "sbi-kyc-update-alert.xyz triggers look-alike + personal UPI rules; Supervisor confirms before Sec 79(3)(b) draft.",
            "mistakes": "Auto-generating notices on unverified scores or bypassing SSRF/private-IP blocks.",
            "security_legal": "Passive inspection only; never submits credentials, forms, or payments; never bypasses CAPTCHA.",
        },
    },
    {
        "slug": "honeypot-engagement", "category_no": 10, "category_title": "Honeypot & Digital Engagement",
        "title": "Authorised Digital Engagement (P3): Governance, 10-Step Workflow & Safety",
        "description": "Complete 15-point guide to honeypots vs controlled engagement, roles, 10-step workflow, outcomes, 25-rule guard, and legal limits.",
        "content_class": "OFFICIAL_GUIDANCE", "diagram_type": "HONEYPOT_WORKFLOW", "related_route": "/honeypot",
        "tutorial": {
            "purpose": "Explain what a honeypot is, why police may use controlled engagement, and strict legal/ethical boundaries.",
            "why": "Distinguishes technical honeypots from authorised digital engagement so officers gather infrastructure indicators safely without entrapment.",
            "who": "Police Department (authorisation), IO (scope & takeover), Technical Team (isolated Zone C), Platforms (official APIs), Legal & Forensic Reviewers (oversight).",
            "inputs": "Written case-specific sanction reference, approved scope, objective, expiry, stop conditions, and permitted connector.",
            "steps": ["1. Investigation Objective", "2. Written Authorisation", "3. Scope Definition", "4. Controlled Environment (Zone C)", "5. Monitoring & 25-Rule Policy Guard", "6. Observation", "7. Append-Only Evidence Preservation", "8. Analysis & Correlation", "9. Human Verification", "10. Intelligence Report"],
            "outcome": "Malicious infrastructure indicators, attack patterns, suspicious domains, repeated UPI/phone identifiers, and phishing traits requiring further investigation.",
            "example": "Safe synthetic Storefront A/B demo observes flashdeal.pay@okaxis across two mock listings; kill-switch halts outbound traffic in < 5s.",
            "mistakes": "Soliciting OTP/PIN/CVV/passwords, impersonating bank/gov officials, inducing offences, or claiming a honeypot chat alone proves guilt.",
            "security_legal": "M3_REAL_ENGAGEMENT defaults OFF; isolated from P2 case data; honeypot interaction alone NEVER identifies an offender or establishes guilt.",
        },
    },
    {
        "slug": "reports-court-preparation", "category_no": 11, "category_title": "Reports & Court Preparation",
        "title": "21-Section Investigation Report, AI Validation & Legal Review",
        "description": "Report structure, annexure SHA-256 hashes, chronology, financial reconciliation, automated validation, and supervisory sign-off.",
        "content_class": "LEGAL_REFERENCE", "diagram_type": "REPORT_FLOW", "related_route": "/financial",
        "tutorial": {
            "purpose": "Produce structured, source-linked PDF/DOCX investigation drafts ready for officer, supervisor, and Legal Cell review.",
            "why": "Prevents missing annexures, placeholder leaks ([INSERT]/TBD), arithmetic errors, and premature guilt phrasing.",
            "who": "Investigating Officers, Supervisors, Legal Cell Reviewers.",
            "inputs": "Reconciled case ledger, custody SHA-256 hashes, dated notes, institution replies.",
            "steps": ["Review 21-section report preview", "Run automated §08.8 validator (blocks placeholders/guilt)", "Download stamped PDF/DOCX (X-Artifact-SHA256)", "Route for Legal Cell & Supervisory approval"],
            "outcome": "Versioned, hash-stamped investigation draft with unfilled LEGAL REVIEW REQUIRED certificate placeholder.",
            "example": "Editing a validated form automatically invalidates prior PASS verdict and requires re-validation.",
            "mistakes": "Treating a software-generated draft as automatically court-admissible without legal/officer certification.",
            "security_legal": "Certificate block stays LEGAL REVIEW REQUIRED until Legal Cell approves official wording & officer signs.",
        },
    },
    {
        "slug": "user-roles-security", "category_no": 12, "category_title": "User Roles & Security",
        "title": "RBAC Matrix, Station Isolation, Confidentiality & Append-Only Audit",
        "description": "Permissions for IO, Station Head, Supervisor, Analyst, Legal Officer, Forensic Expert, Auditor, and Admin.",
        "content_class": "OFFICIAL_GUIDANCE", "diagram_type": "ROLE_MATRIX", "related_route": "/admin",
        "tutorial": {
            "purpose": "Enforce least-privilege need-to-know access across every role and trust zone.",
            "why": "Protects victim privacy, child-safety/sensitive records, and evidentiary integrity.",
            "who": "All platform users (11 synthetic Tamil-flower demo accounts available in top-right switcher).",
            "inputs": "Authenticated JWT session + backend station assignment + role matrix.",
            "steps": ["Use top-right Profile Switcher to test Permitted vs 403 Restricted screens", "Verify Admin receives HTTP 403 on P2 evidence/chat", "Inspect SHA-256 audit chain & Prometheus metrics in Admin"],
            "outcome": "Server-enforced RBAC with immutable audit proof of every access, export, and denial.",
            "example": "SI Mullai (Chennai) receives HTTP 403 when attempting to view SI Marutham's (Madurai) unshared case.",
            "mistakes": "Sharing credentials or expecting frontend menu hiding to substitute for backend RBAC.",
            "security_legal": "DB triggers prevent UPDATE/DELETE on audit, custody, raw messages, and dated notes — even by Admins.",
        },
    },
]

GLOSSARY_ITEMS = [
    {"term": "L0–L4 Layer Trail", "definition": "Hierarchical fund-flow hops from Victim Origin (L0) through Entry/Mule (L1), Split/Escrow (L2), Aggregation (L3), to Exit/Cash-out (L4)."},
    {"term": "UTR / RRN", "definition": "Unique Transaction Reference / Retrieval Reference Number identifying a bank or UPI settlement leg."},
    {"term": "SHA-256 Hash", "definition": "Cryptographic digest verifying byte-level file integrity since hashing; does not alone prove legal authenticity."},
    {"term": "CDR / IPDR / CAF", "definition": "Call Detail Record, Internet Protocol Detail Record, and Customer Acquisition Form supplied by telecom operators under lawful requisition."},
    {"term": "VDA / USDT TRC-20", "definition": "Virtual Digital Asset / Tether stablecoin transferred on the TRON blockchain; on-chain hashes require exchange KYC for attribution."},
    {"term": "Hold vs Freeze vs Seizure", "definition": "Distinct bank/legal states: bank lien/hold, debit restriction, statutory seizure order, interim custody, and court-ordered restoration."},
    {"term": "HITL / Two-Person Gate", "definition": "Human-in-the-Loop safeguard requiring a second authorised officer or supervisor to approve consequential actions."},
]

FAQ_ITEMS = [
    {"q": "Can TN-CIIP freeze a bank account or send a notice automatically?", "a": "No. The app drafts evidence-backed notices and tracks approvals/responses; officers send via official channels and record bank confirmations."},
    {"q": "Does the AI calculate financial totals?", "a": "Never. All totals and reconciliations use deterministic Python Decimal arithmetic to prevent floating-point drift and double counting."},
    {"q": "Can P2 offline investigation connect to cloud AI or public blockchains?", "a": "No. EXTERNAL_CLOUD_LLM, CLOUD_MODEL, and CRYPTO_PUBLIC_CHAIN are hard-locked OFF. Crypto analysis uses offline imported exchange files."},
    {"q": "Does a CAF record or IP address prove who committed the offence?", "a": "No. Subscriber records, IP estimates, cell towers, and ATM coordinates require independent corroboration and never establish guilt alone."},
]


def seed_help_centre(db: Session) -> None:
    for item in SEED_HELP_ARTICLES:
        existing = db.execute(select(HelpArticle).where(HelpArticle.slug == item["slug"])).scalar_one_or_none()
        if not existing:
            t_json = json.dumps(item["tutorial"])
            db.add(HelpArticle(
                slug=item["slug"],
                category_no=item["category_no"],
                category_title=item["category_title"],
                title=item["title"],
                description=item["description"],
                content_class=item["content_class"],
                diagram_type=item["diagram_type"],
                related_route=item["related_route"],
                tutorial_json=t_json,
                version_no=1,
                author="legal@demo.local",
                reviewer="supervisor@demo.local",
                approval_status="APPROVED_DEMO",
            ))
            db.add(HelpArticleVersion(
                slug=item["slug"], version_no=1, title=item["title"],
                description=item["description"], tutorial_json=t_json, author="legal@demo.local",
            ))
    db.commit()


class UpsertHelpArticleReq(BaseModel):
    slug: str = Field(min_length=3, max_length=80)
    category_no: int = 1
    category_title: str = Field(min_length=2, max_length=120)
    title: str = Field(min_length=4, max_length=180)
    description: str = Field(min_length=5, max_length=1000)
    content_class: str = "EDUCATIONAL"
    diagram_type: str = "PLATFORM_OVERVIEW"
    related_route: str = "/"
    tutorial: dict = Field(default_factory=dict)


@router.get("/articles")
def list_help_articles(
    q: str = Query(default=""),
    category: str = Query(default=""),
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(select(HelpArticle).order_by(HelpArticle.category_no.asc())).scalars().all()
    ql = q.strip().lower()
    cl = category.strip().lower()
    out = []
    for a in rows:
        if cl and cl not in a.slug.lower() and cl not in a.category_title.lower():
            continue
        blob = f"{a.title} {a.description} {a.category_title} {a.tutorial_json}".lower()
        if ql and ql not in blob:
            continue
        out.append({
            "slug": a.slug,
            "category_no": a.category_no,
            "category_title": a.category_title,
            "title": a.title,
            "description": a.description,
            "content_class": a.content_class,
            "diagram_type": a.diagram_type,
            "related_route": a.related_route,
            "tutorial": json.loads(a.tutorial_json or "{}"),
            "version_no": a.version_no,
            "author": a.author,
            "reviewer": a.reviewer,
            "approval_status": a.approval_status,
            "updated_at": a.updated_at.isoformat(),
        })
    return {"count": len(out), "articles": out, "glossary": GLOSSARY_ITEMS, "faq": FAQ_ITEMS}


@router.get("/articles/{slug}")
def get_help_article(slug: str, _user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    a = db.execute(select(HelpArticle).where(HelpArticle.slug == slug)).scalar_one_or_none()
    if not a:
        raise HTTPException(status_code=404, detail="HELP_ARTICLE_NOT_FOUND")
    versions = db.execute(
        select(HelpArticleVersion).where(HelpArticleVersion.slug == slug).order_by(HelpArticleVersion.version_no.desc())
    ).scalars().all()
    return {
        "article": {
            "slug": a.slug, "category_no": a.category_no, "category_title": a.category_title,
            "title": a.title, "description": a.description, "content_class": a.content_class,
            "diagram_type": a.diagram_type, "related_route": a.related_route,
            "tutorial": json.loads(a.tutorial_json or "{}"),
            "version_no": a.version_no, "author": a.author, "reviewer": a.reviewer,
            "approval_status": a.approval_status,
        },
        "versions": [
            {"version_no": v.version_no, "title": v.title, "author": v.author, "created_at": v.created_at.isoformat()}
            for v in versions
        ],
    }


@router.post("/articles")
def upsert_help_article(
    body: UpsertHelpArticleReq,
    user: User = Depends(require_roles("ADMIN", "SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    """CMS create/update preserving all prior versions in core_help_article_versions."""
    cclass = body.content_class.upper().strip()
    if cclass not in ("OFFICIAL_GUIDANCE", "EDUCATIONAL", "LEGAL_REFERENCE"):
        raise HTTPException(status_code=400, detail="INVALID_CONTENT_CLASS")
    t_json = json.dumps(body.tutorial)
    a = db.execute(select(HelpArticle).where(HelpArticle.slug == body.slug)).scalar_one_or_none()
    if a:
        a.version_no += 1
        a.title = body.title.strip()
        a.description = body.description.strip()
        a.content_class = cclass
        a.tutorial_json = t_json
        a.author = user.username
        a.approval_status = "DRAFT"
        a.updated_at = _utcnow()
        ver = a.version_no
    else:
        ver = 1
        a = HelpArticle(
            slug=body.slug.strip(), category_no=body.category_no, category_title=body.category_title.strip(),
            title=body.title.strip(), description=body.description.strip(), content_class=cclass,
            diagram_type=body.diagram_type, related_route=body.related_route, tutorial_json=t_json,
            version_no=1, author=user.username, approval_status="DRAFT",
        )
        db.add(a)
    db.add(HelpArticleVersion(slug=a.slug, version_no=ver, title=a.title, description=a.description, tutorial_json=t_json, author=user.username))
    db.commit()
    record_audit(db, module_name="CORE", action_type="HELP_ARTICLE_SAVED", user_id=user.user_id, actor_role=user.role, details={"slug": a.slug, "version_no": ver})
    return {"slug": a.slug, "version_no": ver, "approval_status": a.approval_status}


@router.post("/articles/{slug}/approve")
def approve_help_article(
    slug: str,
    user: User = Depends(require_roles("SUPERVISOR", "LEGAL_CELL")),
    db: Session = Depends(get_db),
):
    a = db.execute(select(HelpArticle).where(HelpArticle.slug == slug)).scalar_one_or_none()
    if not a:
        raise HTTPException(status_code=404, detail="HELP_ARTICLE_NOT_FOUND")
    a.approval_status = "PUBLISHED"
    a.reviewer = user.username
    a.updated_at = _utcnow()
    db.commit()
    record_audit(db, module_name="CORE", action_type="HELP_ARTICLE_APPROVED", user_id=user.user_id, actor_role=user.role, details={"slug": a.slug, "version_no": a.version_no})
    return {"slug": a.slug, "approval_status": a.approval_status, "reviewer": a.reviewer}
