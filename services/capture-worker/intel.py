"""Domain intelligence: DNS, TLS certificate, and registry RDAP (domain + hosting network). Usage: intel.py <host>

RDAP goes straight to the registry named by IANA's bootstrap file; no commercial lookup service is contacted.
Every section fails on its own and says why - nothing is guessed.
"""
from __future__ import annotations

import hashlib
import ipaddress
import json
import socket
import ssl
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

import dns.resolver
from cryptography import x509

import netguard

SECOND_LEVEL = {"co", "com", "org", "net", "gov", "nic", "ac", "edu", "res", "gen", "firm", "ind"}


def registrable(host: str) -> str:
    p = host.lower().rstrip(".").split(".")
    n = 3 if len(p) >= 3 and len(p[-1]) == 2 and p[-2] in SECOND_LEVEL else 2
    return ".".join(p[-n:])


def dns_records(host: str) -> dict:
    out: dict = {}
    res = dns.resolver.Resolver()
    res.lifetime = 6
    for name, rtype in ((host, "A"), (host, "AAAA"), (registrable(host), "NS"), (registrable(host), "MX")):
        try:
            out[rtype] = sorted(r.to_text().rstrip(".").lower() for r in res.resolve(name, rtype))[:20]
        except Exception as exc:
            out[rtype] = []
            out.setdefault("errors", {})[rtype] = type(exc).__name__
    return out


def certificate(host: str) -> dict:
    ip = netguard.resolve_public(host, 443)[0]
    trusted, why = True, None
    try:
        with socket.create_connection((ip, 443), 8) as s, ssl.create_default_context().wrap_socket(s, server_hostname=host):
            pass
    except ssl.SSLCertVerificationError as exc:
        trusted, why = False, exc.verify_message
    ctx = ssl.create_default_context()
    ctx.check_hostname, ctx.verify_mode = False, ssl.CERT_NONE
    with socket.create_connection((ip, 443), 8) as s, ctx.wrap_socket(s, server_hostname=host) as t:
        der = t.getpeercert(binary_form=True)
    c = x509.load_der_x509_certificate(der)
    try:
        sans = c.extensions.get_extension_for_class(x509.SubjectAlternativeName).value.get_values_for_type(x509.DNSName)
    except x509.ExtensionNotFound:
        sans = []
    return {
        "sha256": hashlib.sha256(der).hexdigest(), "issuer": c.issuer.rfc4514_string()[:300],
        "subject": c.subject.rfc4514_string()[:300], "not_before": c.not_valid_before_utc.isoformat(),
        "not_after": c.not_valid_after_utc.isoformat(), "sans": sans[:100], "trusted": trusted, "trust_error": why,
    }


def _get(url: str) -> dict:
    u = urlsplit(url)
    if u.scheme != "https":
        raise ValueError("RDAP_NOT_HTTPS")
    netguard.resolve_public(u.hostname, 443)
    req = urllib.request.Request(url, headers={"Accept": "application/rdap+json, application/json"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read(3_000_000))


def _entity(entities: list, role: str) -> tuple[str | None, str | None]:
    """(name, email) of the first entity holding a role, searching nested entities as registries do for abuse."""
    for e in entities or []:
        if role in (e.get("roles") or []):
            card = {i[0]: i[3] for i in (e.get("vcardArray") or [None, []])[1] if len(i) > 3}
            return card.get("fn") or e.get("handle"), card.get("email")
        hit = _entity(e.get("entities"), role)
        if any(hit):
            return hit
    return None, None


def rdap_domain(host: str) -> dict:
    name = registrable(host)
    tld = name.rsplit(".", 1)[-1]
    base = next((u[0] for t, u in _get("https://data.iana.org/rdap/dns.json")["services"] if tld in t), None)
    if not base:
        raise LookupError("REGISTRY_HAS_NO_RDAP")
    d = _get(f"{base.rstrip('/')}/domain/{name}")
    ev = {e.get("eventAction"): e.get("eventDate") for e in d.get("events") or []}
    return {
        "domain": name, "registrar": _entity(d.get("entities"), "registrar")[0],
        "abuse_email": _entity(d.get("entities"), "abuse")[1], "created": ev.get("registration"),
        "expires": ev.get("expiration"), "status": d.get("status") or [],
        "registrant": _entity(d.get("entities"), "registrant")[0], "source": base,
    }


def rdap_network(ip: str) -> dict:
    addr = ipaddress.ip_address(ip)
    boot = _get(f"https://data.iana.org/rdap/ipv{addr.version}.json")["services"]
    base = next((u[0] for nets, u in boot if any(addr in ipaddress.ip_network(n) for n in nets)), None)
    if not base:
        raise LookupError("NO_RIR_FOR_ADDRESS")
    d = _get(f"{base.rstrip('/')}/ip/{ip}")
    return {
        "ip": ip, "network": d.get("name"), "country": d.get("country"),
        "organisation": _entity(d.get("entities"), "registrant")[0],
        "abuse_email": _entity(d.get("entities"), "abuse")[1], "source": base,
    }


def collect(host: str) -> dict:
    def safe(fn, *a):
        try:
            return fn(*a)
        except Exception as exc:
            return {"error": f"{type(exc).__name__}: {str(exc)[:160]}"}

    def net():
        return rdap_network(netguard.resolve_public(host, 443)[0])

    with ThreadPoolExecutor(4) as ex:
        jobs = {"dns": ex.submit(safe, dns_records, host), "tls": ex.submit(safe, certificate, host),
                "rdap": ex.submit(safe, rdap_domain, host), "hosting": ex.submit(safe, net)}
        return {k: j.result() for k, j in jobs.items()}


if __name__ == "__main__":
    print(json.dumps(collect(sys.argv[1])))
