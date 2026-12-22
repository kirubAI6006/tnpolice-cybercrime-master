# TN-CIIP — Local AI Model & Evidence Handling Policy

**Document ID:** `TN-CIIP-AI-EV-001`  
**Version:** 1.0

## 1. Local LLM Gateway (`app/core/llm_gateway.py`)

- **Runtime:** Local Ollama / `llama.cpp` / vLLM only (`OLLAMA_BASE_URL` must resolve to loopback/internal LAN allowlist). Zero external cloud SDKs or API keys.
- **Candidate Models (per OD-10 bake-off):** `qwen2.5:14b-instruct-q4_K_M`, `qwen2.5:7b-instruct`, `gemma2:9b`, `llama3.1:8b` (Tamil/English/mixed quality & hardware evaluation mandatory before declaring production-ready).
- **Graceful Offline Fallback:** When Ollama daemon is unreachable in local dev, platform stays operational using deterministic regex/SQL/rule pipelines and visibly tags LLM-assisted actions `NOT_RUN_OFFLINE` (never fakes an LLM response).
- **Model Registry Traceability:** Every AI-assisted run records `model_name`, `model_version`, `weights_sha256`, and `prompt_version` in `core.audit_log`.

## 2. Grounding & Hallucination Controls (P2 Plan-Execute-Narrate)

1. Detect input language (`ta`, `en`, `mixed`).
2. Classify intent (`factual_query | follow_up | next_steps | legal | docgen | out_of_scope`).
3. Map to **whitelisted deterministic SQL / Python query** (never unrestricted LLM-generated SQL).
4. Execute query over case-isolated rows (plus read-only cross-case links citing both cases).
5. Narrate **strictly** supplied rows via local LLM (or deterministic formatter when LLM offline).
6. Run post-validators:
   - **Numeric-token validator:** Every numeral in answer must exist in retrieved SQL context; unsupported numbers stripped/flagged.
   - **Citation validator:** Every `[Case | File | Row/Page]` citation must resolve to a real row ID.
   - **Refusal guard:** Absent data returns exact phrase: `"The stored records do not contain this information."` / `"சேமிக்கப்பட்ட பதிவுகளில் இந்தத் தகவல் இல்லை."`
   - **Legal gate:** Statutory sections surfaced ONLY when `intent == legal`, always flagged advisory pending Legal Cell verification.

## 3. Evidence Integrity & Provenance Standard

Every artifact retains: `evidence_id`, `module_name`, `case_ref`, `source_ref` (file/row/page/message/URL), `original_or_derived` (`ORIGINAL | PROCESSED_EXTRACT | OCR_EXTRACT | AI_ANNOTATION | EXPORT_BUNDLE`), `sha256`, `byte_size`, `timestamp_utc` (+ IST display via `Intl.DateTimeFormat`), `actor_id`, `tool_or_model_version`, `verification_status`.

### Module-Specific Rules
- **P1:** Capture HTML/text/screenshot hashed at capture time; redirect chain & failure code recorded. Never claim unavailable/CAPTCHA site is safe.
- **P2:** Assigned case folder opened **read-only** (`O_RDONLY` / never write/rename/delete). Generated DOCX/PDF/TXT written to a separate managed output directory excluded from rescans, versioned (`v1`, `v2`, …), never overwritten.
- **OCR:** IO-initiated only, page-level confidence stored separately as `OCR_EXTRACT`, flagged amber when confidence `< 0.75`. Chat cites OCR source + confidence %.
- **P3:** Original inbound/outbound platform payloads live in append-only `raw_messages`. Summaries, extracted indicators (`OBSERVED | CLAIMED | INFERRED`), and MO notes live in separate tables.
- **BSA 2023 §63 Note:** SHA-256 supports integrity checking against recorded digest; it does not alone prove authenticity, ownership, truth, or court admissibility.
