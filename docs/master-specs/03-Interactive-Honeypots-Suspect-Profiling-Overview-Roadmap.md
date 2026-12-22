# Agentic AI-Powered Interactive Honeypots
## Cybercrime Suspect Identification & Profiling – Overview, Insights & Build Roadmap

**Document Type:** Project Insight & Initiation Guide  
**Audience:** Cyber Crime Investigation Teams, Technical Cell, Legal Oversight, Leadership  
**Version:** 1.0 | December 2026  
**Classification:** Internal – For Hackathon / Project Planning Use

---

## 1. Executive Overview

This project delivers a **deployable Agentic AI platform** that allows Tamil Nadu Police investigators to conduct **authorised, controlled engagements** with suspicious accounts across multiple platforms, extract investigative leads, correlate them, and build evidence-linked suspect profiles — all under strict human oversight.

**Core problem it solves**  
Investigators currently have to manually manage conversations on WhatsApp, Telegram, Instagram, Facebook, X and fraudulent e-commerce sites, copy messages, extract phone numbers / UPI IDs / wallet addresses, and try to connect the dots across platforms. The work is slow, inconsistent, and difficult to scale or audit.

**What the system does**  
- Connects authorised accounts to supported platforms (official APIs / permitted mechanisms)  
- Receives incoming messages and can send AI-generated replies within investigator-approved boundaries  
- Maintains conversation context and history per account  
- Extracts investigative indicators (names, phones, UPI, wallets, websites, etc.) with source message linkage  
- Correlates indicators across platforms and cases  
- Generates evidence-linked account profiles and investigation reports  
- Provides full investigator control (approve, pause, takeover, terminate)  
- Preserves original conversation records + SHA-256 of evidence packages  

**Critical constraints (must never be violated)**  
- Only authorised / test accounts and consenting participants for demonstration  
- No CAPTCHA bypass, no authentication bypass, no OTP/password solicitation  
- No unapproved expansion of contact  
- AI actions remain within investigator-defined scope  
- Original messages kept distinct from AI summaries  
- Human verification required for associations and classifications  

---

## 2. Multi-Perspective Insights

### 2.1 AI / SDLC Expert View
This is the most complex of the three projects because it requires **real platform integrations + multi-agent orchestration + strict safety boundaries**.

**Architecture pattern**  
- Multi-agent system:  
  - Conversation Management Agent  
  - Information Extraction Agent  
  - Intelligence Correlation Agent  
  - Profiling & Reporting Agent  
- Common Integration Layer so new platforms can be added without rewriting the AI core  
- Event-driven message bus between agents and platform connectors  

**Highest technical & legal risks**  
1. Platform API policy changes and rate limits  
2. Maintaining conversation quality without drifting outside approved objectives  
3. Evidence admissibility (original messages vs AI-generated content)  
4. Credential security for connected accounts  
5. Preventing the system from being used for unauthorised contact  

**Recommended approach**  
- Build the Integration Layer and Investigator Control Plane first.  
- Make every AI action require either prior approval or an explicit “within approved scope” flag.  
- Treat platform connectors as plugins with a standard interface.  
- Log every AI decision and investigator override.

### 2.2 Police Personnel Perspective

| Role | Primary Value | Main Concern | Demo Must Prove |
|------|---------------|--------------|-----------------|
| Investigating Officer | Ability to run multiple controlled conversations without living inside each app | AI saying something that compromises the investigation | Manual takeover + pause working instantly |
| Cyber Cell Specialist | Cross-platform correlation of UPI / phone / wallet | False association of accounts | Exact match vs similarity clearly distinguished |
| Legal / Oversight | Full audit of what the AI said and why | Evidence contamination | Original messages preserved separately + hash |
| Technical Cell | Secure storage of platform credentials | Credential leakage | Secure vault + no plaintext storage |
| Leadership | Scalable suspect engagement capability | Reputational / legal risk of uncontrolled AI | Strict approval gates + test-account-only demo |

### 2.3 Senior Business Analyst View
- This system changes the **investigation operating model** from passive analysis to controlled active engagement.  
- Highest value comes from:  
  - Parallel management of multiple conversations  
  - Automatic extraction + correlation that would otherwise be missed  
  - Consistent, evidence-linked profiling  
- Adoption barrier: Officers will only trust the system if they can instantly take control and if every extracted item is linked to the original message.  
- Success depends heavily on the quality of the Conversation Management Agent — rigid scripts will fail; pure free-form without boundaries is dangerous. Hybrid (goal-directed + adaptive) is required.

### 2.4 Public Perspective
- When used lawfully and with proper oversight, the system can shorten investigation cycles and increase recovery of funds.  
- Transparent controls, audit logs, and the prohibition on unauthorised contact are essential for public legitimacy.  
- The system must never be perceived as enabling mass surveillance or unsolicited contact.

---

## 3. High-Level Architecture

```
Investigator Dashboard
        │
        ▼
Case & Engagement Control Plane
(approval, scope, pause, takeover)
        │
        ▼
┌──────────────────────────────────────────────┐
│ Multi-Agent Core                             │
│  • Conversation Management Agent             │
│  • Information Extraction Agent              │
│  • Intelligence Correlation Agent            │
│  • Profiling & Reporting Agent               │
└──────────────────────────────────────────────┘
        │
        ▼
Common Platform Integration Layer
(standard interface for connect / send / receive / status)
        │
        ├── Facebook Messenger Connector
        ├── Instagram DM Connector
        ├── WhatsApp Connector
        ├── Telegram Connector
        ├── X (Twitter) Connector
        └── E-commerce Adaptive Browser Agent
        │
        ▼
Evidence Store + SHA-256 + Audit Log
```

**Safety rule enforced at every layer**  
“No action outside the investigator-approved scope for this engagement.”

---

## 4. How to Start Building – Practical Roadmap

### Phase 0 – Legal & Access Foundation (2–3 weeks)
1. Obtain formal approval for use of test accounts and authorised websites only.  
2. Secure developer / test API access for at least two messaging platforms (priority: Telegram + WhatsApp or Instagram).  
3. Define engagement policy document (what the AI is allowed to ask, what it must never do).  
4. Design the approval workflow and audit schema.  
5. Create secure credential storage design.

### Phase 1 – Control Plane + One Platform (4–5 weeks)
- Case creation + suspect lead input  
- Investigator approval of engagement objective and limits  
- One live platform connector (recommend Telegram first – cleaner API)  
- Basic conversation receive → AI reply → log  
- Manual pause / takeover / terminate  
- Message history + basic extraction of phone / UPI  

**Success gate:** End-to-end live messaging with one platform, full investigator control, and original messages preserved.

### Phase 2 – Multi-Agent + Second Platform + Extraction (4–5 weeks)
- Conversation Management Agent with adaptive (non-scripted) follow-up  
- Information Extraction Agent with source linkage  
- Second platform live integration  
- Cross-conversation exact-match correlation  
- Investigator review of extracted indicators  

### Phase 3 – E-commerce Adaptive Agent + Profiling (4–5 weeks)
- Controlled browser agent that can locate chat / enquiry interfaces on different e-commerce layouts  
- Full multi-agent coordination  
- Account profiling with evidence links  
- Report generation (PDF) + structured export (CSV/XLSX)  

### Phase 4 – Hardening, Remaining Connectors & Extensibility (ongoing)
- Remaining platform connectors (or documented status + access requirements)  
- Full audit + evidence hashing  
- Secure credential management  
- Configurable engagement boundaries  
- Documentation of known limitations  

### Recommended Starting Tech Stack
- Backend: Python (FastAPI) or Node  
- Agent orchestration: LangGraph / custom event bus / CrewAI-style (keep it simple and auditable)  
- Browser agent: Playwright  
- LLM: Local or controlled private instance (depending on final deployment decision)  
- DB: PostgreSQL  
- Credential store: OS keyring / HashiCorp Vault / encrypted local store  
- Frontend: React / Vue dashboard  

### Immediate First Tasks
1. Implement the Engagement Approval object and the “scope guard” that every agent must check.  
2. Build the Telegram (or chosen first platform) connector with proper error handling.  
3. Create the message store that clearly separates original content from AI actions.  
4. Write the extraction rules + LLM prompt that always returns source message ID.  

---

## 5. Key Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| AI drifts outside approved scope | Legal / operational incident | Hard scope check before every send + investigator pause |
| Platform bans test accounts | Demo failure | Multiple backup test accounts + clear documentation of limitations |
| False account association | Wrong investigative direction | Exact match vs similarity distinction + mandatory human confirmation |
| Evidence contamination | Court challenge | Original messages immutable + separate AI annotation layer + hashes |
| Credential compromise | Account takeover | Secure vault, least privilege, rotation policy |

---

## 6. Success Metrics (Suggested)

- Number of live end-to-end platform integrations demonstrated: ≥ 2  
- % of extracted indicators correctly linked to original message: 100%  
- Time for investigator to pause an autonomous conversation: < 3 seconds  
- Number of cross-platform exact matches correctly surfaced in pilot  
- Zero unauthorised contacts initiated by the system  

---

**Required Demonstration (from original requirements)**  
1. Live messaging on ≥ 2 platforms  
2. Adaptive (non-scripted) conversation response  
3. Multi-indicator extraction with source linkage  
4. Cross-platform correlation  
5. Investigator intervention (pause + review + approve/reject)  
6. Evidence + report export  

---

**Recommended next step for Tamil Nadu Police**  
Form a joint working group (Investigation + Technical + Legal) to define the engagement policy and approve the list of test accounts / websites before any development begins. Platform access is the critical path item.

---
*Document prepared as AI SDLC + Business Analysis input for independent project execution.*
