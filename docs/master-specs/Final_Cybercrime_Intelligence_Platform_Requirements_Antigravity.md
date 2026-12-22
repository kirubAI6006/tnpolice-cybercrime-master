# Combined Business Requirements Document (BRD) and Implementation Plan
## Integrated Agentic AI Cybercrime Intelligence and Investigation Platform
### Project 1: Cyber Patrolling & Digital Intelligence
### Project 2: AI Investigation Chat & CoWork
### Project 3: Interactive Honeypots & Suspect Account Profiling

**Document type:** Final Combined BRD, Web/Mobile Solution Architecture and SDLC Implementation Plan  
**Intended users:** Police officials, cybercrime investigators, government reviewers, legal reviewers, solution architects, developers, security auditors and authorised public stakeholders  
**Status:** Proposed implementation baseline for Antigravity. Requires official legal, security, platform and operational approval before live deployment.  
**Version:** 1.1  
**Date:** 21 December 2026

---

# 1. Executive Summary

This document combines three related but operationally distinct cybercrime-support applications into one governed product programme:

1. **P1. Cyber Patrolling & Digital Intelligence:** processes NCRP complaint exports, extracts online indicators, correlates intelligence, performs permitted passive website/domain/payment analysis, calculates explainable risk indicators, supports human verification, prepares draft notices and monitors changes.
2. **P2. AI Investigation Chat & CoWork:** provides an offline desktop application for Investigating Officers to analyse case folders containing CDR, IPDR, CAF, bank statements and other records. It provides Tamil/English case-grounded chat, deterministic analytics, evidence citations, next-step guidance, advisory legal assistance on request and versioned document drafts.
3. **P3. Interactive Honeypots & Suspect Account Profiling:** integrates authorised messaging/social platforms and permitted e-commerce communication interfaces, manages investigator-approved conversations, extracts disclosed indicators, correlates leads, preserves conversation evidence and produces investigator-reviewed profiles and reports.

The three applications address different stages of cybercrime work. They may share carefully controlled identity, audit, evidence metadata, indicator vocabulary, reporting conventions and integration standards. They must not be collapsed into one unrestricted data store or one network trust zone.

**Central design principle:** AI assists with extraction, analysis, conversation management and drafting. Deterministic code performs calculations and validation. Original evidence remains distinguishable from processed outputs. Human officers retain authority over classification, investigative action and enforcement-related decisions.

## 1.1 Intended operational value

- Reduce manual review of large complaint exports.
- Improve discovery of repeated URLs, domains, accounts, phone numbers, payment identifiers and infrastructure.
- Make case records easier to query without losing source references.
- Support evidence-backed investigation summaries and analytical leads.
- Reduce repetitive drafting work.
- Help authorised officers manage approved digital engagements and preserve their records.
- Improve auditability, reviewability and consistency.

## 1.2 What the platform is not

The platform is not:
- An autonomous police officer or decision-maker.
- A system that determines guilt or conclusively identifies a person.
- An automatic website blocking, takedown, prosecution or account suspension system.
- A tool for unauthorised access, credential testing, CAPTCHA bypass or vulnerability exploitation.
- A payment execution or financial transaction system.
- A substitute for statutory authority, investigation, legal review or evidentiary assessment.

---

# 2. Source Basis and Requirements Governance

This BRD consolidates the supplied Project 1, Project 2 and Project 3 requirement documents, extracted specifications, blueprints and implementation notes.

## 2.1 Source-derived requirements

### P1 source requirements
- Daily NCRP XLSX/CSV ingestion, especially Crime Additional Information and suspect details.
- Extraction of URLs, domains, social media profiles, Telegram/WhatsApp identifiers, email addresses, phone numbers, payment identifiers and other digital indicators.
- Correlation with internal intelligence and authorised threat feeds.
- Safe website capture with URL, redirect, status, screenshot, timestamp and SHA-256.
- Domain and infrastructure enrichment.
- Passive payment-mode analysis and sixteen payment red-flag categories.
- Configurable payment and website risk scoring.
- Hybrid website/fraud classification.
- Mandatory human verification.
- Draft Section 79(3)(b) notices based on verified records.
- Periodic monitoring, alerts and CSV/XLSX export.

### P2 source requirements
- Local desktop application running on the investigator's computer.
- Exactly one manually selected evidence folder per case.
- IO and Administrator roles, with backend-enforced permissions.
- Administrator cannot chat, parse files or generate documents.
- Folder scan and file inventory before parsing; IO confirms selected files.
- SHA-256 of original file bytes before processing; source folder read-only.
- CDR, IPDR, CAF and bank statement parsers with row/page provenance.
- Optional local OCR initiated by the IO, page-level confidence.
- Tamil, English and mixed-language chat.
- Every factual answer cites case, file and row/page.
- If data is absent, the system must say so and must not guess.
- SQL/Python deterministic calculations and correlations.
- Cross-case links with source citations, while chat memory remains case-isolated.
- Next-step guidance with source reasons.
- Legal provisions only when explicitly requested, always advisory and subject to Legal Cell verification.
- Officer-supplied templates, missing-field checks, PDF/DOCX reports and letters, plain-text email drafts.
- No email sending.
- Append-only audit log.
- Fully offline operation, local model and no external API calls.
- Model version, licence, SHA-256, evaluation report and minimum hardware specification.

### P3 source requirements
- Connect authorised accounts to messaging/social platforms and permitted e-commerce interfaces.
- Receive and send permitted messages through real integrations.
- Maintain separate conversation histories and platform/conversation identifiers.
- Investigator creates the case, supplies suspect lead and approves objective and scope.
- AI conversation management within approved boundaries.
- Information extraction from messages, preserving the original message.
- Label information as observed identifier, unverified claim or AI inference.
- Cross-platform and cross-case correlation, distinguishing exact matches from similarity.
- Behaviour/Modus Operandi classification with evidence.
- Unified conversation dashboard, pause, stop, manual takeover and approval controls.
- Evidence preservation of messages, timestamps, IDs, attachments, AI actions and investigator interventions.
- PDF reports and CSV/XLSX structured exports.
- Genuine integrations must be demonstrated; mocks must never be represented as live.
- Use test accounts, consenting participants and authorised websites for demonstrations.
- No credential/OTP solicitation, unauthorised access, malicious content, financial transactions or bypass of platform controls.

## 2.2 Requirement traceability

Every requirement must have:
- Unique ID.
- Source project and source requirement reference.
- Priority: Mandatory / Should / Optional.
- Implementation module.
- Acceptance test ID.
- Status: Not Started / In Progress / Implemented / Tested / Accepted / Blocked.
- Reviewer and review date, where applicable.

Create and maintain `docs/REQUIREMENTS_TRACEABILITY.md`. Do not delete source requirements without a documented change decision.

## 2.3 Conflicts and decisions

Where source blueprints differ, use this decision register:

| Topic | Source variation | Programme decision |
|---|---|---|
| P2 database | P2 functional requirements specify local PostgreSQL. Earlier combined prompt proposed SQLite. | **PostgreSQL is mandatory for P2** because the P2 source specification explicitly requires it. SQLite may be used only for isolated unit tests or a separately approved lightweight demo, not as a silent replacement. |
| P1/P2/P3 network | P1 needs optional public enrichment/capture; P2 must be fully offline; P3 needs authorised platform connectivity. | Separate deployment/network zones. P2 is air-gapped/offline. P1 uses controlled egress only when authorised. P3 uses approved platform connectors in a separately controlled integration zone. |
| Shared intelligence | P2 permits cross-case links within the IO's cases. P1/P3 produce other intelligence records. | No automatic unrestricted cross-project data sharing. Use explicit authorised export/import, provenance, data minimisation and access checks. |
| Frontend | Source blueprints mention different UI frameworks. | Use React + TypeScript for new web/desktop UI, unless an existing approved implementation must be retained. |
| Local AI | Model candidates differ. | Model selection follows benchmark and licence review. No model is declared suitable before measured evaluation. |
| Agent autonomy | P3 asks for adaptive conversation management. | Autonomy is limited to a case-specific, investigator-approved objective, connected account, platform permissions and explicit stop conditions. |

All unresolved legal, operational, procurement, data-access and platform-approval questions must remain visible in `docs/OPEN_DECISIONS.md`.

---

# 3. Business Objectives and Success Measures

| ID | Objective | Measure |
|---|---|---|
| BO-01 | Reduce manual NCRP triage | Time to import and review a representative complaint batch |
| BO-02 | Improve indicator discovery | Precision/recall by indicator type on a labelled evaluation set |
| BO-03 | Improve intelligence correlation | Exact-match accuracy and separately measured fuzzy-match false-positive rate |
| BO-04 | Preserve evidence traceability | Percentage of stored outputs with valid source references and hashes |
| BO-05 | Improve case-record analysis | Correctness of deterministic analytics against independently calculated test results |
| BO-06 | Reduce unsupported AI claims | Fabrication rate and refusal accuracy on adversarial test sets |
| BO-07 | Improve bilingual usability | Native-speaker evaluation for Tamil, English and mixed-language tasks |
| BO-08 | Improve drafting efficiency | Time to prepare reviewed document drafts using approved templates |
| BO-09 | Preserve investigator control | 100% of controlled actions have approval/actor records as required |
| BO-10 | Ensure deployment separation | Verified offline operation for P2 and verified egress policy for P1/P3 |

Do not claim savings, accuracy, throughput or operational outcomes until measured in a representative test or pilot.

---

# 4. Stakeholders, Users and Roles

## 4.1 Stakeholders
- Cyber Crime Wing leadership and authorised programme owners.
- Cyber Patrolling Officers.
- Investigating Officers.
- Analysts and reviewers.
- Supervisors / nodal officers.
- System administrators.
- Legal Cell.
- Police IT / cybersecurity / infrastructure teams.
- Data protection, records and audit reviewers.
- Platform/API providers and authorised intelligence-source providers, where applicable.
- Public users of the informational page, if one is published.

## 4.2 Role model

### P1 roles
- Cyber Patrolling Officer.
- Analyst / Reviewer.
- Supervisor / Nodal Officer.
- System Administrator.

### P2 roles
- Investigating Officer (IO).
- Administrator.

P2's role separation is strict: Administrator can manage accounts, view/export audit, anonymise approved data and install model updates, but cannot chat, parse evidence or generate documents. Enforce this in backend authorisation.

### P3 roles
- Investigating Officer / Case Owner.
- Conversation Reviewer / Supervisor, if approved.
- Connector Administrator.
- System Administrator.

Connector administrators may configure authorised integrations but must not automatically gain access to case content. Separate platform credentials from case evidence permissions.

Role names and approval rights require formal confirmation by the responsible authority.

---

# 5. Scope

## 5.1 In scope

### P1
- NCRP import and validation.
- Indicator extraction and normalisation.
- Local intelligence correlation.
- Configurable authorised enrichment.
- Passive website evidence capture.
- Domain and infrastructure intelligence.
- Payment-mode extraction and red flags.
- Explainable scoring.
- AI-assisted classification.
- Human verification.
- Draft notice generation.
- Periodic monitoring and reporting.

### P2
- Local desktop experience.
- Authentication and role control.
- Case and folder management.
- Read-only evidence intake.
- File hashing and inventory.
- CDR/IPDR/CAF/bank parsing.
- Optional local OCR.
- Structured query and analytics.
- Tamil/English case-grounded chat.
- Per-case memory and authorised cross-case entity linking.
- Next-step guidance.
- On-request advisory legal guidance.
- Template-driven document generation.
- Append-only audit.
- Fully offline packaging and operation.

### P3
- Authorised connector framework.
- Connected account management.
- Approved conversation setup.
- AI-assisted conversation management within scope.
- Message capture and evidence provenance.
- Identifier extraction.
- Cross-platform correlation.
- Behavioural pattern analysis.
- Account intelligence profiles.
- Investigator controls and manual takeover.
- Reports and exports.

## 5.2 Out of scope

- Autonomous legal or enforcement decisions.
- Automated blocking, takedown or submission of notices.
- Unauthorised suspect engagement.
- Real-suspect engagement in student/hackathon demonstrations.
- CAPTCHA or authentication bypass.
- Password/OTP collection or solicitation.
- Financial transactions.
- Malware delivery, exploitation or vulnerability testing.
- Unapproved scraping or platform automation.
- External AI processing of case evidence.
- Automatic training/fine-tuning on real case data.
- Unrestricted data pooling across P1/P2/P3.
- Public access to operational case records.

---

# 6. High-Level Product Architecture

## 6.1 Architecture principle

Use a **three-workstream architecture with shared standards**, not one monolithic application with unrestricted access to all data.

```text
                    GOVERNANCE / COMMON STANDARDS
           Identity policy • Audit format • Evidence metadata
          Indicator vocabulary • Report conventions • Model registry
                                |
             +------------------+------------------+
             |                  |                  |
             v                  v                  v
       P1 CYBER PATROL      P2 INVESTIGATION    P3 INTERACTIVE
       controlled egress    air-gapped desktop  approved connectors
       NCRP / OSINT         CDR/IPDR/CAF/Bank   messages / websites
       passive capture      local LLM + SQL     conversation agents
       payment intelligence evidence analysis   extraction / profiling
             |                  |                  |
             v                  v                  v
       P1 local database    P2 local PostgreSQL  P3 integration store
       evidence vault       case evidence store  conversation evidence
             |                  |                  |
             +------------------+------------------+
                                |
                    CONTROLLED DATA EXCHANGE ONLY
           Explicit approval • minimisation • provenance • audit
           Anonymisation where required • no automatic sync
```

## 6.2 Deployment trust zones

### Zone A: P1 controlled enrichment environment
- Local application and database.
- Optional internet egress through an allowlisted proxy.
- Browser capture in an isolated worker.
- No access to P2 workstation evidence directories.
- External feeds must be authorised and configurable.
- External enrichment can be disabled; core import/extraction/correlation/scoring/review must still work.

### Zone B: P2 offline investigation workstation
- Desktop application.
- FastAPI bound to `127.0.0.1` only.
- Local PostgreSQL.
- Local AI model and all required dependencies.
- Evidence folder opened read-only.
- No telemetry, cloud calls, external API calls or auto-update checks.
- Network-disabled acceptance test.
- Must not share a machine with P1 internet-facing workers.

### Zone C: P3 authorised integration environment
- Connector services use official APIs or expressly permitted mechanisms.
- Credentials stored in secure OS-backed storage or approved secret manager.
- Connector egress restricted to approved platform endpoints.
- Case and connector permissions are separate.
- Platform restrictions, rate limits and terms must be respected.
- Integration unavailable/restricted states must be explicit.
- No live suspect engagement in demonstration environments.

## 6.3 Controlled data exchange

Any exchange between projects requires:
1. Explicit authority and purpose.
2. Data-owner approval.
3. Minimum necessary fields.
4. Source provenance and export manifest.
5. Recipient access control.
6. Audit record of export and import.
7. Anonymisation or redaction where required.
8. Integrity verification after transfer.
9. Defined retention and deletion handling.

P2's air-gapped constraint must not be weakened by shared services. Data from P1 or P3 must not be pushed into P2 over a network. If an approved transfer is required, use a controlled offline export/import procedure with validation and audit.

---

# 7. Functional Requirements

## 7.1 P1: Cyber Patrolling & Digital Intelligence

### P1-FR-01 NCRP ingestion
- Accept XLSX and CSV.
- Analyse Crime Additional Information and suspect detail fields.
- Support configurable column mapping.
- Preserve original file and SHA-256.
- Show rows read, accepted, duplicate, rejected and warnings.
- Never silently discard a row.

### P1-FR-02 Indicator extraction
Extract:
- Websites and URLs.
- Domains.
- Social profile URLs and handles.
- Instagram/Facebook identifiers.
- Telegram usernames/channels/groups.
- WhatsApp links/numbers.
- Email addresses.
- Phone numbers.
- Payment identifiers and links.
- Other configured digital identifiers.

Use deterministic patterns, NLP and optional local LLM contextual extraction. Preserve raw value, normalised value, source complaint, source span, extraction method and confidence.

### P1-FR-03 Intelligence correlation
Compare against local intelligence and authorised feeds:
- Exact and normalised domain matches.
- Repeated URLs and handles.
- TLD variations and look-alike domains.
- Typographical/homoglyph similarity.
- Repeated phone, email and payment identifiers.
- Previous complaints and actions.
- Related infrastructure and payment signals.

Statuses must distinguish NEW, PREVIOUSLY_REPORTED, BLACKLISTED_CONFIRMED, REPORTED, SUSPECTED, UNDER_MONITORING, PREVIOUSLY_ACTIONED, WHITELISTED, NOT_FOUND and UNKNOWN.

### P1-FR-04 Passive website capture
Record requested/final URL, redirect chain, HTTP status, title, visible text, screenshot, timestamp, screenshot/text hashes and failure code.

Failure codes include unavailable, login required, private profile, suspended, access denied, CAPTCHA, geo-block, timeout, expired domain, DNS failure, TLS error, offline/not run and other.

No credentials, form submission, payment, CAPTCHA bypass, downloads or active probing.

### P1-FR-05 Domain intelligence
Where available and authorised, collect registrar, dates, status, abuse contact, DNS, nameservers, MX, IP, ASN, hosting, CDN/proxy and TLS/certificate data. Every value requires source, timestamp and status.

### P1-FR-06 Payment intelligence
Identify publicly displayed UPI, QR, bank transfer, IMPS/NEFT/RTGS, card, net banking, gateway, wallet, cryptocurrency, gift card, payment links and other payment mechanisms.

Implement the sixteen source-defined red flags as separate configurable rules. Do not claim an unfamiliar gateway is illegal without authoritative verification.

### P1-FR-07 Risk scoring
Produce separate payment and website risk scores. Show triggered flags, applicable criteria, weights, weighted score, percentage, risk level, evidence references and rule-set version. If no criteria apply, use NOT_ASSESSED, not zero risk.

### P1-FR-08 Classification
Recommend website/fraud type using observable features, rules, optional similarity and local LLM. Provide confidence, evidence, rationale, missing/contradictory information and model version.

### P1-FR-09 Human verification
Allow authorised reviewer to accept, reject, modify, mark benign/false positive or require further examination. Record reviewer, timestamp, remarks and supporting evidence. AI cannot finalise classification.

### P1-FR-10 Draft notice
Generate draft DOCX/PDF Section 79(3)(b) notice templates only from human-verified records. Do not auto-submit or send. Legal wording, authority, recipients and required fields must be approved by Legal Cell / competent authority.

### P1-FR-11 Monitoring and reports
Monitor configured domain/infrastructure/payment/content changes with rate limits and source status. Export reports and structured records to CSV/XLSX.

## 7.2 P2: AI Investigation Chat & CoWork

### P2-FR-01 Authentication and access
- Username/password login.
- IO and Administrator roles.
- Bcrypt or equivalent password hashing.
- Configurable application inactivity lock, default 30 minutes.
- Backend permission enforcement.
- Admin blocked from chat, parsing, OCR and document generation.

### P2-FR-02 Case management
- IO creates cases with crime number, incident date, station, district and description.
- IO manually links exactly one folder per case.
- Cases can be reopened with complete history.
- Chat history and memory isolated per case.
- Common data across the IO's cases may be identified with citations to both case and source record.

### P2-FR-03 File inventory and intake
- Scan folder and identify CSV, XLSX/XLS, native PDF, scanned PDF, image, text or unsupported.
- Display file name, type, size and status.
- Wait for IO confirmation.
- IO selects files to parse.
- Identify CDR/IPDR/CAF/Bank/Other and allow correction.
- Continue after unsupported file failures and report reasons.

### P2-FR-04 Evidence integrity
- SHA-256 raw bytes before processing.
- Source folder read-only.
- Never modify, rename, re-encode or delete original evidence.
- Store file name, size, hash and timestamp.
- Generated documents hashed and versioned; never overwrite earlier versions.
- Reports include case number, source file names/hashes, author, timestamp and required disclaimer.
- Letters/email drafts include case number, author and timestamp, without report-only disclaimer/hashes.

### P2-FR-05 Parsing
- CDR CSV/XLSX/XLS including metadata above headers.
- IPDR source/destination IP, ports, session times, data volume and NAT/public IP details where present.
- CAF subscriber fields including name, relation, DOB, address, ID, SIM/ICCID, IMEI at activation, activation date, operator and circle.
- Bank statements CSV/XLSX/PDF into transaction-level records.
- Per-operator and per-bank layout adapters.
- Each row links to source file and row/page.
- Import summary shows accepted/rejected/warnings; no silent rejection.

### P2-FR-06 OCR
- Optional.
- Local only.
- Initiated by IO.
- Page-by-page.
- Store OCR output separately.
- Record page confidence.
- Low-confidence data requires review.
- Chat answers using OCR must identify OCR source and confidence.

### P2-FR-07 Bilingual chat
- Tamil, English and mixed-language questions.
- Respond in the investigator's language.
- Factual answers cite case, file and row/page.
- If data is absent, state that it is not in the stored records.
- Support follow-up questions and per-case memory.

### P2-FR-08 Analytics and correlation
- Suspect/number profile across available CDR, IPDR, CAF and bank records.
- Top contacts, busiest days, time windows, first/last calls and unique/repeat contacts.
- Call-to-bank transaction correlation within configurable time windows.
- IPDR IP matching against other case data.
- Call forwarding, night activity and activity spikes where records support detection.
- Rapid credit/debit and round-amount transfer patterns.
- All patterns labelled as indicators requiring IO verification.

### P2-FR-09 Investigation guidance
- “What next?” suggestions based on identified gaps/leads.
- Every suggestion cites the finding and source record.
- Structured case summary on request.

### P2-FR-10 Legal guidance
- Only when explicitly requested.
- Advisory only.
- Cite supporting case facts.
- Subject to Legal Cell verification.
- Do not invent current law, statutory sections or legal conclusions.

### P2-FR-11 Documents
- Officer-supplied templates stored for reuse.
- Ask for missing mandatory fields before generation.
- Reports and letters in PDF/DOCX.
- Email drafts in plain text.
- Never send email.
- Save in a system-managed output folder excluded from evidence scans.
- Version and hash every generated document.

### P2-FR-12 Audit
Log login, case access, folder assignment, scan, parse, OCR, analysis query, document generation, export, model load/version and relevant administrative actions. Append-only. Admin can view/export but cannot edit/delete.

### P2-FR-13 Offline model and deployment
- Local model only.
- No external API calls or telemetry.
- Self-contained offline package.
- Model name/version/licence/hash recorded.
- No automatic training on case data.
- Only anonymised data may be exported by an authorised Administrator for development, subject to policy.
- Evaluation on held-out test data for Tamil, English, mixed language, answer correctness and fabrication/refusal rate.
- Minimum hardware specification documented and tested.

## 7.3 P3: Interactive Honeypots & Suspect Account Profiling

### P3-FR-01 Platform connector framework
Support connector architecture for:
- Facebook Messenger.
- Instagram Direct Messages.
- WhatsApp.
- Telegram.
- X.
- Approved e-commerce website communication interfaces.

Use official APIs or expressly permitted integration mechanisms. Connector availability depends on platform approval, API access and account permissions. Do not claim a connector is live until end-to-end tested.

### P3-FR-02 Account and conversation management
- Connect/manage authorised accounts.
- Receive and send permitted messages.
- Record originating platform and conversation IDs.
- Maintain separate conversation histories.
- Support multiple approved conversations.
- Record connection, permission, delivery and platform errors.

### P3-FR-03 Case and engagement approval
IO creates case and supplies complaint reference, fraud category, lead identifiers, background and references. IO selects connected account, engagement objective, scope, limits and stop conditions. Outbound contact requires explicit approval and platform permission.

### P3-FR-04 Adaptive conversation management
AI understands incoming messages, maintains context, generates context-aware replies and selects relevant follow-up questions within approved boundaries. It must pause/escalate on uncertainty, sensitive requests, scope changes or policy restrictions. It must not expand to new accounts or objectives without fresh approval.

### P3-FR-05 Information extraction
Extract names/aliases, phone, email, social handles, profile URLs, Telegram/WhatsApp identifiers, UPI/payment IDs, voluntarily shared bank details, crypto wallet, websites/domains, claimed locations, associated people/accounts/organisations, products/services and fraud narratives.

Every extracted item must retain:
- Original message ID and content reference.
- Platform and conversation.
- Timestamp.
- Extraction method and confidence.
- Type: observed identifier / unverified claim / AI inference.
- Review status.

### P3-FR-06 Cross-platform correlation
Compare exact identifiers and weaker similarities across conversations/platforms/cases. Show match type, evidence and confidence. Do not infer common ownership solely from shared indicators. Investigator must approve or reject suggested relationships.

### P3-FR-07 Behaviour and modus operandi
Analyse possible investment/trading, recruitment, task, e-commerce, customer-care impersonation, loan/financial service and other online fraud patterns. Every classification cites original messages and remains subject to review.

### P3-FR-08 Dashboard and investigator controls
Show connected accounts, integration status, active/paused/completed/failed conversations, messages, AI actions, extracted indicators, related accounts, alerts and pending approvals. Provide pause, stop, manual takeover, review and correction.

### P3-FR-09 Account profile
Generate evidence-linked profiles with platform/account identifiers, disclosed names, contact/payment identifiers, related websites/accounts, claimed locations, possible fraud type, conversation findings, matches, contradictions, unresolved questions and verification status. Profile is intelligence, not conclusive identity.

### P3-FR-10 Evidence and reports
Preserve original messages, message IDs, timestamps, attachments/references, platform IDs, AI actions, investigator interventions, website interactions, delivery errors and export hashes. Keep original records distinct from summaries/annotations. Export PDF reports and CSV/XLSX intelligence.

### P3-FR-11 Safety and demo requirements
- Use authorised accounts and platform-supported mechanisms.
- No CAPTCHA/authentication bypass.
- No credential/OTP solicitation.
- No unauthorised access.
- No malicious content.
- No financial transactions.
- Demonstrations use test accounts, consenting participants and authorised sites.
- Demonstrate at least two genuine end-to-end platform integrations and two differently structured authorised e-commerce test sites if those are mandated by the evaluation.
- Other connectors remain clearly marked pending until genuinely demonstrated.

---

# 8. Shared Platform Services and Standards

Shared components may include common libraries and standards, but must be deployed separately where trust boundaries require.

## 8.1 Common capabilities
- User/role policy patterns.
- Audit event schema and verification utilities.
- Evidence metadata and SHA-256 utilities.
- Indicator type vocabulary and normalisation libraries.
- Report metadata conventions.
- Model registry and model card format.
- Versioned configuration.
- Error codes and observability conventions.
- Secure export/import manifest.

## 8.2 Shared indicator vocabulary
At minimum:
- URL, DOMAIN, EMAIL, PHONE, SOCIAL_HANDLE, SOCIAL_PROFILE_URL.
- TELEGRAM_ID, WHATSAPP_ID.
- UPI_ID, BANK_ACCOUNT, PAYMENT_LINK, PAYMENT_GATEWAY.
- CRYPTO_WALLET.
- IP_ADDRESS, IMEI, IMSI, SIM_ICCID.
- PERSON_NAME, ALIAS, ORGANISATION, LOCATION.
- CERTIFICATE, ASN, NAMESERVER.

Do not conflate an observed identifier with a verified person or entity.

## 8.3 Evidence provenance standard
Every evidence item should capture:
- Evidence ID.
- Project and case/batch reference.
- Source system/platform.
- Source file/message/page/row/URL.
- Original or derived classification.
- Raw value/content reference.
- SHA-256 and file size where applicable.
- Capture/ingestion timestamp and timezone.
- Collector/worker/user.
- Processing/model version.
- Access classification.
- Review/verification status.

SHA-256 supports integrity checking against a recorded hash. It does not alone prove authenticity, ownership, truth or legal admissibility.

---

# 9. Recommended Technology Architecture

## 9.1 Frontend
- React + TypeScript + Vite.
- Tailwind CSS and accessible component library.
- TanStack Query for API data.
- React Router.
- Zod for client-side schema validation where useful.
- Desktop wrapper for P2: Tauri or Electron, selected after packaging/security evaluation.
- Responsive desktop-first UI.

## 9.2 Backend
- Python 3.11+.
- FastAPI.
- Pydantic v2.
- SQLAlchemy 2.x.
- Alembic.
- Modular service/repository architecture.
- Background worker strategy appropriate to each deployment zone.

## 9.3 Databases
- P1: local PostgreSQL recommended for structured intelligence and concurrent worker activity.
- P2: local PostgreSQL required by the source functional requirements.
- P3: PostgreSQL recommended for conversation, connector and evidence metadata.
- Do not use one shared database across the three trust zones.
- SQLite may be used for local unit tests, fixtures or an approved prototype only.

## 9.4 AI/ML
- Local LLM through llama.cpp or Ollama, packaged for offline use where required.
- Model selection after Tamil/English/mixed-language bake-off.
- Regex and deterministic rules for structured extraction.
- spaCy or equivalent NLP for contextual extraction.
- Optional local embeddings for similarity search.
- LangGraph or equivalent orchestration only where multi-step state is genuinely required.
- Pydantic validation for all model outputs.
- No external hosted model calls for P2 or sensitive case data.

## 9.5 P1 browser and enrichment
- Playwright + Chromium in an isolated worker.
- Egress proxy allowlist.
- SSRF protection.
- Rate limits and timeouts.
- RDAP/WHOIS, DNS, ASN, TLS and authorised intelligence adapters.
- External data sources disabled until configured and authorised.

## 9.6 P2 parsing and OCR
- Polars or pandas for tabular processing.
- openpyxl for XLSX.
- pdfplumber or approved PDF parser for text-layer PDFs.
- Tesseract or PaddleOCR locally, including Tamil and English models where quality is verified.
- Per-format adapters for telecom operators and banks.
- Chunked/streaming parsing and resumable jobs.

## 9.7 P3 integration
- Adapter interface per platform.
- OAuth/token handling only where platform supports it.
- Secure credential storage.
- Webhook verification where applicable.
- Platform-specific rate limiting and delivery status.
- Playwright only for expressly permitted website interfaces; do not evade controls.

## 9.8 Document generation
- python-docx.
- ReportLab or approved PDF renderer.
- Jinja2 for templates where appropriate.
- Versioned outputs and SHA-256.

---

# 10. Core Data Model

Design separate schemas per project, with common metadata conventions.

## 10.1 P1 entities
- `users`, `roles`, `audit_events`
- `import_batches`, `complaints`, `complaint_source_rows`
- `indicators`, `indicator_occurrences`
- `domains`, `domain_intelligence`, `intelligence_sources`
- `correlation_matches`
- `website_captures`, `capture_redirects`, `evidence_files`
- `payment_findings`, `red_flag_rules`, `red_flag_observations`
- `scoring_config_versions`, `risk_assessments`, `risk_assessment_flags`
- `classification_recommendations`, `human_verifications`
- `notice_templates`, `generated_notices`
- `monitoring_targets`, `monitor_runs`, `monitor_changes`, `alerts`

## 10.2 P2 entities
- `users`, `roles`
- `cases`, `case_folder_bindings`
- `source_files`, `file_inventory`, `import_issues`
- `record_cdr`, `record_ipdr`, `record_caf`, `record_bank_txn`
- `ocr_pages`, `ocr_fields`
- `case_entities`, `cross_case_matches`
- `chat_messages`, `case_summaries`, `query_runs`, `query_citations`
- `document_templates`, `generated_documents`
- `audit_events`, `model_registry`

Every parsed row must retain `case_id`, `source_file_id`, row/page/sheet reference, raw row and normalised representation.

## 10.3 P3 entities
- `cases`, `engagement_approvals`, `engagement_scopes`
- `platform_connectors`, `connected_accounts`, `connector_permissions`
- `conversations`, `messages`, `message_attachments`
- `conversation_actions`, `delivery_events`
- `extracted_indicators`, `indicator_evidence`
- `account_profiles`, `profile_observations`
- `correlation_matches`, `relationship_reviews`
- `conversation_summaries`, `investigator_interventions`
- `evidence_exports`, `reports`, `audit_events`

## 10.4 Data modelling rules
- Stable opaque IDs.
- Foreign keys and referential integrity.
- UTC timestamps stored consistently, with original timezone retained where relevant.
- Sensitive fields encrypted at rest where supported.
- Do not store platform passwords in plaintext.
- Separate original records from summaries and AI annotations.
- Preserve version history for generated documents and configuration.
- Index high-use lookup fields.
- Apply retention rules only after formal approval.

---

# 11. AI Architecture and Hallucination Controls

## 11.1 P1 AI pattern
- Deterministic extraction first.
- NLP contextual extraction second.
- Local LLM contextual suggestion third.
- Rules calculate risk.
- AI recommends classification.
- Human confirms/rejects/modifies.
- Evidence and rationale are mandatory.

## 11.2 P2 plan-execute-narrate pattern

```text
IO question (Tamil / English / mixed)
          |
          v
Intent classification
          |
          v
Schema-validated query plan
          |
          v
Whitelisted SQL / Python analytics
          |
          v
Rows + source citations
          |
          v
Local LLM narrates only supplied results
          |
          v
Numeric/entity/citation validation
          |
          v
Answer in investigator's language
```

The LLM must not independently calculate counts, totals, rankings or joins where deterministic code can do so. Prefer a fixed query library. Do not permit unrestricted model-generated SQL against evidence tables.

## 11.3 P3 agent pattern
- Conversation Management Agent.
- Information Extraction Agent.
- Intelligence Correlation Agent.
- Profiling and Reporting Agent.
- Orchestrator with explicit scope state and permission checks.

Agents are logical services; they do not need separate autonomous processes. Every action is bounded by approved scope and platform permissions.

## 11.4 Required AI safeguards
- Strict JSON schemas.
- Source evidence references.
- Prompt/model versioning.
- Refusal when data is absent.
- Confidence and uncertainty.
- Contradictory evidence.
- No unsupported personal identity inference.
- No conclusion of guilt.
- Human review for important findings.
- Adversarial testing.
- No training on real case data by default.

---

# 12. Security, Privacy and Legal Governance

## 12.1 Security controls
- Backend-enforced RBAC.
- Secure password hashing.
- Session and inactivity lock.
- P2 localhost-only binding.
- P2 zero outbound network traffic.
- P1/P3 allowlisted egress only.
- SSRF protections for URL capture.
- Read-only evidence folders for P2.
- File validation and size limits.
- Path traversal and injection protection.
- XSS-safe rendering of captured content.
- Secrets outside source control.
- No sensitive values in logs.
- Encryption at rest where supported.
- Secure backups and restore tests.
- Append-only audit logs and hash-chain verification.
- Dependency scanning and pinned versions.
- Restricted export/download permissions.

## 12.2 Legal and policy review gates
Before live deployment, obtain official decisions on:
- Authority to access NCRP exports and case records.
- Legal basis and permitted purpose for processing.
- Permitted public website capture and retention.
- Approved threat-intelligence sources and licences.
- Platform API permissions and account authorisation.
- Permitted scope of AI-managed conversations.
- Role and notice-approval matrix.
- Legal templates and statutory interpretation.
- Retention, archival and deletion periods.
- Data sharing and anonymisation procedure.
- Evidence handling, disclosure and chain-of-custody procedures.
- Hosting, network segmentation and security accreditation.
- Model licence and police IT policy approval.

Do not represent the system as legally compliant or approved until these reviews are completed and recorded.

## 12.3 Mandatory disclaimers
Display in relevant screens and reports:

**“This system provides investigative intelligence and decision support. AI-generated outputs, risk scores, classifications and correlations are not conclusive findings of fraud, identity or guilt. All findings require review by authorised personnel and must be assessed with the original evidence and applicable law.”**

P2 reports must also include the source-required statement:

**“This document is a processed extract. Original files are preserved unaltered.”**

---

# 13. User Experience and Screens

## 13.1 Common design language
- Professional, restrained, high-contrast interface.
- Light backgrounds, neutral surfaces and readable typography.
- Red for warnings, yellow/black for operational highlights, green for verified/benign.
- No decorative gradients or unnecessary animation.
- Keyboard accessibility and semantic HTML.
- Status must never rely on colour alone.
- Plain-language labels, with Tamil and English support where required.

## 13.2 P1 screens
- Overview dashboard.
- NCRP import.
- Complaint queue.
- Complaint detail.
- Indicator explorer.
- Domain dossier.
- Website evidence viewer.
- Payment intelligence.
- Risk assessment.
- Human verification.
- Notice builder.
- Monitoring and alerts.
- Reports and exports.
- Administration and audit.

## 13.3 P2 screens
- Login and inactivity lock.
- Case list and case creation.
- Folder selection.
- File inventory and parsing confirmation.
- Import summary and rejected rows.
- Parsed record explorers.
- Suspect/number profile.
- Cross-case matches.
- Tamil/English chat.
- Evidence citations.
- OCR review.
- Investigation guidance.
- Legal advisory response.
- Template manager and document studio.
- Audit export and model administration.

## 13.4 P3 screens
- Connected platform accounts.
- Connector status and permissions.
- Case and suspect lead creation.
- Engagement approval/scope.
- Conversation dashboard.
- Conversation timeline.
- AI actions and extracted indicators.
- Account profile.
- Correlation review.
- Manual takeover / pause / stop.
- Evidence export and reports.

## 13.5 Public information page
A public page may explain purpose, safeguards, scope and limitations. It must not expose operational records, case data, internal intelligence, account identifiers, screenshots or suspect profiles. Show prototype status until formal approval.

---

# 14. Non-Functional Requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Security | Backend permission enforcement and least privilege |
| NFR-02 | P2 offline | Zero outbound network calls; verified with network monitoring |
| NFR-03 | P1/P3 network | Explicit allowlist, rate limits, source logging and graceful degradation |
| NFR-04 | Evidence | Hash original files and derived evidence; preserve provenance |
| NFR-05 | Reliability | Per-file/job failure isolation and resumability |
| NFR-06 | Performance | Benchmark representative volumes and publish actual results |
| NFR-07 | Usability | Clear labels and plain-language workflows for non-technical officers |
| NFR-08 | Accessibility | Keyboard, contrast, semantic and screen-reader support |
| NFR-09 | Audit | Append-only audit with verifiable integrity |
| NFR-10 | AI transparency | Model/version/prompt/config traceability |
| NFR-11 | Maintainability | Modular adapters and versioned schemas/configuration |
| NFR-12 | Portability | Reproducible local installation and offline bundle for P2 |
| NFR-13 | Data protection | Encryption at rest where supported; no sensitive data in logs |
| NFR-14 | Observability | Job status, errors, latency and resource metrics without leaking case data |

### Performance targets to test
- P1: NCRP batch throughput based on a representative 1,000+ row file and larger pilot volumes.
- P2: source requirement of 100,000-row CDR parsing within a few minutes. Measure on minimum target hardware.
- P2: structured queries and chat latency measured at p50/p95.
- P3: connector delivery and response latency measured per platform.
- All targets must be validated in the deployment environment. Do not state untested targets as achieved.

---

# 15. Implementation Plan and SDLC Roadmap

The programme should be implemented in dependency order. P2 is the foundation for evidence-grounded investigation, but P1 and P3 can be developed as separate workstreams with shared standards. Avoid making P2 dependent on internet-facing P1/P3 services.

## Phase 0: Discovery, governance and architecture (Weeks 1–2)

### Activities
1. Inspect existing repositories and code.
2. Review all three source specifications and blueprints.
3. Create requirements traceability matrix.
4. Confirm role model and approval workflows.
5. Obtain sample/redacted NCRP, CDR, IPDR, CAF and bank formats.
6. Identify authorised threat feeds and platform APIs.
7. Obtain legal and policy review inputs.
8. Confirm target workstation hardware.
9. Decide desktop wrapper and packaging strategy.
10. Define deployment trust zones and controlled data exchange.

### Deliverables
- BRD baseline.
- System context and deployment diagrams.
- Architecture decision records.
- Data classification and threat model.
- Open decisions register.
- Test strategy.
- Synthetic dataset generator.

### Exit criteria
- Scope and boundaries approved.
- Critical legal/network/data questions assigned owners.
- No major unresolved architecture contradiction.

## Phase 1: Shared engineering foundation (Weeks 3–4)

### Activities
- Monorepo or coordinated repositories.
- Shared API conventions and error model.
- Shared evidence metadata and hashing library.
- Audit event conventions.
- Model registry format.
- React/TypeScript design system.
- FastAPI service templates.
- CI tests, linting, type checking and dependency scanning.
- Separate environment configurations for P1/P2/P3.

### Deliverables
- Repository scaffolds.
- Common libraries.
- Architecture and developer documentation.
- CI pipeline.

### Exit criteria
- All three services build independently.
- P2 has no outbound network dependency.
- Shared libraries do not create cross-zone runtime dependencies.

## Phase 2: P2 desktop, authentication, cases and evidence intake (Weeks 5–8)

### Activities
1. Desktop shell and React UI.
2. FastAPI bound to loopback.
3. Local PostgreSQL setup.
4. IO/Admin authentication and RBAC.
5. 30-minute inactivity lock.
6. Case creation and manual folder binding.
7. Read-only folder scanning.
8. SHA-256 at first read.
9. File inventory and IO confirmation.
10. Append-only audit foundation.

### Deliverables
- Working desktop login.
- Case management.
- Folder inventory.
- Evidence hashing.
- Role tests and audit tests.

### Exit criteria
- Admin receives 403 on IO-only endpoints.
- Source folder bytes and mtimes unchanged after scan.
- Audit UPDATE/DELETE rejected.
- P2 works without network.

## Phase 3: P2 parsers and OCR (Weeks 9–12)

### Activities
- CDR adapters for supplied operator formats.
- IPDR parser.
- CAF parser.
- Bank statement adapters.
- Header detection and metadata-line handling.
- Row-level source links.
- Rejected-row tracking.
- Resumable processing.
- Optional local OCR, page confidence and review.

### Deliverables
- Parser registry.
- Import summary UI.
- Parsed record explorers.
- OCR review.
- Test corpus and performance report.

### Exit criteria
- Each row resolves to source file and row/page.
- No silent rejects.
- 100,000-row CDR benchmark measured and reported.
- OCR runs only on IO instruction.

## Phase 4: P2 deterministic analytics and bilingual chat (Weeks 13–16)

### Activities
- Whitelisted query library.
- Query plan schema.
- SQL/Python analytics.
- Suspect profile.
- Frequency/ranking.
- Time-window queries.
- Call/bank correlation.
- IPDR matching.
- Financial and activity pattern indicators.
- Local LLM model bake-off.
- Tamil/English/mixed-language chat.
- Citation validator and numeric/entity guard.
- Per-case memory and cross-case link index.

### Deliverables
- Grounded chat.
- Analytics modules.
- Model card and evaluation report.
- Adversarial refusal test suite.

### Exit criteria
- Every factual answer cites source rows/pages.
- Unanswerable prompts correctly refuse at agreed acceptance threshold.
- Calculations are independently verified.
- No cross-case chat memory leakage.
- Tamil quality evaluated by native speakers.

## Phase 5: P2 guidance, documents and offline packaging (Weeks 17–19)

### Activities
- Next-step suggestions with cited findings.
- Legal guidance only on explicit request.
- Template manager.
- Missing-field prompts.
- DOCX/PDF/TXT generation.
- Versioning and hashes.
- Admin anonymisation workflow.
- Signed offline model/dependency bundle.
- Backup/restore and installation tests.

### Deliverables
- Document studio.
- Legal advisory controls.
- Offline installer.
- User/admin manuals.

### Exit criteria
- No email sending.
- Generated docs never overwrite prior versions.
- Required report footer/disclaimer present.
- P2 passes full network-disabled test.

## Phase 6: P1 cyber-patrolling foundation (Weeks 7–12, parallel workstream)

### Activities
1. P1 service scaffold and database.
2. NCRP ingestion.
3. Column mapping and import summary.
4. Hybrid indicator extraction.
5. Local intelligence database.
6. Exact/fuzzy correlation.
7. Status labels.
8. Reviewer workflow foundation.

### Deliverables
- NCRP ingestion.
- Indicator explorer.
- Local correlation.
- Audit and source provenance.

### Exit criteria
- Every indicator maps to source complaint and text span.
- Fuzzy matches shown as similarities, not confirmed links.
- No silent row loss.

## Phase 7: P1 passive enrichment, payment intelligence and scoring (Weeks 13–17)

### Activities
- Isolated Playwright capture worker.
- SSRF protections and egress proxy.
- Screenshot and text hashes.
- Failure codes.
- RDAP/DNS/TLS/ASN adapters.
- Payment-mode extraction and QR decode.
- Sixteen payment red flags.
- Versioned YAML scoring engine.
- Classification recommendation engine.

### Deliverables
- Domain dossier.
- Evidence viewer.
- Payment intelligence.
- Score breakdown and classification recommendations.

### Exit criteria
- No form submission, credential entry, payment or CAPTCHA bypass.
- Scores are reproducible from versioned rules.
- Unavailable sources are not treated as negative results.
- Human verification remains mandatory.

## Phase 8: P1 notices, monitoring and reporting (Weeks 18–20)

### Activities
- Draft notice templates.
- Verified-record gating.
- Evidence manifest.
- DOCX/PDF generation.
- Domain monitoring.
- Change detection and alerts.
- CSV/XLSX exports.

### Deliverables
- Draft notice builder.
- Monitoring dashboard.
- Reports and exports.

### Exit criteria
- Pending/rejected classifications cannot generate notice drafts.
- No automatic submission or blocking.
- Monitoring failure is not interpreted as no change.

## Phase 9: P3 connector framework and investigator controls (Weeks 8–12, parallel workstream)

### Activities
1. Connector interface and capability registry.
2. Account credential storage.
3. Case/lead management.
4. Engagement approval and scope model.
5. Conversation store and message timeline.
6. Investigator pause/stop/manual takeover.
7. Connector status and error reporting.
8. Test environment using consenting participants.

### Deliverables
- Connector framework.
- Case and engagement UI.
- Conversation timeline.
- Approval and audit controls.

### Exit criteria
- No connector marked live without genuine end-to-end proof.
- Account permissions are separated from case permissions.
- Scope and stop controls enforced.

## Phase 10: P3 adaptive conversations, extraction and profiling (Weeks 13–18)

### Activities
- Conversation Management Agent.
- Information Extraction Agent.
- Intelligence Correlation Agent.
- Profiling and Reporting Agent.
- Source-linked indicator extraction.
- Exact and fuzzy cross-platform correlation.
- Behaviour/Modus Operandi analysis.
- Contradiction detection.
- Investigator review and correction.

### Deliverables
- Adaptive conversation workflow.
- Indicator extraction.
- Account profile.
- Correlation review.

### Exit criteria
- AI adapts to unexpected information within approved scope.
- Every extracted item links to original message.
- Shared identifiers do not automatically imply common ownership.
- Human can pause/stop and intervene immediately.

## Phase 11: P3 live integration demonstration and reports (Weeks 19–22)

### Activities
- Complete at least two genuine platform integrations, subject to API access and approvals.
- Integrate two differently structured authorised e-commerce test sites.
- Demonstrate permitted message reception and AI-generated replies.
- Demonstrate evidence export and reports.
- Document connector capabilities and limitations.

### Deliverables
- Verified integration evidence.
- Connector documentation.
- PDF report and CSV/XLSX export.
- Known limitations register.

### Exit criteria
- No simulated integration represented as live.
- Platform restrictions respected.
- Demonstration uses authorised test accounts and consenting participants.

## Phase 12: Integrated security, UAT and controlled pilot readiness (Weeks 23–26)

### Activities
- Full security assessment.
- Role and permission testing.
- Evidence integrity verification.
- P2 offline network test.
- P1/P3 egress validation.
- AI evaluation and adversarial testing.
- Performance tests.
- Backup/restore tests.
- Legal/policy review.
- UAT with synthetic/redacted data.
- Training and operational manuals.

### Deliverables
- UAT report.
- Security test report.
- Model evaluation reports.
- Deployment runbooks.
- Pilot readiness assessment.
- Open issues and residual risks.

### Exit criteria
- No unresolved critical security defect.
- All mandatory acceptance tests passed or formally waived by authority.
- Legal and operational approvals documented.
- Pilot scope, users, data and rollback plan approved.

**Indicative schedule:** 26 weeks with parallel P1/P3 workstreams. This is a planning estimate, not a commitment. Platform API approvals, sample data availability, legal review and target hardware can extend the schedule.

---

# 16. Testing and Acceptance Strategy

## 16.1 Unit tests
- Normalisation and extraction.
- Parser adapters.
- Scoring rules.
- Risk calculation.
- Correlation logic.
- Citation validation.
- Document templates.
- Permission checks.
- Evidence hashing.
- Connector state handling.

## 16.2 Integration tests
- NCRP import to indicator records.
- Complaint to domain dossier.
- Website capture to evidence store.
- Payment findings to risk assessment.
- Human verification to notice draft.
- Case folder to parsed records.
- Parsed rows to query results and citations.
- Chat to deterministic query execution.
- Approved conversation to message capture and extraction.
- Extracted indicator to correlation and profile.
- Audit chain across important operations.

## 16.3 Security tests
- P2 outbound network blocked.
- P1/P3 egress allowlist enforced.
- SSRF and redirect-to-private-network tests.
- Authentication and role bypass tests.
- Upload validation and path traversal tests.
- SQL injection and XSS tests.
- Evidence access-control tests.
- Secret scanning.
- Audit tampering tests.
- Connector token leakage tests.

## 16.4 AI evaluation
- Indicator extraction precision/recall/F1 by type.
- Tamil, English and mixed-language quality.
- Hallucination/fabrication rate.
- Refusal accuracy when data absent.
- Citation correctness.
- Classification false-positive/false-negative rates.
- Conversation scope adherence.
- Extracted indicator provenance accuracy.
- Human review agreement and override rate.

## 16.5 UAT scenarios

### P1
1. Import synthetic NCRP file.
2. Inspect extracted URLs/UPI/phone/handles.
3. Review exact and fuzzy matches.
4. Capture an authorised test website.
5. Inspect payment red flags.
6. Review explainable risk score.
7. Modify AI classification.
8. Generate a draft notice from verified data.
9. Review monitoring change alert.

### P2
1. Login as IO and create case.
2. Bind one evidence folder.
3. View inventory and select files.
4. Parse CDR/IPDR/CAF/bank sample files.
5. Inspect rejected rows.
6. Ask a Tamil/English question.
7. Verify every citation.
8. Ask an unanswerable question and verify refusal.
9. Run deterministic analytics.
10. Generate versioned report.
11. Verify offline operation and audit trail.

### P3
1. Connect authorised test account.
2. Create a case and lead.
3. Approve engagement objective and limits.
4. Receive a test message.
5. Demonstrate adaptive response.
6. Extract indicators with original message references.
7. Correlate an identifier across two test platforms.
8. Pause and manually take over.
9. Approve/reject a suggested relationship.
10. Export evidence-linked report.

---

# 17. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| P1 false positive | Legitimate website incorrectly flagged | Explainable score, source confidence, mandatory human review and benign state |
| P1 external source unavailable | Incomplete enrichment | Explicit unavailable states, caching and adapter isolation |
| Website blocks capture | Evidence incomplete | Failure code, no bypass, manual authorised review |
| SSRF or malicious page | Workstation/network compromise | Isolated browser, egress proxy, private-IP blocking, no host mounts |
| P2 hallucination | Incorrect investigative lead | SQL-first, citations, post-validation, refusal tests |
| P2 parser format drift | Incorrect or missing rows | Per-operator/bank adapters, rejection table and manual mapping |
| P2 evidence alteration | Integrity concern | Read-only source folder, raw hash, independent verification |
| P2 Tamil quality weak | Misinterpretation | Native-speaker evaluation, glossary, confidence and human review |
| P2 hardware insufficient | Slow or unusable local AI | Model bake-off, quantisation and minimum hardware test |
| P3 platform API restrictions | Integration unavailable | Official API, capability registry, no false live status |
| P3 autonomous scope drift | Unapproved engagement | Scope policy engine, approval, pause/stop, action audit |
| Cross-project data leakage | Privacy/security breach | Separate trust zones and explicit controlled exchange |
| Legal uncertainty | Unlawful or unauthorised processing | Formal Legal Cell and competent authority review |
| Audit tampering | Reduced accountability | Append-only storage, hash chain and verification tooling |
| Model licence issue | Deployment or distribution risk | Licence review and model registry before release |

---

# 18. Open Decisions Requiring Official Confirmation

| ID | Question | Required owner |
|---|---|---|
| OD-01 | What is the authoritative NCRP export schema and update cadence? | Cyber Crime Wing |
| OD-02 | Which threat-intelligence/blacklist sources are authorised and licensed? | Cyber Crime Wing / IT |
| OD-03 | What legal and operational basis applies to passive website capture? | Legal Cell / competent authority |
| OD-04 | Who can approve P1 classification and draft notice? | Police leadership |
| OD-05 | Which Section 79(3)(b) templates and statutory wording are approved? | Legal Cell |
| OD-06 | What are evidence retention and deletion periods? | Records / Legal / IT |
| OD-07 | Which CDR/IPDR/CAF formats and sample files can be supplied? | Telecom liaison / IO |
| OD-08 | Which banks and statement layouts are in scope for P2 pilot? | Investigation leadership |
| OD-09 | What target hardware is available at police stations? | Police IT |
| OD-10 | Which local AI models and licences are approved? | Police IT / procurement / legal |
| OD-11 | Who approves anonymised data export for development? | Data owner / Administrator policy |
| OD-12 | Which platform APIs and permissions are available for P3? | Platform/API owners |
| OD-13 | What P3 engagement objectives and limits are authorised? | Competent authority / Legal |
| OD-14 | What retention and export policy applies to platform conversations? | Legal / records / platform owner |
| OD-15 | What cross-project data exchange is authorised? | Data owner / security authority |
| OD-16 | What hosting/network segmentation and security accreditation are required? | Police IT / cybersecurity |

---

# 19. Antigravity Implementation Master Instructions

Use this section as the implementation instruction for Antigravity.

## 19.1 Role

Act as a senior cross-functional engineering team with deep expertise in:
- AI/ML and local LLM engineering.
- Python, FastAPI and SQLAlchemy.
- React, TypeScript and desktop application development.
- PostgreSQL and data modelling.
- Telecom/bank record parsing.
- NLP, retrieval and evidence-grounded chat.
- Playwright and safe passive web capture.
- Platform API integrations.
- Application security and DevSecOps.
- SDLC, QA, test automation and public-sector technical documentation.

## 19.2 First action: repository assessment

Before coding:
1. Inspect the entire existing repository.
2. Read all source requirements and this BRD.
3. Identify implemented, incomplete and missing features.
4. Identify the current framework, database and deployment model.
5. Do not delete or rewrite working code without a clear reason.
6. Create a requirements traceability matrix.
7. Identify security and legal blockers.
8. Present an implementation plan and wait for approval before major refactors.

## 19.3 Architecture rules
- Keep P1, P2 and P3 as separate bounded contexts.
- Do not connect P2 to external services.
- Do not put P1 browser workers on the P2 workstation.
- Do not expose P2 APIs beyond loopback.
- Do not share databases across trust zones.
- Use controlled export/import for approved data exchange.
- Use PostgreSQL for P2.
- Use React + TypeScript and Python + FastAPI for new modules.
- Use local AI for sensitive evidence.
- Keep deterministic calculations outside the LLM.
- Use source-backed answers and outputs.
- Treat agents as bounded components, not unrestricted autonomous actors.

## 19.4 Implementation sequence
Implement one phase at a time:
1. Requirements and architecture.
2. Shared standards and repo foundations.
3. P2 offline foundation and evidence intake.
4. P2 parsers.
5. P2 analytics and grounded chat.
6. P2 document generation and offline packaging.
7. P1 ingestion and extraction.
8. P1 enrichment, payment intelligence and scoring.
9. P1 human verification, notices and monitoring.
10. P3 connector framework and controls.
11. P3 conversation intelligence and profiling.
12. P3 live integrations and reporting.
13. Integrated security and UAT.

The detailed phase plan in Section 15 governs acceptance.

## 19.5 Required output for each implementation phase
Before implementation:
- Goal.
- Requirements covered.
- Files expected to change.
- Data model/API impact.
- Security implications.
- Test plan.

After implementation:
- Files changed.
- Actual tests run and results.
- Known defects.
- Security and privacy implications.
- Requirements traceability updates.
- Documentation updates.
- Next recommended phase.

Do not claim tests passed unless they were actually executed.

## 19.6 No fake integrations
If a platform, API, threat feed or external service is unavailable:
- Implement the adapter contract only.
- Mark it disabled or pending.
- Explain required access and approvals.
- Use synthetic test fixtures only in demo mode.
- Never display simulated activity as a live integration.

## 19.7 Final deliverables
At completion, provide:
- Working source code.
- Architecture and deployment diagrams.
- Database schemas and migrations.
- API documentation.
- User manuals.
- Administrator manuals.
- Model cards and evaluation results.
- Security/privacy documentation.
- Evidence handling guide.
- Test and acceptance report.
- Deployment and backup/restore instructions.
- Open decisions and residual risks.
- Synthetic demonstration dataset.
- Exact instructions to run each project in its correct trust zone.

---

# 20. Definition of Done

The combined programme is ready for controlled review when:

## Programme-wide
- Requirements are traceable to implementation and tests.
- Security zones are documented and enforced.
- Shared standards do not create uncontrolled data sharing.
- Audit and evidence provenance are demonstrable.
- AI limitations are visible.
- No false claims of official integration or approval remain.

## P1
- NCRP ingestion, extraction, correlation and passive analysis work.
- Payment red flags and risk scores are explainable.
- Human verification is mandatory.
- Draft notices require verified records.
- Monitoring and exports work.
- External access is controlled.

## P2
- Fully offline desktop operation is demonstrated.
- Local PostgreSQL is used.
- Evidence folders remain read-only.
- SHA-256 is computed before processing.
- CDR/IPDR/CAF/bank parsers preserve row/page provenance.
- Tamil/English chat is grounded and citation-enforced.
- Missing data results in refusal, not fabrication.
- Analytics are deterministic.
- Documents are versioned and hashed.
- Audit is append-only.
- Admin permissions are restricted as specified.

## P3
- Real authorised connectors are demonstrated.
- Conversation scope and approvals are enforced.
- AI adapts only within approved boundaries.
- Extracted indicators link to original messages.
- Correlation is explainable and human-reviewed.
- Investigator can pause, stop and take over.
- Evidence and reports preserve original records and provenance.

## Final acceptance statement

The platform must be presented as a secure, evidence-grounded and human-supervised cybercrime decision-support capability. Technical completion does not itself establish legal authority, operational approval, evidentiary admissibility or permission to use any external platform. Those matters require separate formal approval by the competent authorities.


---

# 21. Web and Mobile Application Delivery Requirements (Authoritative Addendum)

This section makes the delivery target explicit. It supplements the earlier architecture and UX sections. Where an earlier section describes a desktop-only screen or desktop shell, apply the platform allocation below. The three modules remain part of one product experience, but their data and network trust zones remain separate.

## 21.1 Required client applications

Deliver one product family with these clients:

1. **Web application:** primary operational interface for P1 and P3, plus administration, governance, reporting and approved cross-module intelligence review.
2. **Mobile application:** responsive installable Progressive Web App (PWA) for authorised mobile workflows. Use the same React + TypeScript codebase where practical. Native packaging may be considered later only if device features or government mobile-device-management policy require it.
3. **P2 secure offline workstation client:** a local desktop application with a React interface, packaged using Tauri or Electron after security evaluation. It may use the same design system and shared UI components, but it must run against local services only and must not depend on the web platform, cloud identity, remote database or internet.

A responsive web layout alone does not satisfy the mobile requirement. The mobile PWA must be installable, usable on supported phone/tablet sizes, and tested on Android and iOS browsers supported by the approving authority.

## 21.2 Module-to-client allocation

| Module | Web | Mobile PWA | P2 Offline Desktop | Restrictions |
|---|---|---|---|---|
| P1 Cyber Patrolling & Digital Intelligence | Full | Review, alerts, assigned tasks, approved verification and report viewing | No | Enrichment workers remain in controlled egress zone. |
| P2 AI Investigation Chat & CoWork | No remote access to evidence | No case evidence, chat or file access | Full | P2 remains air-gapped. A browser-based local UI is allowed only inside its desktop wrapper and bound to loopback. |
| P3 Interactive Honeypots & Account Profiling | Full | Conversation review, alerts, pause/stop, approval and manual takeover where authorised | No | Mobile outbound actions still pass server-side policy Guard and approval checks. |
| Shared administration | Full, role-based | Limited account/session and alert functions | Local P2 administration only | P2 Admin restrictions remain unchanged. |
| Reports and exports | Role-based | View/download only when explicitly authorised by policy | Full local generation for P2 | Mobile downloads of sensitive evidence are disabled by default. |

## 21.3 Web application requirements

- Build a responsive, accessible React + TypeScript web application.
- Use role-based navigation and enforce every permission in the backend.
- Support desktop, tablet and mobile breakpoints.
- Provide module switcher for P1, P2 status (only where no P2 evidence is exposed), and P3. Do not imply P2 is remotely connected.
- Provide unified notifications only for events the logged-in user is authorised to see.
- Display source provenance, evidence status, confidence and review status consistently.
- Support secure session expiry, re-authentication for sensitive actions and server-side revocation.
- Use secure cookies, CSRF protection where applicable, CSP, output encoding and strict CORS allowlists.
- Do not store platform secrets or sensitive case evidence in browser local storage, session storage or IndexedDB unless a separately approved, encrypted and threat-modelled offline requirement explicitly permits it.
- Avoid caching sensitive API responses in service-worker caches.
- Provide accessible keyboard navigation, semantic controls and status text that does not rely on colour alone.

## 21.4 Mobile PWA requirements

- Installable PWA with manifest, app icons and secure service-worker configuration.
- Responsive layouts for phone and tablet.
- Push notifications only after explicit user permission and formal approval. Notifications must not expose suspect identifiers, case facts or sensitive content on lock screens.
- Biometric unlock may be used only as a device-level convenience backed by server/session authentication. It must not replace authorisation.
- Mobile session timeout, remote session revocation and device logout.
- No local storage of P2 evidence, CDR/IPDR/CAF/bank files, P2 chat, or P2 case memory.
- No automatic download of evidence bundles to mobile devices.
- P1 mobile functions: alert review, queue triage, indicator review, human verification, monitoring alerts and approved draft review. High-impact approvals may require step-up authentication.
- P3 mobile functions: conversation monitoring, source-message viewing subject to role, indicator review, relationship review, pause, stop and manual takeover. Any outbound message must pass the same server-side policy Guard as web.
- If network connectivity is lost, show stale/offline state and timestamp. Never queue or dispatch an outbound P3 message after connectivity returns without re-checking approval, scope expiry and policy.
- Do not use background location, contacts, microphone or camera unless a separately approved feature requires it and the user grants permission.

## 21.5 P2 offline web technology clarification

P2 may use a web technology stack for its user interface, but it is not a remotely hosted web application. The UI is served locally by the packaged desktop application or local backend and is bound to `127.0.0.1`. Its database, model, files, processing and audit remain on the authorised workstation. Network-disabled operation must continue to pass acceptance tests. Do not expose P2 through a reverse proxy, public URL, shared cloud API, mobile client or remote database.

## 21.6 Backend and service topology

Deploy independently:

- P1 web/API services and isolated enrichment workers in Zone A.
- P2 local API, PostgreSQL and local model runtime in Zone B.
- P3 web/API, connector services and isolated conversation workers in Zone C.
- Shared identity or notification services may be used only by P1/P3 where approved. P2 must retain local authentication and local administration as specified by its source requirements.
- Common source code libraries are acceptable. Shared runtime databases, unrestricted message buses and cross-zone direct service calls are not.

Use versioned REST APIs (OpenAPI documented). WebSocket or server-sent events may be used for live P3 conversation status and P1 alerts, with authentication, authorisation and message minimisation. Do not stream raw P2 evidence outside Zone B.

## 21.7 Suggested repository structure

```text
cybercrime-intelligence-platform/
  apps/
    web/                 # React + TypeScript web application for P1/P3
    mobile-pwa/          # PWA entry/config; shared UI packages where practical
    p2-desktop/          # Tauri/Electron wrapper and local P2 UI
  services/
    p1-api/
    p1-enrichment-worker/
    p2-local-api/
    p2-parser-worker/
    p2-local-ai/
    p3-api/
    p3-connector-worker/
    p3-conversation-worker/
  packages/
    ui/                  # Accessible shared components
    contracts/           # Versioned API and event schemas
    evidence/            # Hash/provenance utilities, no cross-zone runtime coupling
    indicators/          # Indicator types and normalisation
    security/            # Shared policy helpers; server-side enforcement remains local
  infrastructure/
    p1/
    p3/
    p2-offline-installer/
  docs/
    REQUIREMENTS_TRACEABILITY.md
    ARCHITECTURE.md
    THREAT_MODEL.md
    OPEN_DECISIONS.md
    API_SECURITY.md
    DEPLOYMENT_RUNBOOK.md
```

This is a suggested structure, not a mandate to rewrite an existing repository. Antigravity must inspect the repository first and adapt without deleting working code.

## 21.8 Mobile and web acceptance criteria

- The web application works at agreed desktop, tablet and phone viewport sizes without loss of core workflows.
- The mobile PWA can be installed and launched on the approved Android and iOS test devices.
- All role restrictions are enforced by backend tests, not only hidden UI controls.
- P2 case evidence and chat endpoints are unreachable from web and mobile clients.
- P2 passes a network-disabled test with no outbound DNS, HTTP, telemetry or update traffic.
- P1/P3 egress is restricted to approved endpoints and documented.
- P3 pause/stop controls remain available on mobile and are enforced server-side.
- A queued or delayed P3 action is revalidated before dispatch; expired or revoked scope prevents dispatch.
- Sensitive notification content is not exposed on device lock screens.
- Service-worker caching does not retain sensitive case content.
- Accessibility, session expiry, device logout and session revocation tests pass.

## 21.9 Updated Antigravity instruction

Build the product as a web and mobile application family, with a separate P2 offline desktop client. Use React + TypeScript for web/PWA and shared UI components, Python + FastAPI for module services, and PostgreSQL for each separately deployed module where specified. Keep P2 entirely local and air-gapped. Do not reinterpret “web and mobile” as permission to move P2 evidence into a hosted or mobile environment. Implement one module at a time, update the traceability matrix, run tests and stop for review at each phase. Never mark an integration, test or approval complete without evidence.

---

# 22. Final Product Boundary

The final product is a unified cybercrime intelligence and investigation platform with three separately governed modules:

- **Module 1:** Cyber Patrolling & Digital Intelligence.
- **Module 2:** AI Investigation Chat & CoWork.
- **Module 3:** Interactive Honeypots & Suspect Account Profiling.

The web and mobile clients provide approved P1 and P3 workflows. P2 remains an offline desktop investigation environment using a local web-technology UI. The product shares design, indicator vocabulary, evidence metadata conventions and governance standards, but not unrestricted data, credentials, databases or network trust. Every operational action remains attributable, auditable and subject to authorised human control.
