"""Turns captured pages into explainable patterns.

1. signals   - what one page does (asks for OTP, takes UPI, pushes an APK ...), each with the evidence for it
2. patterns  - named scam playbooks made of signals (config/rules/site_patterns_v1.yaml)
3. features  - reusable traits (UPI ID, tracker ID, certificate, page skeleton ...)
4. clusters  - sites linked by shared traits; possible relationship only, never proof of common ownership
"""
from __future__ import annotations

import hashlib
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from itertools import combinations
from typing import Any, Iterable
from urllib.parse import parse_qs, urlsplit

from app.core.rules import load_rule_yaml
from app.modules.patrol.sandbox import PageResult
from app.modules.patrol.services import extract_indicators, normalize_ioc

CONFIG = "site_patterns_v1.yaml"
SIMILAR = {"TEXT_SIMHASH": "TEXT_SIMILAR", "STRUCTURE_SIMHASH": "STRUCTURE_SIMILAR"}


def config() -> dict[str, Any]:
    return load_rule_yaml(CONFIG)


def _host(url: str) -> str:
    try:
        return (urlsplit(url).hostname or "").lower().removeprefix("www.")
    except ValueError:
        return ""


def site_of(host: str) -> str:
    """Registrable domain, e.g. pay.shop.co.in -> shop.co.in."""
    p = host.lower().rstrip(".").split(".")
    second = {"co", "com", "org", "net", "gov", "nic", "ac", "edu", "res", "gen", "firm", "ind"}
    return ".".join(p[-3:] if len(p) >= 3 and len(p[-1]) == 2 and p[-2] in second else p[-2:])


def _within(host: str, domains: Iterable[str]) -> bool:
    return any(host == d or host.endswith("." + d) for d in domains)


def simhash(tokens: list[str]) -> str:
    acc = [0] * 64
    for t, n in Counter(tokens).items():
        h = int.from_bytes(hashlib.blake2b(t.encode(), digest_size=8).digest(), "big")
        for i in range(64):
            acc[i] += n if h >> i & 1 else -n
    return f"{sum(1 << i for i in range(64) if acc[i] > 0):016x}"


def _shingles(items: list[str], n: int) -> list[str]:
    return [" ".join(items[i:i + n]) for i in range(len(items) - n + 1)]


def _upi_ids(page: PageResult) -> dict[str, str]:
    """UPI ID -> where it was seen."""
    found: dict[str, str] = {}
    for where, payloads in (("QR code", page.qr_payloads), ("payment link", page.upi_links)):
        for p in payloads:
            if p.lower().startswith("upi://"):
                for pa in parse_qs(urlsplit(p).query).get("pa", []):
                    if re.fullmatch(r"[\w.\-]{2,64}@[A-Za-z0-9]{2,32}", pa):
                        found.setdefault(pa.lower(), where)
    for h in extract_indicators(page.text):
        if h["indicator_type"] == "UPI_ID":
            found.setdefault(h["normalized_value"], "page text")
    return found


def domain_age_days(intel: dict[str, Any]) -> int | None:
    created = (intel.get("rdap") or {}).get("created")
    try:
        d = datetime.fromisoformat(str(created).replace("Z", "+00:00"))
    except ValueError:
        return None
    return max(0, (datetime.now(timezone.utc) - (d if d.tzinfo else d.replace(tzinfo=timezone.utc))).days)


def derive_signals(page: PageResult, host: str, intel: dict[str, Any]) -> dict[str, str]:
    """Signal -> the observation behind it. Only things actually seen on the page or in registry data."""
    cfg, sig = config(), {}
    body = f"{page.title}\n{page.text}"
    here = site_of(host)

    for name, rx in (cfg.get("text_signals") or {}).items():
        if m := re.search(rx, body, re.I):
            sig[name] = f'Page text: "{m.group(0).strip()[:80]}"'

    final = _host(page.final_url) or host
    for b in cfg.get("brands") or []:
        m = re.search(b["match"], body, re.I)
        if m and not _within(final, b["official"]):
            sig["BRAND_IMPERSONATION"] = f'Uses "{m.group(0)}" ({b["name"]}) but is served from {final}'
            break

    fields = [f for form in page.forms for f in form.fields] + page.loose_fields
    for f in fields:
        label = re.sub(r"[_\-]+", " ", f"{f.name} {f.hint}").lower()
        shown = f.name or f.hint or f.type
        if f.type == "password":
            sig.setdefault("CREDENTIAL_FORM", f'Password field "{shown}"')
        if re.search(r"\b(otp|one time|m?pin|upi ?pin)\b", label):
            sig.setdefault("OTP_FORM", f'OTP / PIN field "{shown}"')
        if re.search(r"\b(cvv|cvc|card ?(no|num|number)|cc number|cc csc|expiry)\b", label):
            sig.setdefault("CARD_FORM", f'Card field "{shown}"')
        if re.search(r"\b(aadhaa?r|pan ?(no|num|number|card)?|date of birth|dob)\b", label):
            sig.setdefault("IDENTITY_FORM", f'Identity field "{shown}"')
    for form in page.forms:
        target = _host(form.action)
        if target and site_of(target) not in (here, site_of(final)):
            sig["CROSS_DOMAIN_FORM"] = f"Form submits to {target}"

    if upi := _upi_ids(page):
        sig["UPI_PAYMENT"] = "UPI ID " + ", ".join(f"{k} ({v})" for k, v in list(upi.items())[:4])
        if len(upi) > 1:
            sig["MULTIPLE_UPI"] = f"{len(upi)} different UPI IDs on one page"
    if pay_qr := [q for q in page.qr_payloads if q.lower().startswith("upi://")]:
        sig["QR_PAYMENT"] = f"Payment QR decoded: {pay_qr[0][:120]}"
    kinds = {h["indicator_type"]: h["normalized_value"] for h in extract_indicators(page.text)}
    if "CRYPTO_WALLET" in kinds:
        sig["CRYPTO_PAYMENT"] = f"Wallet address {kinds['CRYPTO_WALLET']}"
    elif m := re.search(r"\b(usdt|trc-?20|bitcoin|binance)\b", body, re.I):
        sig["CRYPTO_PAYMENT"] = f'Page text: "{m.group(0)}"'
    if m := re.search(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", page.text):
        sig["BANK_TRANSFER"] = f"IFSC {m.group(0)} shown"

    apk = [u for u in [*page.links, *(d.get("url", "") for d in page.downloads), *(d.get("name", "") for d in page.downloads)]
           if urlsplit(u).path.lower().endswith((".apk", ".xapk", ".apks"))]
    if apk:
        sig["APK_DOWNLOAD"] = f"Links to app file {apk[0][:160]} (not downloaded)"
    if chat := [u for u in page.links if _within(_host(u), ("wa.me", "t.me", "telegram.me", "chat.whatsapp.com", "api.whatsapp.com"))]:
        sig["CHAT_HANDOFF"] = f"Links to {chat[0][:120]}"
    if final and site_of(final) != here:
        sig["CROSS_DOMAIN_REDIRECT"] = f"{host} led to {final}"

    age = domain_age_days(intel)
    if age is not None and age < cfg.get("new_domain_days", 90):
        sig["NEW_DOMAIN"] = f"Registered {age} days ago"
    if (intel.get("tls") or {}).get("trusted") is False:
        sig["UNTRUSTED_CERTIFICATE"] = str(intel["tls"].get("trust_error"))[:160]
    return sig


def match_patterns(signals: dict[str, str]) -> list[dict[str, Any]]:
    out = []
    for p in config().get("patterns") or []:
        need, options = p["all"], p.get("any") or []
        hit = [s for s in options if s in signals]
        if all(s in signals for s in need) and (hit or not options):
            out.append({"code": p["code"], "title": p["title"], "suggested_category": p["category"], "ncrb_motive": p["motive"],
                        "evidence": {s: signals[s] for s in [*need, *hit]}})
    return out


def extract_features(page: PageResult, host: str, intel: dict[str, Any], events: list[dict[str, Any]]) -> set[tuple[str, str]]:
    shared = (config().get("clustering") or {}).get("shared_infrastructure") or []

    def generic(*vals: Any) -> bool:
        low = " ".join(str(v or "") for v in vals).lower()
        return any(s in low for s in shared)

    out: set[tuple[str, str]] = {("UPI", u) for u in _upi_ids(page)}
    for h in extract_indicators(page.text):
        kind = {"CRYPTO_WALLET": "CRYPTO_WALLET", "PHONE": "PHONE", "EMAIL": "EMAIL"}.get(h["indicator_type"])
        if kind:
            # Wallet addresses are case-sensitive, so keep them as shown.
            out.add((kind, h["raw_value"] if kind == "CRYPTO_WALLET" else h["normalized_value"]))
    for u in page.links:
        h, path = _host(u), urlsplit(u).path.strip("/")
        if h in ("t.me", "telegram.me") and path and not path.startswith("share"):
            out.add(("TELEGRAM", path.removeprefix("s/").split("/")[0].lower()))
        elif h == "wa.me" and path:
            out.add(("WHATSAPP", normalize_ioc("PHONE", path)))
        elif h == "chat.whatsapp.com" and path:
            out.add(("WHATSAPP", path))
        elif h == "api.whatsapp.com" and (ph := parse_qs(urlsplit(u).query).get("phone")):
            out.add(("WHATSAPP", normalize_ioc("PHONE", ph[0])))
    out |= {("TRACKER_ID", t) for t in page.trackers}
    here = {site_of(host), site_of(_host(page.final_url) or host)}
    out |= {("ASSET_SHA256", a.sha256) for a in page.assets if a.kind == "image" or site_of(_host(a.url)) in here}
    if page.favicon_sha256:
        out.add(("FAVICON_SHA256", page.favicon_sha256))
    for r in page.redirects:
        if (h := _host(r.url)) and site_of(h) != site_of(host):
            out.add(("REDIRECT_DOMAIN", site_of(h)))

    hosting, tls = intel.get("hosting") or {}, intel.get("tls") or {}
    if not generic(hosting.get("organisation"), hosting.get("network"), page.server_header):
        out |= {("IP", e["ip"]) for e in events if e.get("ip") and e["host"].lower().removeprefix("www.") == host}
    if tls.get("sha256") and not generic(tls.get("subject"), " ".join(tls.get("sans") or [])):
        out.add(("CERT_SHA256", tls["sha256"]))
    out |= {("NS", n) for n in (intel.get("dns") or {}).get("NS") or [] if not generic(n)}
    if registrar := (intel.get("rdap") or {}).get("registrar"):
        out.add(("REGISTRAR", str(registrar).lower()))

    # Fingerprints for near-duplicate pages; too-short pages would match each other by accident.
    words = re.findall(r"\w+", re.sub(r"\d+", "0", page.text.lower()))
    if len(words) >= 40:
        out.add(("TEXT_SIMHASH", simhash(_shingles(words, 3))))
    if len(page.tags) >= 40:
        out.add(("STRUCTURE_SIMHASH", simhash(_shingles(page.tags, 4))))
    return {(k, v[:300]) for k, v in out if v}


# (domain, kind, value, source) - source is a capture or complaint reference, so every link can be traced back.
Feature = tuple[str, str, str, str]


def build_clusters(features: Iterable[Feature]) -> list[dict[str, Any]]:
    cfg = config().get("clustering") or {}
    weights, limit = cfg.get("weights") or {}, int(cfg.get("max_domains", 25))
    holders: dict[tuple[str, str], dict[str, str]] = defaultdict(dict)
    prints: dict[str, dict[str, tuple[int, str]]] = defaultdict(dict)
    for dom, kind, value, source in features:
        if kind in SIMILAR:
            prints[kind][dom] = (int(value, 16), source)  # callers pass oldest first, so the latest page wins
        elif weights.get(kind):
            holders[(kind, value)].setdefault(dom, source)

    links: dict[tuple[str, str], dict[str, dict[str, Any]]] = defaultdict(dict)
    for (kind, value), doms in holders.items():
        if 2 <= len(doms) <= limit:
            for a, b in combinations(sorted(doms), 2):
                # One entry per kind: ten shared images are one observation about the kit, not ten.
                links[(a, b)].setdefault(kind, {"kind": kind, "value": value, "weight": weights[kind], "sources": [doms[a], doms[b]]})
    for kind, doms in prints.items():
        name = SIMILAR[kind]
        for a, b in combinations(sorted(doms), 2):
            dist = (doms[a][0] ^ doms[b][0]).bit_count()
            if dist <= int(cfg.get("max_simhash_distance", 5)) and weights.get(name):
                links[(a, b)][name] = {"kind": name, "value": f"{64 - dist}/64 bits equal", "weight": weights[name],
                                       "sources": [doms[a][1], doms[b][1]]}

    parent: dict[str, str] = {}

    def find(x: str) -> str:
        while parent.setdefault(x, x) != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    kept = []
    for (a, b), why in links.items():
        score = round(sum(w["weight"] for w in why.values()), 2)
        if score >= float(cfg.get("link_threshold", 3.0)):
            parent[find(a)] = find(b)
            kept.append({"a": a, "b": b, "score": score, "reasons": sorted(why.values(), key=lambda w: -w["weight"])})
    groups: dict[str, set[str]] = defaultdict(set)
    for link in kept:
        groups[find(link["a"])] |= {link["a"], link["b"]}
    out = []
    for members in groups.values():
        inside = sorted((l for l in kept if l["a"] in members), key=lambda l: -l["score"])
        shared: dict[tuple[str, str], set[str]] = defaultdict(set)
        for l in inside:
            for w in l["reasons"]:
                if w["kind"] not in SIMILAR.values():
                    shared[(w["kind"], w["value"])] |= {l["a"], l["b"]}
        out.append({
            "cluster_id": hashlib.sha256("|".join(sorted(members)).encode()).hexdigest()[:12],
            "domains": sorted(members), "links": inside[:200],
            "shared_traits": [{"kind": k, "value": v, "domains": sorted(d)}
                              for (k, v), d in sorted(shared.items(), key=lambda i: (-weights.get(i[0][0], 0), -len(i[1])))][:40],
        })
    return sorted(out, key=lambda c: -len(c["domains"]))


def changes_between(old: set[tuple[str, str]], new: set[tuple[str, str]]) -> list[tuple[str, str]]:
    """(change_type, summary) for traits worth alerting on when a site is captured again."""
    out = []
    for kind, label in (("UPI", "PAYMENT_IDENTIFIER"), ("CRYPTO_WALLET", "PAYMENT_IDENTIFIER"), ("IP", "IP"), ("NS", "NAMESERVER"),
                        ("CERT_SHA256", "CERTIFICATE"), ("REGISTRAR", "REGISTRAR")):
        was, now = ({v for k, v in s if k == kind} for s in (old, new))
        if was and now and was != now:
            out.append((f"{label}_CHANGED", f"{kind}: {', '.join(sorted(was))[:200]} -> {', '.join(sorted(now))[:200]}"))
    return out
