"""Passive page capture. Reads one job as JSON on stdin, writes one result as JSON on stdout, then the container dies.

Passive means: GET/HEAD only, no typing, clicking or submitting, no downloads, no WebSockets, no service workers,
no permissions granted, and CAPTCHA / login walls are recorded, never worked around (NC-4).
"""
from __future__ import annotations

import base64
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from urllib.parse import urlsplit

from playwright.sync_api import Error as PWError
from playwright.sync_api import TimeoutError as PWTimeout
from playwright.sync_api import sync_playwright

NAV_MS, SETTLE_MS = 25_000, 6_000
MAX_TEXT, MAX_HTML, MAX_ASSET, MAX_SHOT_PX = 200_000, 3_000_000, 2_000_000, 8000

EXTRACT_JS = r"""() => {
  const cut = (s, n) => String(s == null ? '' : s).slice(0, n);
  const field = e => ({type: cut(e.type || e.tagName, 30).toLowerCase(), name: cut(e.name || e.id, 80),
    hint: cut([e.placeholder, e.getAttribute('aria-label'), e.autocomplete].filter(Boolean).join(' '), 160)});
  const inputs = 'input,select,textarea';
  const urls = (sel, attr) => [...new Set([...document.querySelectorAll(sel)].map(e => cut(e[attr], 1000)).filter(Boolean))].slice(0, 400);
  const icon = document.querySelector('link[rel~="icon"]');
  return {
    title: cut(document.title, 500), lang: cut(document.documentElement.lang, 20),
    text: cut(document.body ? document.body.innerText : '', 200000),
    meta: Object.fromEntries([...document.querySelectorAll('meta[name],meta[property]')].slice(0, 60)
      .map(m => [cut(m.name || m.getAttribute('property'), 80), cut(m.content, 500)])),
    forms: [...document.forms].slice(0, 30).map(f => ({action: cut(f.getAttribute('action') ? f.action : '', 1000),
      method: cut(f.method, 10), fields: [...f.querySelectorAll(inputs)].slice(0, 60).map(field)})),
    loose_fields: [...document.querySelectorAll(inputs)].filter(e => !e.form).slice(0, 60).map(field),
    links: urls('a[href]', 'href'), scripts: urls('script[src]', 'src'), images: urls('img[src]', 'src'),
    iframes: urls('iframe[src]', 'src'), icon: icon ? cut(icon.href, 1000) : '/favicon.ico',
    tags: [...document.querySelectorAll('body *')].slice(0, 4000).map(e => e.tagName.toLowerCase()),
  };
}"""

ICON_JS = """async (u) => { try { const r = await fetch(u); if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/')) return null; const b = new Uint8Array(await r.arrayBuffer());
  if (!b.length || b.length > 300000) return null; let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); } catch (e) { return null; } }"""

TRACKERS = re.compile(r"\b(G-[A-Z0-9]{8,12}|UA-\d{5,10}-\d{1,3}|GTM-[A-Z0-9]{5,9}|AW-\d{8,12})\b|fbq\(\s*['\"]init['\"]\s*,\s*['\"](\d{10,18})")


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def classify(status: int | None, title: str, text: str, has_password: bool) -> str:
    low = f"{title}\n{text[:6000]}".lower()
    short = len(text) < 1500
    if short and re.search(r"captcha|verify you are human|checking your browser|just a moment|attention required", low):
        return "CAPTCHA_PROTECTED"
    if re.search(r"not available in your (country|region)|geo.?(blocked|restricted)", low) or status == 451:
        return "GEO_BLOCKED"
    if short and re.search(r"account (has been )?suspended|site (is )?suspended", low):
        return "ACCOUNT_SUSPENDED"
    if short and re.search(r"domain (is |may be |has )?(for sale|expired|parked)|buy this domain", low):
        return "DOMAIN_EXPIRED"
    if short and re.search(r"this (account|profile) is private", low):
        return "PRIVATE_PROFILE"
    if status in (401, 403):
        return "ACCESS_DENIED"
    if status and status >= 400:
        return "PAGE_UNAVAILABLE"
    if has_password and len(text) < 600:
        return "LOGIN_REQUIRED"
    return "CAPTURED"


def error_status(msg: str) -> str:
    if "NAME_NOT_RESOLVED" in msg:
        return "DNS_FAILURE"
    if "TIMED_OUT" in msg or "Timeout" in msg:
        return "TIMEOUT"
    if "Download is starting" in msg or "ERR_ABORTED" in msg:
        return "DOWNLOAD_ONLY"
    return "CONNECTION_FAILED"


def read_qr(png: bytes) -> list[str]:
    import cv2
    import numpy as np

    img = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        return []
    found: set[str] = set()
    for detector in (cv2.QRCodeDetectorAruco(), cv2.QRCodeDetector()):  # each reads codes the other misses
        ok, vals, _, _ = detector.detectAndDecodeMulti(img)
        found |= {v[:2000] for v in vals if v} if ok else set()
    return sorted(found)


def capture(job: dict) -> dict:
    url, mobile = job["url"], job.get("device") == "mobile"
    out: dict = {"schema": 1, "requested_url": url, "started_at": now(), "device": "mobile" if mobile else "desktop",
                 "navigations": [], "blocked": [], "downloads": [], "popups": [], "assets": [], "errors": []}
    args = ["--force-webrtc-ip-handling-policy=disable_non_proxied_udp", "--disable-background-networking"]
    launch: dict = {"headless": True, "args": args, "chromium_sandbox": bool(job.get("chromium_sandbox", True))}
    if job.get("proxy"):
        phost = urlsplit(job["proxy"]).hostname
        # The browser itself never resolves names: only the proxy does.
        args.append(f"--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE {phost}")
        launch["proxy"] = {"server": job["proxy"]}

    with sync_playwright() as p:
        browser = p.chromium.launch(**launch)
        view = {"width": 390, "height": 844} if mobile else {"width": 1366, "height": 900}
        extra = {"is_mobile": True, "has_touch": True, "user_agent": p.devices["Pixel 5"]["user_agent"]} if mobile else {}
        ctx = browser.new_context(viewport=view, locale="en-IN", timezone_id="Asia/Kolkata", accept_downloads=False,
                                  service_workers="block", ignore_https_errors=True, **extra)
        out["browser_version"] = browser.version

        def gate(route, req):
            if req.method not in ("GET", "HEAD"):
                if len(out["blocked"]) < 100:  # destination only; the body is deliberately not stored
                    out["blocked"].append({"method": req.method, "url": req.url[:500]})
                return route.abort()
            route.continue_()

        ctx.route("**/*", gate)
        # A routed socket never reaches the server unless we connect it. Do not call ws.close() here: it deadlocks the sync API.
        ctx.route_web_socket(re.compile(".*"), lambda ws: out["blocked"].append({"method": "WEBSOCKET", "url": ws.url[:500]})
                             if len(out["blocked"]) < 100 else None)
        page = ctx.new_page()
        responses: list = []
        page.on("response", lambda r: responses.append(r) if len(responses) < 400 else None)
        page.on("dialog", lambda d: d.dismiss())
        page.on("download", lambda d: (out["downloads"].append({"url": d.url[:1000], "name": d.suggested_filename[:200]}), d.cancel())[1])
        page.on("popup", lambda pg: (out["popups"].append(pg.url[:500]), pg.close())[1])
        page.on("framenavigated", lambda f: out["navigations"].append(f.url[:1000])
                if f == page.main_frame and f.url.startswith("http") and len(out["navigations"]) < 30 else None)

        resp = None
        tries = [url] + (["http://" + url[8:]] if url.startswith("https://") else [])
        for attempt in tries:
            try:
                resp = page.goto(attempt, wait_until="domcontentloaded", timeout=NAV_MS)
                out["loaded_url"] = attempt
                break
            except PWError as exc:
                out["errors"].append({"url": attempt, "error": str(exc).split("\n")[0][:300]})
                if isinstance(exc, PWTimeout) or out["downloads"]:
                    break
        if resp is None:
            page.wait_for_timeout(300)  # let a pending download event arrive
            out["status"] = "DOWNLOAD_ONLY" if out["downloads"] else error_status(out["errors"][0]["error"] if out["errors"] else "")
            out["finished_at"] = now()
            browser.close()
            return out

        try:
            page.wait_for_load_state("networkidle", timeout=SETTLE_MS)
        except PWTimeout:
            pass

        d = page.evaluate(EXTRACT_JS)
        html = page.content()[:MAX_HTML]
        shot = page.screenshot(full_page=True, animations="disabled", timeout=15_000,
                               clip={"x": 0, "y": 0, "width": view["width"],
                                     "height": min(MAX_SHOT_PX, max(view["height"], int(page.evaluate("document.documentElement.scrollHeight") or 0)))})
        # The last main-frame document response is the page actually shown (JS/meta redirects included).
        docs = [r for r in responses if r.request.is_navigation_request() and r.frame == page.main_frame]
        last = next((r for r in reversed(docs) if not 300 <= r.status < 400), resp)
        out["redirects"] = [{"url": r.url[:1000], "status": r.status} for r in docs][:30]
        out["http_status"], out["final_url"] = last.status, page.url[:2000]
        out["server_header"] = (last.headers.get("server") or "")[:200]

        icon = page.evaluate(ICON_JS, d.pop("icon"))
        out["favicon_sha256"] = hashlib.sha256(base64.b64decode(icon)).hexdigest() if icon else None
        for r in responses:
            if len(out["assets"]) >= 60:
                break
            if r.request.resource_type in ("image", "script") and r.status == 200 and r.url.startswith("http"):
                try:
                    body = r.body()
                except PWError:
                    continue
                if 1500 < len(body) <= MAX_ASSET:
                    out["assets"].append({"kind": r.request.resource_type, "url": r.url[:500], "sha256": hashlib.sha256(body).hexdigest()})
        browser.close()

    out.update(d)
    out["trackers"] = sorted({a or b for a, b in TRACKERS.findall(html)})[:30]
    out["upi_links"] = sorted(set(re.findall(r"upi://pay\?[^\s\"'<>]{5,500}", html.replace("&amp;", "&"))))[:30]
    try:
        out["qr_payloads"] = read_qr(shot)
    except Exception as exc:
        out["qr_payloads"] = []
        out["errors"].append({"url": "", "error": f"QR_READ: {type(exc).__name__}"})
    fields = [f for form in d["forms"] for f in form["fields"]] + d["loose_fields"]
    out["status"] = classify(out["http_status"], d["title"], d["text"], any(f["type"] == "password" for f in fields))
    out["html_b64"] = base64.b64encode(html.encode("utf-8", "replace")).decode()
    out["screenshot_b64"] = base64.b64encode(shot).decode()
    out["finished_at"] = now()
    return out


if __name__ == "__main__":
    job = json.loads(sys.stdin.read())
    try:
        result = capture(job)
    except Exception as exc:  # crash of the page or browser is itself a recordable outcome
        # Browser start-up failures bury the cause in "[err]" log lines after a very long command line.
        why = " | ".join(l.split("[err]", 1)[1].strip() for l in str(exc).splitlines() if "[err]" in l) or str(exc)
        result = {"schema": 1, "status": "SANDBOX_ERROR", "requested_url": job.get("url"), "finished_at": now(),
                  "errors": [{"url": "", "error": f"{type(exc).__name__}: {why[:900]}"}]}
    sys.stdout.write(json.dumps(result))
