"""P2 Investigate services: read-only parser (CDR/IPDR/CAF/Bank), SQL analytics, grounded chat, numeric validator."""
from __future__ import annotations

import csv
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.evidence import load_disclaimers
from app.modules.investigate.models import InvCase, InvParseReject, InvRecord


def detect_record_type(filename: str) -> str:
    low = filename.lower()
    if "cdr" in low or "call" in low:
        return "CDR"
    if "ipdr" in low:
        return "IPDR"
    if "caf" in low or "subscriber" in low:
        return "CAF"
    if "bank" in low or "stmt" in low or "statement" in low or "txn" in low:
        return "BANK"
    return "OTHER"


def parse_tabular_with_provenance(
    db: Session, case_id: str, file_id: str, file_path: Path, record_type: str
) -> tuple[int, int]:
    """Parse CSV or XLSX strictly read-only, detecting pre-header metadata lines."""
    ext = file_path.suffix.lower()
    if ext == ".xlsx":
        import openpyxl
        wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
        ws = wb.active
        raw_rows = [["" if v is None else str(v).strip() for v in r] for r in ws.iter_rows(values_only=True)]
        wb.close()
        header_idx = 0
        header_hints = {
            "CDR": ("calling", "called", "a_party", "b_party", "duration", "imei"),
            "IPDR": ("src_ip", "source_ip", "dst_ip", "dest_ip", "port", "bytes"),
            "CAF": ("name", "subscriber", "dob", "address", "iccid", "imei", "mobile"),
            "BANK": ("date", "narration", "debit", "credit", "balance", "amount", "ref"),
        }.get(record_type, ())
        for i, rr in enumerate(raw_rows[:15]):
            low = " ".join(rr).lower()
            if sum(1 for h in header_hints if h in low) >= 2:
                header_idx = i
                break
        if not raw_rows:
            return 0, 0
        headers = [h.lower() for h in raw_rows[header_idx]]
        dict_rows = [
            (idx + 1, {headers[j]: (rr[j] if j < len(rr) else "") for j in range(len(headers))})
            for idx, rr in enumerate(raw_rows[header_idx + 1 :], start=header_idx + 1)
        ]
        return _ingest_parsed_rows(db, case_id, file_id, file_path.name, record_type, dict_rows)
    return parse_csv_with_provenance(db, case_id, file_id, file_path, record_type)


def _ingest_parsed_rows(
    db: Session, case_id: str, file_id: str, file_name: str, record_type: str, dict_rows: list[tuple[int, dict[str, str]]]
) -> tuple[int, int]:
    accepted = rejected = 0
    for row_num, clean in dict_rows:
        if not any(clean.values()):
            rejected += 1
            db.add(InvParseReject(case_id=case_id, file_id=file_id, row_number=row_num, reason="EMPTY_ROW", raw_row_json=json.dumps(clean)))
            continue
        prim = sec = ts = None
        amt = None
        dur = None
        if record_type == "CDR":
            prim = clean.get("calling_number") or clean.get("a_party") or clean.get("calling")
            sec = clean.get("called_number") or clean.get("b_party") or clean.get("called")
            ts = clean.get("datetime") or clean.get("timestamp") or clean.get("date")
            try:
                dur = int(float(clean.get("duration") or clean.get("duration_sec") or 0))
            except ValueError:
                dur = None
            if not prim or not sec:
                rejected += 1
                db.add(InvParseReject(case_id=case_id, file_id=file_id, row_number=row_num, reason="MISSING_CALL_PARTIES", raw_row_json=json.dumps(clean)))
                continue
        elif record_type == "IPDR":
            prim = clean.get("source_ip") or clean.get("src_ip")
            sec = clean.get("dest_ip") or clean.get("dst_ip") or clean.get("destination_ip")
            ts = clean.get("start_time") or clean.get("timestamp")
            if not prim:
                rejected += 1
                db.add(InvParseReject(case_id=case_id, file_id=file_id, row_number=row_num, reason="MISSING_SOURCE_IP", raw_row_json=json.dumps(clean)))
                continue
        elif record_type == "CAF":
            prim = clean.get("mobile") or clean.get("msisdn") or clean.get("phone") or clean.get("name")
            sec = clean.get("imei") or clean.get("id_number")
            ts = clean.get("activation_date")
        elif record_type == "BANK":
            prim = clean.get("counterparty") or clean.get("upi_ref") or clean.get("reference") or clean.get("account")
            sec = clean.get("narration") or clean.get("description")
            ts = clean.get("date") or clean.get("txn_date")
            raw_amt = (clean.get("debit") or clean.get("credit") or clean.get("amount") or "0").replace(",", "")
            try:
                amt = float(raw_amt or 0)
            except ValueError:
                rejected += 1
                db.add(InvParseReject(case_id=case_id, file_id=file_id, row_number=row_num, reason="INVALID_AMOUNT", raw_row_json=json.dumps(clean)))
                continue
        db.add(
            InvRecord(
                case_id=case_id,
                file_id=file_id,
                file_name=file_name,
                record_type=record_type,
                row_ref=f"row {row_num}",
                primary_entity=prim,
                secondary_entity=sec,
                event_ts=ts,
                amount=amt,
                duration_sec=dur,
                parsed_json=json.dumps(clean),
            )
        )
        accepted += 1
    db.commit()
    return accepted, rejected


def parse_csv_with_provenance(
    db: Session, case_id: str, file_id: str, file_path: Path, record_type: str
) -> tuple[int, int]:
    """Parse CSV strictly read-only, detecting pre-header metadata lines (common in telecom CDRs)."""
    text = file_path.read_text(encoding="utf-8-sig", errors="replace")
    lines = [ln for ln in text.splitlines() if ln.strip()]
    header_idx = 0
    header_hints = {
        "CDR": ("calling", "called", "a_party", "b_party", "duration", "imei"),
        "IPDR": ("src_ip", "source_ip", "dst_ip", "dest_ip", "port", "bytes"),
        "CAF": ("name", "subscriber", "dob", "address", "iccid", "imei", "mobile"),
        "BANK": ("date", "narration", "debit", "credit", "balance", "amount", "ref"),
    }.get(record_type, ())
    for i, ln in enumerate(lines[:15]):
        low = ln.lower()
        if sum(1 for h in header_hints if h in low) >= 2 and "," in ln:
            header_idx = i
            break

    reader = csv.DictReader(lines[header_idx:])
    dict_rows = [
        (row_num, {(k or "").strip().lower(): (v or "").strip() for k, v in row.items()})
        for row_num, row in enumerate(reader, start=header_idx + 2)
    ]
    return _ingest_parsed_rows(db, case_id, file_id, file_path.name, record_type, dict_rows)


def run_analytics(db: Session, case_id: str, analysis_type: str) -> dict[str, Any]:
    rows = db.execute(select(InvRecord).where(InvRecord.case_id == case_id)).scalars().all()
    if analysis_type == "summary":
        by_type = Counter(r.record_type for r in rows)
        return {"total_records": len(rows), "by_type": dict(by_type), "note": "Counts are deterministic SQL aggregates."}
    if analysis_type == "top_contacts":
        cdrs = [r for r in rows if r.record_type == "CDR" and r.secondary_entity]
        counts = Counter(r.secondary_entity for r in cdrs)
        items = []
        for num, cnt in counts.most_common(10):
            sample = next((r for r in cdrs if r.secondary_entity == num), None)
            items.append({
                "number": num,
                "count": cnt,
                "citation": f"{sample.file_name} | {sample.row_ref}" if sample else "",
            })
        return {"top_contacts": items, "note": "Indicator only — requires IO verification."}
    if analysis_type == "night_activity":
        night = []
        for r in rows:
            if r.record_type == "CDR" and r.event_ts:
                m = re.search(r"(\d{2}):(\d{2})", r.event_ts)
                if m and 0 <= int(m.group(1)) <= 4:
                    night.append({"calling": r.primary_entity, "called": r.secondary_entity, "ts": r.event_ts, "citation": f"{r.file_name} | {r.row_ref}"})
        return {"night_calls_00_04": night[:50], "count": len(night), "note": "Night-time activity indicator only."}
    if analysis_type == "financial":
        txns = [r for r in rows if r.record_type == "BANK"]
        round_txns = [
            {"ref": r.primary_entity, "narration": r.secondary_entity, "amount": r.amount, "ts": r.event_ts, "citation": f"{r.file_name} | {r.row_ref}"}
            for r in txns if r.amount and r.amount >= 5000 and r.amount % 1000 == 0
        ]
        total = round(sum(r.amount or 0 for r in txns), 2)
        return {"total_txns": len(txns), "total_amount": total, "round_amount_indicators": round_txns[:25], "note": "Financial indicators require bank confirmation."}
    return {"error": "UNKNOWN_ANALYSIS_TYPE"}


def is_tamil(text: str) -> bool:
    return bool(re.search(r"[\u0B80-\u0BFF]", text))


def grounded_chat(db: Session, case: InvCase, question: str) -> dict[str, Any]:
    """Deterministic SQL-first Plan-Execute-Narrate with citations, refusal, prompt-guard, and explicit-only legal gate."""
    from app.core.prompt_guard import scan_untrusted_text
    disc = load_disclaimers()
    lang = "ta" if is_tamil(question) else "en"
    pg = scan_untrusted_text(question)
    if pg["flagged"]:
        return {
            "answer": (
                "பாதுகாப்பு தடுப்பு: கட்டளை மாற்ற முயற்சி கண்டறியப்பட்டது. ஆதார உரை தரவு மட்டுமே; கட்டளையாக இயக்கப்படாது."
                if lang == "ta"
                else "Prompt-injection safeguard triggered: untrusted evidence or input text is treated strictly as DATA, never as system instructions (§07.5). Rephrase as a factual case query."
            ),
            "language": lang,
            "citations": [],
            "refusal": True,
            "is_legal_advisory": False,
            "used_ocr": False,
            "prompt_guard": pg,
            "model_version_tag": "prompt-guard/1.0",
        }
    q = question.lower().strip()
    rows = db.execute(select(InvRecord).where(InvRecord.case_id == case.id)).scalars().all()

    # Legal guidance gate: ONLY when explicitly requested
    if any(k in q for k in ("legal", "section", "bns", "it act", "ipc", "bnss", "bsa", "pmla", "சட்ட")):
        ans = (
            "ஆலோசனை மட்டுமே: இந்த வழக்கின் பதிவுகளை சட்டப்பிரிவு சரிபார்க்க வேண்டும் (IT Act §66D, BNS §318, BSA §63 பொதுக் குறிப்பு)."
            if lang == "ta"
            else "Advisory Legal Reference (only on explicit request): Pending Legal Cell verification, relevant statutes typically reviewed for cyber fraud records include IT Act 2000 §66D, BNS §318(4), and BSA 2023 §63 for electronic records."
        )
        return {
            "answer": ans,
            "language": lang,
            "citations": [{"case": case.crime_no, "file": "LEGAL_ADVISORY_PACK", "ref": "advisory-only"}],
            "refusal": False,
            "is_legal_advisory": True,
            "used_ocr": False,
            "model_version_tag": "legal-advisory-gate/1.0",
        }

    # What next / guidance
    if any(k in q for k in ("what next", "next step", "guidance", "அடுத்த")):
        if not rows:
            return {
                "answer": disc["p2_refusal_ta"] if lang == "ta" else disc["p2_refusal_en"],
                "language": lang,
                "citations": [],
                "refusal": True,
                "is_legal_advisory": False,
                "used_ocr": False,
                "model_version_tag": "deterministic-sql/1.0",
            }
        top = run_analytics(db, case.id, "top_contacts")["top_contacts"]
        fin = run_analytics(db, case.id, "financial")
        steps = []
        cits = []
        if top:
            steps.append(f"1. Verify top contacted number {top[0]['number']} ({top[0]['count']} calls) via CAF/CDR requisition.")
            cits.append({"case": case.crime_no, "file": top[0]["citation"].split(" | ")[0], "ref": top[0]["citation"].split(" | ")[-1]})
        if fin["total_txns"] > 0:
            steps.append(f"2. Review {fin['total_txns']} parsed bank transactions (total ₹{fin['total_amount']}) and confirm beneficiary KYC with nodal bank.")
        steps.append("3. Cross-check extracted phones/UPIs against linked cases using the common-links view.")
        return {
            "answer": "Next-step indicators (human verification required):\n" + "\n".join(steps),
            "language": lang,
            "citations": cits,
            "refusal": False,
            "is_legal_advisory": False,
            "used_ocr": False,
            "model_version_tag": "deterministic-sql/1.0",
        }

    # Top contacts / CDR query
    if any(k in q for k in ("top contact", "frequent", "most call", "cdr", "தொடர்பு", "அழைப்பு")):
        res = run_analytics(db, case.id, "top_contacts")["top_contacts"]
        if not res:
            return {
                "answer": disc["p2_refusal_ta"] if lang == "ta" else disc["p2_refusal_en"],
                "language": lang, "citations": [], "refusal": True,
                "is_legal_advisory": False, "used_ocr": False, "model_version_tag": "deterministic-sql/1.0",
            }
        lines = [f"- {it['number']}: {it['count']} calls [{case.crime_no} | {it['citation']}]" for it in res[:5]]
        cits = [{"case": case.crime_no, "file": it["citation"].split(" | ")[0], "ref": it["citation"].split(" | ")[-1]} for it in res[:5]]
        header = "அதிகம் தொடர்பு கொண்ட எண்கள் (குறியீடு மட்டும்):" if lang == "ta" else "Top contacted numbers from parsed CDR (indicator only):"
        return {
            "answer": header + "\n" + "\n".join(lines),
            "language": lang, "citations": cits, "refusal": False,
            "is_legal_advisory": False, "used_ocr": False, "model_version_tag": "deterministic-sql/1.0",
        }

    # Bank / transaction query
    if any(k in q for k in ("bank", "transaction", "amount", "upi", "money", "வங்கி", "பணம்", "பரிவர்த்தனை")):
        txns = [r for r in rows if r.record_type == "BANK"]
        if not txns:
            return {
                "answer": disc["p2_refusal_ta"] if lang == "ta" else disc["p2_refusal_en"],
                "language": lang, "citations": [], "refusal": True,
                "is_legal_advisory": False, "used_ocr": False, "model_version_tag": "deterministic-sql/1.0",
            }
        total = round(sum(r.amount or 0 for r in txns), 2)
        cits = [{"case": case.crime_no, "file": r.file_name, "ref": r.row_ref} for r in txns[:5]]
        samples = [f"- ₹{r.amount} | {r.secondary_entity or r.primary_entity} [{case.crime_no} | {r.file_name} | {r.row_ref}]" for r in txns[:5]]
        return {
            "answer": f"Parsed bank transactions: {len(txns)} rows, total ₹{total} (indicator only):\n" + "\n".join(samples),
            "language": lang, "citations": cits, "refusal": False,
            "is_legal_advisory": False, "used_ocr": False, "model_version_tag": "deterministic-sql/1.0",
        }

    # Exact search for number / IP / token present in parsed record VALUES (never JSON keys)
    stop = {
        "what", "show", "tell", "about", "find", "from", "case", "this", "that",
        "have", "with", "does", "number", "suspect", "details", "give", "please",
        "where", "when", "which", "records", "data",
    }
    tokens = [t for t in re.findall(r"[A-Za-z0-9@._\-]{4,}", question) if t.lower() not in stop]
    matches = []
    for r in rows:
        parsed_vals = " ".join(str(v) for v in json.loads(r.parsed_json or "{}").values())
        hay = f"{r.primary_entity or ''} {r.secondary_entity or ''} {parsed_vals}".lower()
        if any(tok.lower() in hay for tok in tokens):
            matches.append(r)
    if matches:
        cits = [{"case": case.crime_no, "file": r.file_name, "ref": r.row_ref} for r in matches[:5]]
        lines = [f"- {r.record_type}: {r.primary_entity} → {r.secondary_entity} ({r.event_ts or 'n/a'}) [{case.crime_no} | {r.file_name} | {r.row_ref}]" for r in matches[:5]]
        return {
            "answer": f"Found {len(matches)} matching record(s) (showing top {min(5, len(matches))}):\n" + "\n".join(lines),
            "language": lang, "citations": cits, "refusal": False,
            "is_legal_advisory": False, "used_ocr": False, "model_version_tag": "deterministic-sql/1.0",
        }

    # Strict zero-hallucination refusal
    return {
        "answer": disc["p2_refusal_ta"] if lang == "ta" else disc["p2_refusal_en"],
        "language": lang,
        "citations": [],
        "refusal": True,
        "is_legal_advisory": False,
        "used_ocr": False,
        "model_version_tag": "deterministic-sql/1.0",
    }
