"""Launches one disposable, isolated container set per suspicious site and collects what it saw.

  browser container --(internal network, no route out)--> proxy container --(public addresses only)--> site

The browser is discarded after one page. It gets no host mounts, no secrets and no capabilities; its only output is
JSON on stdout, which this module treats as hostile input. If no container runtime is ready, nothing is opened:
there is deliberately no fallback to fetching the page from the API host.
"""
from __future__ import annotations

import base64
import json
import os
import re
import shutil
import subprocess
import threading
import time
from pathlib import Path
from typing import Any
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field

from app.core.config import ROOT_DIR, ZONE_MODE

IMAGE = os.getenv("CAPTURE_IMAGE", "tnciip-capture:1")
SECCOMP = ROOT_DIR / "services" / "capture-worker" / "seccomp_profile.json"
EGRESS_NET = "tnciip-capture-egress"
BROWSER_TIMEOUT = 100
MAX_OUTPUT = 48 * 1024 * 1024
MAX_SCREENSHOT = 24 * 1024 * 1024
_slots = threading.Semaphore(int(os.getenv("CAPTURE_MAX_PARALLEL", "2")))

# Applied to every container. The browser and proxy differ only in network and memory.
HARDENING = ["--read-only", "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=512m", "--cap-drop", "ALL",
             "--security-opt", "no-new-privileges", "--pids-limit", "300", "--cpus", "1.5", "--pull", "never"]

FINAL_STATUSES = {
    "CAPTURED", "LOGIN_REQUIRED", "PRIVATE_PROFILE", "CAPTCHA_PROTECTED", "ACCESS_DENIED", "GEO_BLOCKED", "ACCOUNT_SUSPENDED",
    "DOMAIN_EXPIRED", "PAGE_UNAVAILABLE", "DOWNLOAD_ONLY", "TIMEOUT", "DNS_FAILURE", "CONNECTION_FAILED",
    "BLOCKED_PRIVATE_TARGET", "SANDBOX_ERROR",
}


class SandboxError(RuntimeError):
    pass


def _runtime() -> str | None:
    wanted = os.getenv("CAPTURE_RUNTIME")
    return next((p for p in map(shutil.which, [wanted] if wanted else ["docker", "podman"]) if p), None)


def readiness() -> dict[str, Any]:
    """Whether a site can be opened right now, and if not, exactly why."""
    def no(reason: str, fix: str) -> dict[str, Any]:
        return {"ready": False, "reason": reason, "fix": fix}

    if ZONE_MODE == "P2_OFFLINE":
        return no("ZONE_FORBIDS_EGRESS", "Site capture never runs in the offline investigation zone.")
    if os.getenv("CAPTURE_SANDBOX_ENABLED", "false").lower() not in ("1", "true", "yes"):
        return no("CAPTURE_DISABLED", "Set CAPTURE_SANDBOX_ENABLED=true once passive capture is authorised (OD-03).")
    rt = _runtime()
    if not rt:
        return no("NO_CONTAINER_RUNTIME", "Install Docker or Podman on this machine.")
    try:
        ok = subprocess.run([rt, "image", "inspect", IMAGE], capture_output=True, timeout=8).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return no("RUNTIME_NOT_RESPONDING", f"Start {Path(rt).name} and try again.")
    if not ok:
        return no("IMAGE_NOT_BUILT", f"Run: {Path(rt).name} build -t {IMAGE} services/capture-worker")
    return {"ready": True, "runtime": Path(rt).name, "image": IMAGE}


def _run(cmd: list[str], timeout: int = 25) -> str:
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        raise SandboxError(f"{cmd[1]} timed out") from exc
    if r.returncode:
        raise SandboxError(f"{cmd[1]} failed: {r.stderr.strip()[-300:]}")
    return r.stdout


def _run_capped(cmd: list[str], stdin: bytes, timeout: int) -> bytes:
    """Run with a hard cap on both time and output size; the output comes from an untrusted container."""
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    timer = threading.Timer(timeout, proc.kill)
    timer.start()
    try:
        try:
            proc.stdin.write(stdin)
            proc.stdin.close()
        except BrokenPipeError:
            pass
        data = proc.stdout.read(MAX_OUTPUT + 1)
    finally:
        timer.cancel()
        proc.kill()
        proc.stdout.close()
        proc.wait()
    if len(data) > MAX_OUTPUT:
        raise SandboxError("OUTPUT_TOO_LARGE")
    return data


def browser_command(rt: str, name: str, network: str) -> list[str]:
    cmd = [rt, "run", "--rm", "-i", "--name", name, "--network", network, *HARDENING, "--memory", "1536m", "--shm-size", "256m",
           "--security-opt", f"seccomp={SECCOMP}", "--log-driver", "none"]
    if os.getenv("CAPTURE_OCI_RUNTIME"):  # e.g. runsc (gVisor) for a second kernel boundary
        cmd += ["--runtime", os.environ["CAPTURE_OCI_RUNTIME"]]
    return [*cmd, IMAGE, "browser.py"]


def open_site(url: str, host: str, device: str = "desktop") -> dict[str, Any]:
    """Open one URL in a fresh sandbox. Returns {browser, proxy_log, intel}; always removes what it created."""
    state = readiness()
    if not state["ready"]:
        raise SandboxError(state["reason"])
    rt = _runtime()
    tag = uuid4().hex[:12]
    net, proxy, browser, intel = (f"tnciip-cap-{k}-{tag}" for k in ("net", "proxy", "browser", "intel"))
    with _slots:
        try:
            if subprocess.run([rt, "network", "inspect", EGRESS_NET], capture_output=True, timeout=15).returncode:
                try:
                    _run([rt, "network", "create", EGRESS_NET])
                except SandboxError as exc:  # another capture may have created it first
                    if "exists" not in str(exc):
                        raise
            _run([rt, "network", "create", "--internal", net])
            _run([rt, "run", "-d", "--name", proxy, "--network", EGRESS_NET, *HARDENING, "--memory", "256m", IMAGE, "proxy.py"])
            _run([rt, "network", "connect", net, proxy])
            for _ in range(20):
                if '"READY"' in _run([rt, "logs", proxy]):
                    break
                time.sleep(0.25)
            else:
                raise SandboxError("PROXY_NOT_READY")
            job = {"url": url, "device": device, "proxy": f"http://{proxy}:3128",
                   "chromium_sandbox": os.getenv("CAPTURE_CHROMIUM_SANDBOX", "true").lower() != "false"}
            raw = _run_capped(browser_command(rt, browser, net), json.dumps(job).encode(), BROWSER_TIMEOUT)
            log = _run([rt, "logs", proxy])
            try:
                found = json.loads(_run([rt, "run", "--rm", "--name", intel, "--network", EGRESS_NET, *HARDENING,
                                         "--memory", "256m", IMAGE, "intel.py", host], 60))
            except (SandboxError, ValueError) as exc:
                found = {"error": str(exc)[:200]}
        except (OSError, subprocess.TimeoutExpired) as exc:
            raise SandboxError(f"RUNTIME: {type(exc).__name__}") from exc
        finally:
            for cmd in ([rt, "rm", "-f", browser, proxy, intel], [rt, "network", "rm", net]):
                try:
                    subprocess.run(cmd, capture_output=True, timeout=30)
                except (OSError, subprocess.TimeoutExpired):
                    pass
    if not raw:
        raise SandboxError("BROWSER_PRODUCED_NO_OUTPUT (crashed or exceeded the time limit)")
    return {"browser": raw, "proxy_log": log, "intel": found, "sandbox": {
        "runtime": state["runtime"], "image": IMAGE, "oci_runtime": os.getenv("CAPTURE_OCI_RUNTIME") or "default",
        "chromium_sandbox": job["chromium_sandbox"], "capture_tag": tag}}


# --- Reading the result. Everything below assumes the browser container may have been taken over by the page. ---

class _Loose(BaseModel):
    model_config = ConfigDict(extra="ignore")


class PageField(_Loose):
    type: str = Field("", max_length=30)
    name: str = Field("", max_length=80)
    hint: str = Field("", max_length=400)


class PageForm(_Loose):
    action: str = Field("", max_length=1000)
    method: str = Field("", max_length=10)
    fields: list[PageField] = Field([], max_length=60)


class Hop(_Loose):
    url: str = Field("", max_length=1000)
    status: int = 0


class Asset(_Loose):
    kind: str = Field("", max_length=20)
    url: str = Field("", max_length=500)
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")



class PageResult(_Loose):
    status: str = Field(max_length=40)
    requested_url: str = Field("", max_length=4000)
    loaded_url: str = Field("", max_length=4000)
    final_url: str = Field("", max_length=2000)
    http_status: int | None = None
    started_at: str = Field("", max_length=40)
    finished_at: str = Field("", max_length=40)
    device: str = Field("desktop", max_length=10)
    browser_version: str = Field("", max_length=40)
    server_header: str = Field("", max_length=200)
    title: str = Field("", max_length=500)
    lang: str = Field("", max_length=20)
    text: str = Field("", max_length=200_000)
    meta: dict[str, str] = Field({}, max_length=60)
    forms: list[PageForm] = Field([], max_length=30)
    loose_fields: list[PageField] = Field([], max_length=60)
    links: list[str] = Field([], max_length=400)
    scripts: list[str] = Field([], max_length=400)
    images: list[str] = Field([], max_length=400)
    iframes: list[str] = Field([], max_length=400)
    tags: list[str] = Field([], max_length=4000)
    redirects: list[Hop] = Field([], max_length=30)
    navigations: list[str] = Field([], max_length=30)
    blocked: list[dict[str, str]] = Field([], max_length=2000)
    downloads: list[dict[str, str]] = Field([], max_length=50)
    popups: list[str] = Field([], max_length=100)
    assets: list[Asset] = Field([], max_length=60)
    trackers: list[str] = Field([], max_length=30)
    upi_links: list[str] = Field([], max_length=30)
    qr_payloads: list[str] = Field([], max_length=50)
    favicon_sha256: str | None = Field(None, pattern=r"^[0-9a-f]{64}$")
    errors: list[dict[str, str]] = Field([], max_length=20)


def parse_result(raw: bytes) -> tuple[PageResult, bytes | None, bytes | None]:
    """(facts, screenshot PNG, page HTML). Raises SandboxError on anything malformed."""
    try:
        doc = json.loads(raw)
        shot = base64.b64decode(doc.pop("screenshot_b64", "") or "", validate=True) or None
        html = base64.b64decode(doc.pop("html_b64", "") or "", validate=True) or None
        page = PageResult.model_validate(doc)
    except (ValueError, TypeError, AttributeError, RecursionError) as exc:
        raise SandboxError(f"MALFORMED_RESULT: {type(exc).__name__}") from exc
    if page.status not in FINAL_STATUSES:
        raise SandboxError("MALFORMED_RESULT: unknown status")
    if shot and (not shot.startswith(b"\x89PNG\r\n\x1a\n") or len(shot) > MAX_SCREENSHOT):
        raise SandboxError("MALFORMED_RESULT: screenshot is not an acceptable PNG")
    return page, shot, html


def parse_proxy_log(log: str) -> list[dict[str, Any]]:
    events = []
    for line in log.splitlines()[:3000]:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if isinstance(e, dict) and e.get("host"):
            events.append({k: e.get(k) for k in ("host", "port", "action", "ip", "reason") if e.get(k) is not None})
    return events


def refine_status(status: str, host: str, events: list[dict[str, Any]]) -> str:
    """The proxy knows why a connection failed; the browser only sees a closed tunnel."""
    if status not in ("CONNECTION_FAILED", "PAGE_UNAVAILABLE", "ACCESS_DENIED"):
        return status
    mine = [e for e in events if e["host"].lower() == host.lower()]
    if any(e["action"] == "ALLOW" for e in mine):
        return status
    reasons = {e.get("reason") for e in mine}
    for reason, mapped in (("NON_PUBLIC_ADDRESS", "BLOCKED_PRIVATE_TARGET"), ("DNS_FAILURE", "DNS_FAILURE"), ("TIMEOUT", "TIMEOUT")):
        if reason in reasons:
            return mapped
    return "CONNECTION_FAILED" if reasons else status


def reported_urls(raw_values: list[str], fqdn: str) -> list[str]:
    """Full URLs exactly as complainants reported them (paths kept: scam pages rarely live at '/'), then the home page."""
    from app.modules.patrol.services import _undefang
    from urllib.parse import urlsplit

    out = []
    for raw in raw_values:
        u = _undefang(raw.strip())
        u = re.sub(r"^(https?):", lambda m: m.group(1).lower() + ":", u, flags=re.I)
        try:
            host = (urlsplit(u).hostname or "").removeprefix("www.")
        except ValueError:
            continue
        if u.startswith(("http://", "https://")) and host == fqdn:
            out.append(u)
    return list(dict.fromkeys([*out, f"https://{fqdn}/"]))
