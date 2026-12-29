"""P1 Patrol services: extraction (regex + offsets), SSRF guard, look-alike matcher, YAML risk scoring, classifier."""
from __future__ import annotations

import ipaddress
import re
import socket
from typing import Any
from urllib.parse import urlsplit

from app.core.rules import load_rule_yaml

# --- SSRF Guard (adapted from tnpolice-01) ---
BLOCKED_HOSTS = {"localhost", "metadata.google.internal", "metadata", "instance-data"}
ALLOWED_PORTS = {None, 80, 443}


class UnsafeURL(ValueError):
    pass


def _ip_ok(ip: ipaddress._BaseAddress) -> bool:
    return ip.is_global and not (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
        or str(ip) == "169.254.169.254"
    )


def assert_public_url(url: str, resolve: bool = False) -> str:
    p = urlsplit(url.strip())
    if p.scheme not in ("http", "https"):
        raise UnsafeURL("SCHEME_NOT_ALLOWED")
    if p.username or p.password:
        raise UnsafeURL("CREDENTIALS_IN_URL")
    host = (p.hostname or "").rstrip(".").lower()
    if not host or host in BLOCKED_HOSTS or host.endswith(".local") or host.endswith(".internal"):
        raise UnsafeURL("HOST_BLOCKED")
    if p.port not in ALLOWED_PORTS:
        raise UnsafeURL("PORT_NOT_ALLOWED")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        ip = None
    if ip is not None:
        if not _ip_ok(ip):
            raise UnsafeURL("PRIVATE_OR_RESERVED_IP")
    else:
        if host.isdigit() or host.startswith("0x"):
            raise UnsafeURL("OBFUSCATED_IP")
        if resolve:
            try:
                for info in socket.getaddrinfo(host, p.port or 443, proto=socket.IPPROTO_TCP):
                    if not _ip_ok(ipaddress.ip_address(info[4][0])):
                        raise UnsafeURL("RESOLVES_TO_PRIVATE_IP")
            except socket.gaierror as exc:
                raise UnsafeURL("DNS_FAILURE") from exc
    return url


# --- Layer 1 Deterministic Indicator Extraction (adapted from tnpolice-01) ---
TLDS = r"(?:com|in|net|org|info|xyz|top|online|site|shop|club|live|app|io|co|me|biz|vip|cc|tk|ml|ga|gov\.in|co\.in|org\.in)"
DOT = r"(?:\.|\[\.\]|\(\.\)|\[dot\]|\(dot\))"

PATTERNS: list[tuple[str, re.Pattern[str], float]] = [
    ("TELEGRAM_ID", re.compile(r"(?:https?://)?(?:t\.me|telegram\.me)/[A-Za-z0-9_+]{3,64}", re.I), 0.98),
    ("WHATSAPP_ID", re.compile(r"(?:https?://)?(?:wa\.me/\+?\d{8,15}|chat\.whatsapp\.com/[A-Za-z0-9]{10,40})", re.I), 0.98),
    ("SOCIAL_HANDLE", re.compile(r"(?:https?://)?(?:www\.)?(?:instagram|facebook|fb|x)\.com/[A-Za-z0-9_.]{2,50}", re.I), 0.96),
    ("URL", re.compile(r"(?:h(?:tt|xx)ps?)(?::|\[:\])//[^\s<>\"'()]+", re.I), 0.97),
    ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b"), 0.97),
    ("UPI_ID", re.compile(r"\b[A-Za-z0-9.\-_]{2,64}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|kotak|icici|hdfcbank|sbi|axisbank|idfcbank|yesbank)\b", re.I), 0.95),
    ("DOMAIN", re.compile(rf"\b(?:[a-z0-9](?:[a-z0-9\-]{{0,61}}[a-z0-9])?{DOT})+{TLDS}\b", re.I), 0.85),
    ("PHONE", re.compile(r"(?<![\w@])(?:\+?91[\s\-]?|0)?[6-9]\d{4}[\s\-]?\d{5}(?!\d)"), 0.90),
    ("CRYPTO_WALLET", re.compile(r"\b(?:bc1[a-z0-9]{25,39}|0x[a-fA-F0-9]{40}|T[1-9A-HJ-NP-Za-km-z]{33})\b"), 0.82),
    ("TELEGRAM_ID", re.compile(r"(?i)(?:telegram|tg)\s*(?:id|handle)?\s*[:\-]?\s*(@[A-Za-z0-9_]{4,32})"), 0.82),
]


def _undefang(s: str) -> str:
    s = re.sub(r"^hxxp", "http", s, flags=re.I)
    return re.sub(r"\[\.\]|\(\.\)|\[dot\]|\(dot\)", ".", s.replace("[:]", ":"), flags=re.I)


def normalize_ioc(itype: str, raw: str) -> str:
    v = raw.strip().rstrip(".,;:!)")
    if itype in ("URL", "DOMAIN", "TELEGRAM_ID", "WHATSAPP_ID", "SOCIAL_HANDLE"):
        v = _undefang(v).lower()
        v = re.sub(r"^https?://", "", v).removeprefix("www.").rstrip("/")
    elif itype in ("EMAIL", "UPI_ID"):
        v = v.lower()
    elif itype == "PHONE":
        d = re.sub(r"\D", "", v)
        v = "+91" + d[-10:] if len(d) >= 10 else d
    return v


def extract_indicators(text: str) -> list[dict[str, Any]]:
    if not text:
        return []
    hits: list[dict[str, Any]] = []
    taken: list[tuple[int, int]] = []
    for itype, pat, conf in PATTERNS:
        for m in pat.finditer(text):
            s, e = (m.start(1), m.end(1)) if m.groups() else (m.start(), m.end())
            raw = text[s:e].rstrip(".,;:!)")
            e = s + len(raw)
            if any(s < te and e > ts for ts, te in taken):
                continue
            if itype == "DOMAIN" and "@" in text[max(0, s - 1):s]:
                continue
            taken.append((s, e))
            hits.append({
                "indicator_type": itype,
                "raw_value": raw,
                "normalized_value": normalize_ioc(itype, raw),
                "span_start": s,
                "span_end": e,
                "extractor": "rules-extractor/1.0",
                "confidence": conf,
            })
    hits.sort(key=lambda h: h["span_start"])
    return hits


def extract_domain_from_value(itype: str, norm_val: str) -> str | None:
    if itype == "DOMAIN":
        return norm_val.split("/")[0].lower()
    if itype == "URL":
        try:
            host = (urlsplit("https://" + norm_val).hostname or "").removeprefix("www.").lower()
            return host if "." in host else None
        except Exception:
            return None
    return None


def levenshtein(a: str, b: str) -> int:
    if abs(len(a) - len(b)) > 3:
        return 99
    dp = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev = dp[0]
        dp[0] = i
        for j, cb in enumerate(b, 1):
            cur = dp[j]
            dp[j] = min(dp[j] + 1, dp[j - 1] + 1, prev + (0 if ca == cb else 1))
            prev = cur
    return dp[-1]


PROTECTED_BRANDS = ["sbi.co.in", "onlinesbi.sbi", "hdfcbank.com", "icicibank.com", "tnpolice.gov.in", "gov.in", "indiapost.gov.in"]


def detect_lookalike(fqdn: str) -> str | None:
    base = fqdn.lower()
    for brand in PROTECTED_BRANDS:
        if base == brand:
            return None
        b_stem = brand.split(".")[0]
        if b_stem in base and len(b_stem) >= 4 and not base.endswith("." + brand):
            return brand
        if levenshtein(base, brand) <= 2:
            return brand
    return None


def detect_payment_signals(text: str) -> tuple[list[str], list[str]]:
    low = text.lower()
    modes: list[str] = []
    flags: list[str] = []
    if re.search(r"upi|@ok|@ybl|@ibl|@paytm|@axl", low):
        modes.append("UPI")
    if re.search(r"\bqr\b|scan and pay", low):
        modes.append("QR_CODE")
        flags.append("PAY-13")
    if re.search(r"imps|neft|rtgs|account no|ifsc", low):
        modes.append("BANK_TRANSFER")
        if re.search(r"personal|individual|savings", low):
            flags.append("PAY-02")
    if re.search(r"usdt|btc|bitcoin|crypto|binance|trc20|erc20", low):
        modes.append("CRYPTO_VDA")
        flags.extend(["PAY-01", "PAY-11"])
    if re.search(r"gift card|voucher|google play code|apple card", low):
        modes.append("GIFT_CARD")
        flags.append("PAY-12")
    if re.search(r"razorpay|paytm|cashfree|payment link|checkout", low):
        modes.append("PAYMENT_LINK")
        flags.append("PAY-06")
    upi_matches = re.findall(r"[a-z0-9.\-_]{2,64}@(?:ok\w+|ybl|ibl|axl|paytm|upi)", low)
    if len(set(upi_matches)) >= 2:
        flags.append("PAY-05")
    if upi_matches:
        flags.append("PAY-04")
    if re.search(r"whatsapp|telegram", low) and modes:
        flags.append("PAY-16")
    return sorted(set(modes)), sorted(set(flags))


def score_risk(rule_file: str, triggered_codes: list[str]) -> dict[str, Any]:
    cfg = load_rule_yaml(rule_file)
    rules = cfg.get("rules", [])
    cats = cfg.get("categories", {})
    thresholds = cfg.get("thresholds", {"MEDIUM": 25, "HIGH": 50, "CRITICAL": 75})
    if not rules:
        return {"pct": 0.0, "level": "NOT_ASSESSED", "version": cfg.get("version", "v1"), "breakdown": []}
    total_possible = sum(float(r["weight"]) * float(cats.get(r["category"], 1.0)) for r in rules)
    trig_set = set(triggered_codes)
    earned = 0.0
    breakdown = []
    for r in rules:
        cat_w = float(cats.get(r["category"], 1.0))
        w = float(r["weight"]) * cat_w
        hit = r["code"] in trig_set
        if hit:
            earned += w
        breakdown.append({
            "code": r["code"],
            "category": r["category"],
            "title": r["title"],
            "explain": r["explain"],
            "weight": round(w, 2),
            "triggered": hit,
        })
    pct = round(min(100.0, (earned / total_possible) * 100.0), 1) if total_possible else 0.0
    if not triggered_codes:
        level = "NOT_ASSESSED"
    elif pct >= thresholds.get("CRITICAL", 75):
        level = "CRITICAL"
    elif pct >= thresholds.get("HIGH", 50):
        level = "HIGH"
    elif pct >= thresholds.get("MEDIUM", 25):
        level = "MEDIUM"
    else:
        level = "LOW"
    return {
        "pct": pct,
        "level": level,
        "version": cfg.get("version", "1.0.0"),
        "flags_count": len(trig_set),
        "criteria_count": len(rules),
        "weighted_score": round(earned, 2),
        "max_score": round(total_possible, 2),
        "breakdown": breakdown,
    }


def classify_fraud(text: str, domain_fqdn: str, payment_modes: list[str]) -> tuple[str, float, str]:
    low = f"{text} {domain_fqdn}".lower()
    if re.search(r"kyc|sbi|hdfc|icici|bank|otp|pan update", low):
        return "FAKE_BANK", 0.86, "Banking/KYC impersonation indicators detected in text or domain."
    if re.search(r"invest|trading|profit|guaranteed return|double|stock tip|ipo", low):
        return "INVESTMENT_SCAM", 0.88, "Investment/guaranteed-return narrative detected."
    if re.search(r"task|rating|part.?time|youtube like|telegram job|daily income", low):
        return "TASK_SCAM", 0.84, "Part-time/task reward pattern detected."
    if re.search(r"crypto|usdt|binance|wallet|airdrop", low) or "CRYPTO_VDA" in payment_modes:
        return "CRYPTO_SCAM", 0.85, "Cryptocurrency/VDA fraud indicators present."
    if re.search(r"loan|instant credit|processing fee|noc", low):
        return "LOAN_FRAUD", 0.81, "Instant loan / advance fee language detected."
    if re.search(r"police|customs|cbi|fedex|digital arrest|challan|parivahan|gov\.in", low):
        return "COURIER_CUSTOMS", 0.83, "Authority/customs/digital-arrest coercion terms present."
    if re.search(r"shop|deal|discount|iphone|tv|order|delivery|mart", low):
        return "ECOMMERCE_FRAUD", 0.78, "Storefront/prepaid-order fraud indicators observed."
    if re.search(r"login|verify|password|signin", low):
        return "PHISHING", 0.76, "Credential/login verification terms observed."
    return "OTHER", 0.55, "Insufficient rule-specific match; human review required."
