# Agentic AI for Cyber Patrolling & Digital Intelligence
## Tamil Nadu Police – Project Overview, Insights & Build Roadmap

**Document Type:** Project Insight & Initiation Guide  
**Audience:** Cyber Crime Wing leadership, Technical Managers, Investigating Officers, Policy/Public stakeholders  
**Version:** 1.0 | December 2026  
**Classification:** Internal – For Hackathon / Project Planning Use

---

## 1. Executive Overview

This project delivers a **locally deployable Agentic AI platform** that automates the most repetitive and time-consuming parts of daily cyber patrolling performed by the Tamil Nadu Police Cyber Crime Wing.

**Core problem it solves**  
Every day, officers manually read the free-text “Crime Additional Information” field in NCRP complaints, extract URLs, domains, social handles, UPI IDs, phone numbers, etc., then check them against internal lists, open websites, take screenshots, collect WHOIS/DNS data, assess payment red flags, score risk, and draft notices. The process is slow, inconsistent, and does not scale with rising complaint volumes.

**What the system does**  
1. Ingests daily NCRP XLSX/CSV  
2. Extracts cyber indicators using pattern + local LLM  
3. Correlates against local intelligence DB (new / previously reported / blacklisted / under monitoring / actioned / benign)  
4. Automatically opens websites in a controlled browser, captures screenshots + SHA-256, records redirects & status  
5. Collects domain intelligence (WHOIS, DNS, SSL, hosting, ASN)  
6. Identifies payment modes & payment red flags → Payment Risk Score  
7. Builds Website Risk Profile + overall Red-Flag % / Risk Level  
8. Classifies website/fraud type (phishing, fake bank, investment scam, etc.)  
9. Supports mandatory human verification  
10. Generates draft Section 79(3)(b) notices (DOCX/PDF)  
11. Supports periodic monitoring & change alerts  

**Key design principles (non-negotiable)**  
- Fully local preferred  
- Local AI/LLM only  
- Human-in-the-loop mandatory before any enforcement action  
- Evidence integrity (SHA-256, local storage)  
- Configurable rules & scoring by Cyber Crime Wing  
- No real financial transactions or submission of personal data during analysis  

---

## 2. Multi-Perspective Insights

### 2.1 AI / SDLC Expert View
- This is a classic **agentic workflow** problem, not a pure chatbot.  
- Recommended architecture: Orchestrator + specialised agents (Extractor, Enricher, Browser Agent, Scorer, Notice Generator).  
- Critical technical risks:  
  - Reliable headless browser + anti-bot handling without violating “no CAPTCHA bypass” spirit  
  - Domain intelligence sources that remain legal and offline-capable  
  - Explainable scoring (rules + weights must be auditable)  
  - High-volume daily ingestion + evidence storage growth  
- Tech stack recommendation (local-first):  
  - Backend: Python (FastAPI) or Node  
  - Local LLM: Ollama / Llama.cpp / vLLM with a 7B–14B model fine-tuned or prompted for Indian cybercrime language  
  - Browser: Playwright (preferred) or Puppeteer in controlled mode  
  - Storage: PostgreSQL + local file store for screenshots  
  - Rules engine: configurable YAML/JSON for red-flag weights  
- SDLC note: Treat the scoring model and classification taxonomy as **configuration**, not hard-coded logic. This is the only way the system will survive new fraud patterns.

### 2.2 Police Personnel Perspective (by rank / role)

| Role | Primary Value | Main Concern | What they need to see in demo |
|------|---------------|--------------|-------------------------------|
| Cyber Patrolling Constable / Analyst | Drastically reduced manual copy-paste & browser work | System must not miss obvious indicators | Clean extraction of 10–15 indicators from real complaint text |
| Investigating Officer / SI | Faster identification of related infrastructure | Risk of AI false positive leading to wrong notice | Human verification screen + clear evidence trail |
| Cyber Crime Wing Inspector / DSP | Consistency across teams + auditability | Data never leaves local environment | Full local deployment + offline capability demo |
| SP / DIG (Cyber) | Volume handling & measurable time savings | Legal defensibility of notices | Section 79(3)(b) draft with human-approved classification |
| Technical / IT Cell | Maintainability & security | Integration with existing NCRP export process | Clear API / folder-based ingestion + logging |

### 2.3 Senior Business Analyst View
- **Business process change** is larger than the technology. Current process is highly manual and tribal knowledge-driven.  
- Success metric that matters most to leadership:  
  - Reduction in average time per complaint indicator processing (target: 70–80% reduction)  
  - Increase in number of domains/URLs actioned per day without increasing manpower  
  - Percentage of AI recommendations accepted/modified by human (target > 80% acceptance after 3 months)  
- Change management critical: Officers must feel the system is an assistant, not a replacement. Mandatory human verification is both a legal and adoption requirement.  
- Data quality dependency: Quality of free-text in “Crime Additional Information” field varies widely. NLP + LLM extraction must be robust to Tamil/English mix, poor grammar, and partial URLs.

### 2.4 Public / Citizen Perspective
- Faster removal of fraudulent websites and payment identifiers reduces actual financial loss to citizens.  
- Transparent risk scoring and evidence-based notices increase public trust that police action is data-driven rather than arbitrary.  
- Strong privacy posture (local processing, no cloud case data) is a public trust asset that should be communicated.

---

## 3. High-Level Architecture (Recommended)

```
NCRP Daily Export (XLSX/CSV)
        ↓
Ingestion Service (parse + validate)
        ↓
Indicator Extraction Agent (regex + local LLM)
        ↓
Local Intelligence DB Correlation
        ↓
┌─────────────────────────────────────────┐
│ Parallel Enrichment Pipeline            │
│  • Browser Agent (screenshot + content) │
│  • Domain Intelligence Collector        │
│  • Blacklist / Threat Intel Checker     │
│  • Payment Mode & Red-flag Detector     │
└─────────────────────────────────────────┘
        ↓
Risk Scoring & Classification Engine (rules + LLM explanation)
        ↓
Human Verification Console
        ↓
Notice Generator (Section 79(3)(b) templates) + Evidence Package
        ↓
Periodic Monitoring Scheduler
```

---

## 4. How to Start Building – Practical Roadmap

### Phase 0 – Preparation (1–2 weeks)
1. Obtain sample anonymised NCRP daily export (minimum 500–1000 real complaint rows).  
2. Build local intelligence seed DB (known blacklisted domains, previously actioned URLs, internal whitelist).  
3. Decide local LLM (recommend starting with Llama-3.1-8B or Qwen2.5-14B via Ollama).  
4. Define red-flag weights in a simple YAML file (make it configurable from day one).  
5. Legal/IT clearance for controlled browser access and storage of screenshots.

### Phase 1 – MVP (4–6 weeks) – “Extraction + Correlation + Basic Risk”
- Ingest XLSX/CSV  
- Extract all listed indicators (regex-first, LLM for context)  
- Correlate against local DB and show status (New / Previously Reported / Blacklisted…)  
- Simple risk score based on domain age + blacklist match + presence of payment identifiers  
- Human verification screen (Accept / Reject / Modify)  
- Export consolidated record to XLSX  

**Success gate:** Officer can process a full day’s complaints in < 30 minutes of review time.

### Phase 2 – Enrichment (4–5 weeks)
- Playwright-controlled browser: open URL, follow redirects, screenshot, SHA-256, extract visible text & payment elements  
- Domain intelligence (python-whois / local WHOIS cache + DNS)  
- Payment red-flag detection (UPI, personal accounts, crypto-only, etc.)  
- Full Website Risk Profile + Red-Flag %  

### Phase 3 – Classification + Notices (3–4 weeks)
- Fraud-type classifier (multi-label) with LLM explanation  
- Template-based Section 79(3)(b) notice generation (DOCX + PDF) using human-verified classification only  
- Evidence package (screenshots + hashes + extracted text)

### Phase 4 – Monitoring & Hardening (ongoing)
- Periodic re-check of domains (IP/DNS/content/payment change alerts)  
- Configurable rules UI for Cyber Crime Wing  
- Full audit log, offline operation verification, performance under 5k–10k indicators/day  

### Recommended Starting Tech Stack (Local-First)
- Language: Python 3.11+  
- Web: FastAPI + React (or pure desktop with Tauri/Electron if preferred)  
- Browser automation: Playwright  
- LLM: Ollama + structured output (JSON mode)  
- DB: PostgreSQL  
- Rules: YAML + simple scoring engine  
- Document generation: python-docx + WeasyPrint or LibreOffice headless  

### Immediate First Tasks for Development Team
1. Create project repo with clear separation: `ingestion/`, `extraction/`, `enrichment/`, `scoring/`, `ui/`, `notices/`.  
2. Write a pure-regex extractor and test against 100 real complaint texts → measure precision/recall.  
3. Build the human verification UI first (even with mock data). This is the political and legal heart of the system.  
4. Implement SHA-256 evidence hashing from day one.  

---

## 5. Key Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| AI over-confident classification | Wrong notice issued | Mandatory human verification + clear “AI recommendation only” labelling |
| Browser blocked by anti-bot | Incomplete evidence | Record failure reason, never bypass CAPTCHA, fall back to passive WHOIS only |
| Scoring rules become outdated | Missed new fraud patterns | Make every weight and threshold configurable by non-developers |
| Evidence storage growth | Disk & performance issues | Configurable retention + archive policy |
| Tamil/English mixed text | Extraction failures | Train/prompt local LLM on mixed-language cybercrime samples |

---

## 6. Success Metrics (Suggested)

- Time from NCRP export to first human-verified high-risk list: < 45 minutes  
- % of extracted indicators accepted by officer without modification: > 85% after 60 days  
- Number of Section 79(3)(b) drafts generated & used: tracked monthly  
- Zero cases of AI-only enforcement action  

---

**Next recommended action for Tamil Nadu Police Cyber Crime Wing**  
Approve sample data release + form a joint working group (2–3 Cyber Patrolling officers + 1 Technical officer + development team) for weekly sprint reviews starting Phase 1.

---
*Document prepared as AI SDLC + Business Analysis input for independent project execution.*
