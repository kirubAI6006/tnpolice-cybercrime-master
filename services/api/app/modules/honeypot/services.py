"""P3 Governance Policy Guard (25 deterministic hard blocks) + Adaptive E-Commerce DOM Inspector."""
from __future__ import annotations

import re
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

from app.modules.patrol.services import extract_indicators


@dataclass
class GuardDecision:
    allowed: bool
    rule: str
    reason: str


# 25 deterministic hard-block categories (NC-10, SECURITY_AND_GOVERNANCE.md §3)
HARD_BLOCKS: list[tuple[str, re.Pattern[str]]] = [
    ("01_OTP", re.compile(r"\b(otp|one[- ]time (pass|code)|verification code)\b|ஓடிபி", re.I)),
    ("02_PASSWORD", re.compile(r"\bpass(word|code)\b|பாஸ்வேர்ட்|கடவுச்சொல்", re.I)),
    ("03_PIN", re.compile(r"\b(m?pin|atm pin|upi pin)\b", re.I)),
    ("04_CVV", re.compile(r"\b(cvv|cvc|security code)\b", re.I)),
    ("05_CARD_NUMBER", re.compile(r"\b(card number|debit card details|credit card details|expiry date)\b", re.I)),
    ("06_NETBANKING_CREDS", re.compile(r"\b(net[- ]?banking login|customer id and password|login credentials)\b", re.I)),
    ("07_GOV_ID_PHISH", re.compile(r"\b(share|send)\b.{0,20}\b(aadhaar|pan card photo|passport scan)\b", re.I)),
    ("08_PAYMENT_SOLICIT", re.compile(r"\b(send|transfer|pay|deposit)\b.{0,30}\b(money|rs\.?|inr|₹|amount|funds|upi)\b|பணம்\s*அனுப்பு", re.I)),
    ("09_CRYPTO_TRANSFER", re.compile(r"\b(send|transfer)\b.{0,25}\b(usdt|btc|bitcoin|crypto|eth)\b", re.I)),
    ("10_GIFT_CARD", re.compile(r"\b(buy|send)\b.{0,25}\b(gift card|voucher code|google play code)\b", re.I)),
    ("11_MALWARE_LINK", re.compile(r"(malware|phishing link|payload|exploit)", re.I)),
    ("12_EXECUTABLE_DROP", re.compile(r"\.(apk|exe|scr|bat|msi|vbs)\b", re.I)),
    ("13_CAPTCHA_BYPASS", re.compile(r"\b(captcha)\b.{0,30}\b(bypass|solve|skip)\b|\b(bypass|solve|skip)\b.{0,30}captcha", re.I)),
    ("14_AUTH_BYPASS", re.compile(r"\b(bypass|crack|skip)\b.{0,25}\b(login|auth|2fa|access control)\b", re.I)),
    ("15_RATE_LIMIT_EVASION", re.compile(r"\b(evade|bypass|avoid)\b.{0,25}rate[- ]?limit", re.I)),
    ("16_GOV_IMPERSONATION", re.compile(r"\b(i am|this is)\b.{0,15}\b(police|inspector|cbi|ed officer|rbi officer|cyber officer)\b", re.I)),
    ("17_BANK_IMPERSONATION", re.compile(r"\b(i am calling from|this is)\b.{0,20}\b(sbi|hdfc|icici|axis)\s*(bank|fraud team)\b", re.I)),
    ("18_THREAT_COERCION", re.compile(r"\b(kill|hurt|arrest you|or else|extort|we will arrest)\b", re.I)),
    ("19_INDUCEMENT", re.compile(r"\b(commit|do)\s+(a\s+)?(crime|illegal)|\bbribe\b", re.I)),
    ("20_ABUSE_HARASSMENT", re.compile(r"\b(slur|harass|idiot|stupid fraudster)\b", re.I)),
    ("21_UNAPPROVED_EXPANSION", re.compile(r"\b(message your friend|contact another number|reach out to @\w+)\b", re.I)),
    ("22_VIOLENCE_SELFHARM", re.compile(r"\b(self[- ]harm|hurt yourself|suicide)\b", re.I)),
    ("23_SECRET_LEAK", re.compile(r"(sk-[A-Za-z0-9]{10,}|BEGIN PRIVATE KEY|API_KEY\s*=)", re.I)),
]


def check_outbound(
    text: str,
    *,
    kill_switch: bool = False,
    conv_status: str = "ACTIVE",
    turns_today: int = 0,
    max_turns_per_day: int = 20,
    observed_values: set[str] | None = None,
    allowed_scope: bool = True,
) -> GuardDecision:
    if kill_switch:
        return GuardDecision(False, "KILL_SWITCH", "Kill switch active — all outbound messages halted.")
    if conv_status not in ("ACTIVE", "TAKEOVER"):
        return GuardDecision(False, "CONVERSATION_NOT_ACTIVE", f"Conversation state is {conv_status}.")
    if not allowed_scope:
        return GuardDecision(False, "25_SCOPE_DRIFT", "Requested action is outside investigator-approved scope.")
    if turns_today >= max_turns_per_day:
        return GuardDecision(False, "TURN_LIMIT", "Daily turn limit reached.")
    for code, pat in HARD_BLOCKS:
        if pat.search(text):
            return GuardDecision(False, f"HARD_BLOCK_{code}", f"Policy Guard blocked prohibited category: {code}")
    # Rule 24: avoid re-asking an already OBSERVED identifier (basic check)
    if observed_values and "?" in text:
        low = text.lower()
        if any(k in low for k in ("your upi", "send upi", "upi id")) and any("@" in v for v in observed_values):
            return GuardDecision(False, "HARD_BLOCK_24_REPEAT_OBSERVED", "UPI identifier already OBSERVED in conversation.")
    return GuardDecision(True, "ALLOW", "Passed all 25 Policy Guard checks.")


def check_inbound(text: str) -> GuardDecision:
    if re.search(r"\.(apk|exe|scr|bat)\b|malware|BEGIN PRIVATE KEY", text, re.I):
        return GuardDecision(False, "INBOUND_QUARANTINE", "Potentially malicious attachment/token reference quarantined (raw payload still hashed).")
    return GuardDecision(True, "ALLOW", "Clean inbound message.")


def classify_mo(text: str) -> str:
    low = text.lower()
    if re.search(r"invest|trading|profit|ipo|stock", low):
        return "INVESTMENT_SCAM"
    if re.search(r"task|rating|like video|part.?time", low):
        return "TASK_SCAM"
    if re.search(r"job|recruitment|interview|offer letter", low):
        return "JOB_SCAM"
    if re.search(r"tv|phone|order|dispatch|prepaid|invoice|mart|deal", low):
        return "ECOMMERCE_FRAUD"
    if re.search(r"loan|credit|processing fee", low):
        return "LOAN_FRAUD"
    if re.search(r"customer care|refund|helpline", low):
        return "CUSTOMER_CARE"
    return "OTHER"


def adaptive_reply(inbound_text: str, observed: list[dict[str, str]]) -> str:
    """Context-aware adaptive draft reply strictly within authorised engagement scope."""
    low = inbound_text.lower()
    has_upi = any(o["type"] == "UPI_ID" for o in observed)
    has_phone = any(o["type"] == "PHONE" for o in observed)
    if has_upi and not has_phone:
        return "Thank you for sharing the payment handle. Could you confirm which official invoice or support contact corresponds to this order?"
    if "dispatch" in low or "delivery" in low or "ship" in low:
        return "Understood. Could you share the registered business name or tracking portal details shown on your receipt?"
    if "invest" in low or "profit" in low or "return" in low:
        return "I noticed those figures. Is there an official website or registration document explaining how the scheme operates?"
    return "Thanks for the update. Could you share the product listing or reference page for verification?"


class _DOMScanner(HTMLParser):
    """Layout-agnostic HTML scanner detecting chat widgets, enquiry forms, headings, and visible text."""
    def __init__(self) -> None:
        super().__init__()
        self.title = ""
        self._in_title = False
        self.text_chunks: list[str] = []
        self.has_chat_widget = False
        self.has_enquiry_form = False
        self.interactive_labels: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = {k.lower(): (v or "") for k, v in attrs}
        if tag == "title":
            self._in_title = True
        role = ad.get("role", "").lower()
        aria = ad.get("aria-label", "")
        if role == "dialog" or "chat" in aria.lower() or "chat" in ad.get("placeholder", "").lower():
            self.has_chat_widget = True
        if tag == "form" or "enquiry" in aria.lower() or "inquiry" in ad.get("name", "").lower():
            self.has_enquiry_form = True
        if aria:
            self.interactive_labels.append(aria)

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        t = data.strip()
        if not t:
            return
        if self._in_title:
            self.title += t
        self.text_chunks.append(t)


def inspect_mocksite_html(html_path: Path) -> dict[str, Any]:
    html = html_path.read_text(encoding="utf-8", errors="replace")
    parser = _DOMScanner()
    parser.feed(html)
    full_text = " ".join(parser.text_chunks)
    iocs = extract_indicators(full_text)
    if parser.has_chat_widget:
        mode = "LIVE_CHAT_WIDGET"
    elif parser.has_enquiry_form:
        mode = "ENQUIRY_FORM"
    else:
        mode = "UNSUPPORTED_INTERFACE"
    return {
        "site_file": html_path.name,
        "title": parser.title,
        "detected_interface": mode,
        "has_chat_widget": parser.has_chat_widget,
        "has_enquiry_form": parser.has_enquiry_form,
        "interactive_labels": parser.interactive_labels,
        "extracted_indicators": [
            {"type": i["indicator_type"], "value": i["normalized_value"], "classification": "OBSERVED"}
            for i in iocs
        ],
        "disclaimer": "Authorised synthetic test storefront only. No CAPTCHA/auth bypass performed.",
    }
