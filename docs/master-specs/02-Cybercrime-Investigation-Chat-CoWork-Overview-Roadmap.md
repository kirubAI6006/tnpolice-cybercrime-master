# Agentic AI for Cybercrime Investigation
## AI Investigation Chat & CoWork System – Overview, Insights & Build Roadmap

**Document Type:** Project Insight & Initiation Guide  
**Audience:** Investigating Officers, Cyber Crime Stations, Technical Cell, Legal Cell, Leadership  
**Version:** 1.0 | December 2026  
**Classification:** Internal – For Hackathon / Project Planning Use

---

## 1. Executive Overview

This project delivers a **fully local desktop application** that acts as an AI-powered investigation co-worker for Tamil Nadu Police Investigating Officers (IOs).

**Core problem it solves**  
IOs spend enormous time manually reading CDRs, IPDRs, CAF forms, bank statements and other case records, correlating numbers, IPs, accounts and timelines, then drafting notices, letters and case summaries. The work is repetitive, error-prone, and does not scale when an officer handles multiple complex cyber cases simultaneously.

**What the system does**  
- Links a local folder of case records (CDR, IPDR, CAF, bank statements, PDFs, images) to a case  
- Parses structured records while preserving original files and computing SHA-256 hashes  
- Provides a natural-language chat interface (Tamil / English / mixed) powered by a **local AI model**  
- Answers questions only from the case data, always citing the source file/row/page  
- Detects patterns (top contacts, night activity, rapid credit-debit, call-bank correlation, etc.)  
- Suggests next investigative steps when asked “what next?”  
- Gives legal provision suggestions **only when requested** and marks them as advisory  
- Generates reports, official letters (telecom/banks) and email drafts from investigator-supplied templates  
- Maintains complete audit trail and conversation history per case  
- Never sends any case data to the cloud  

**Key non-negotiable constraints**  
- 100% local (desktop + local PostgreSQL + local LLM)  
- No external API calls for case data  
- Evidence integrity (original files never modified, hashes stored)  
- Human remains fully in control  
- Administrator can anonymise data for model improvement only  

---

## 2. Multi-Perspective Insights

### 2.1 AI / SDLC Expert View
This is one of the cleanest and most defensible local AI applications possible for law enforcement.

**Architecture pattern**  
- Desktop app (Electron / Tauri recommended)  
- Local PostgreSQL for structured data + chat history  
- Local LLM (Ollama or llama.cpp) with tool-use / retrieval  
- Strong RAG + structured querying layer so the model never invents numbers  
- File parsers as first-class, versioned components  

**Highest technical risks**  
1. Accurate parsing of real-world bank statements and multi-format CDRs (layout variation is high).  
2. Preventing hallucination – every factual answer must be grounded and cited.  
3. Context window management for long case histories.  
4. Tamil + English mixed-language performance.  

**Recommended approach**  
- Treat parsing as deterministic code first; use LLM only for classification and free-text understanding.  
- Build a “Source Attribution Layer” that every answer must pass through.  
- Use structured outputs (JSON) for analysis results so the UI can render them as tables, not free text.

### 2.2 Police Personnel Perspective

| Role | Primary Value | Main Fear | Demo Must Show |
|------|---------------|-----------|----------------|
| Investigating Officer (IO) | Chat in Tamil/English that actually answers from my files | AI invents a number or name | “Show me the top 5 contacts of this number with source” |
| Station Writer / Technical Assistant | Faster parsing of large CDRs | System modifies original files | Hash verification + original folder untouched |
| Legal Cell | Clean, citable drafts | AI invents legal sections | Legal suggestions only on request + “advisory” label |
| Administrator | Full audit + ability to anonymise | Audit log can be altered | Append-only audit log demo |
| SP / DIG | Reduced time per case + better documentation | Data leakage | Offline + local-only proof |

### 2.3 Senior Business Analyst View
- This system directly attacks the **bottleneck of analyst time** in cyber investigations.  
- Highest ROI comes from:  
  - Instant correlation across CDR + bank + CAF  
  - Consistent, high-quality notice generation  
  - Reduction in “I forgot to check this number” errors  
- Adoption risk is high if the chat feels like a black box. Officers will only trust answers that show the exact source row.  
- Change management: Start with one or two pilot stations that already have high cyber case load. Measure “time to first useful correlation” and “number of notices generated per week”.

### 2.4 Public Perspective
- Faster, more thorough investigations mean higher recovery rates and stronger deterrence.  
- Strict local processing and evidence integrity increase public confidence that digital evidence is handled professionally and cannot be altered.

---

## 3. High-Level Architecture

```
Investigator Desktop
├── Desktop Shell (Tauri / Electron)
├── Local PostgreSQL
│   ├── Cases
│   ├── Parsed Records (CDR, IPDR, CAF, Bank, …)
│   ├── Chat History (per case)
│   └── Audit Log (append-only)
├── Local LLM Runtime (Ollama / llama.cpp)
├── File Intake & Parser Engine
│   ├── CDR / IPDR / CAF / Bank Statement parsers
│   └── OCR (optional, local)
├── RAG + Tool Layer
│   ├── Structured query tools
│   ├── Pattern detection tools
│   └── Source citation enforcer
└── Document Generation Engine (templates → DOCX/PDF/TXT)
```

**Critical rule enforced at model level**  
“Answer only from the data provided for this case. If the data does not contain the answer, say so. Always cite source.”

---

## 4. How to Start Building – Practical Roadmap

### Phase 0 – Foundation (2 weeks)
1. Finalise minimum hardware specification for the local LLM.  
2. Select and document base model + licence (FR-15.2).  
3. Design database schema (cases, files, hashes, parsed rows, chat, audit).  
4. Build authentication + role model (IO vs Administrator).  
5. Create sample anonymised CDR, bank statement and CAF files for development.

### Phase 1 – Core Intake & Integrity (3–4 weeks)
- Case creation + folder linking  
- File inventory + type detection  
- SHA-256 hashing on first read  
- Read-only access to evidence folder  
- Basic CDR + simple bank statement parsers  
- Import summary with rejected rows  

**Success gate:** Officer can create a case, link a folder, see inventory, and confirm that original files are untouched and hashed.

### Phase 2 – Chat + Grounded Answers (4–5 weeks)
- Chat UI (Tamil/English)  
- Local LLM integration with strict system prompt  
- Tool-calling for structured queries (“top contacts”, “calls between 2am–4am”)  
- Source citation in every factual answer  
- Conversation memory per case  

**Success gate:** Officer asks 10 different questions and every answer either cites a real source or correctly says “not present in data”.

### Phase 3 – Analysis & Guidance (3–4 weeks)
- Suspect profile summary  
- Cross-record correlation (call ↔ bank within time window)  
- Pattern detection (night activity, rapid credit-debit, etc.) presented as indicators  
- “What next?” guidance with cited findings  
- Legal suggestions only on explicit request  

### Phase 4 – Document Generation & Hardening (3–4 weeks)
- Template upload + storage  
- Report / letter / email draft generation  
- Versioned output folder (separate from evidence)  
- Full audit trail + Administrator export  
- Offline verification + model version logging  

### Recommended Starting Tech Stack
- Desktop: Tauri (Rust + web frontend) or Electron  
- Backend logic: Python or Node (shared with parsers)  
- DB: PostgreSQL (local)  
- LLM: Ollama with a 8B–14B model that supports tool calling  
- Parsers: Python (pandas + pdfplumber / camelot + custom bank layout handlers)  
- OCR (optional): Tesseract or local PaddleOCR  
- Documents: python-docx + WeasyPrint / LibreOffice  

### Immediate First Tasks
1. Write the CDR parser that correctly handles metadata lines above the header.  
2. Implement the SHA-256 + “never modify original” rule as the first unit tests.  
3. Build the chat UI with a hard-coded “source citation” display.  
4. Create the system prompt and evaluation set that tests refusal when data is absent.

---

## 5. Key Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Hallucinated numbers / names | Wrong investigation direction | Strict grounding + citation layer + evaluation suite |
| Bank statement layout variation | Incomplete financial picture | Start with 3–4 major banks, make parser pluggable |
| Tamil performance | Officers abandon chat | Continuous evaluation on mixed-language test set |
| Model too large for typical PC | Deployment failure | Publish clear minimum hardware; offer smaller model option |
| Officers treat AI as conclusive | Legal risk | UI language + training: “indicators for verification only” |

---

## 6. Success Metrics (Suggested)

- Time to generate a structured case summary from a new folder of records: < 15 minutes of officer time  
- % of factual answers that correctly cite source: > 98%  
- Number of official letters / notices generated through the system per month (pilot stations)  
- Zero incidents of case data leaving the local machine  

---

**Recommended next step for Tamil Nadu Police**  
Select 1–2 pilot Cyber Crime stations, release anonymised sample files, and form a joint product squad (2 IOs + 1 technical officer + development team) for fortnightly reviews.

---
*Document prepared as AI SDLC + Business Analysis input for independent project execution.*
