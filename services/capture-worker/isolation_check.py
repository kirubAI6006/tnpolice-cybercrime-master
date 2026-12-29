"""Real-container check of the capture sandbox, for CI or a new Zone A machine. Opens example.com only.

Run from the repo root after building the image:  CAPTURE_SANDBOX_ENABLED=true python services/capture-worker/isolation_check.py
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "services" / "api"))

from app.modules.patrol import sandbox  # noqa: E402

failures: list[str] = []


def check(name: str, ok: bool, detail: object = "") -> None:
    print(("PASS " if ok else "FAIL ") + name, "" if ok else f"-> {detail}", flush=True)
    if not ok:
        failures.append(name)


PROBE = """
import os, socket
def reach(ip, port):
    try: socket.create_connection((ip, port), 4).close(); return True
    except OSError: return False
def write(p):
    try: open(p, "w").close(); return True
    except OSError: return False
caps = next(l.split()[1] for l in open("/proc/self/status") if l.startswith("CapEff"))
def chroot():
    try: os.chroot("/tmp"); return True
    except OSError: return False
print(os.getuid() != 0, not write("/worker/x"), write("/tmp/x"), int(caps, 16) == 0,
      not reach("1.1.1.1", 443), not reach("169.254.169.254", 80), not chroot())
"""


def main() -> int:
    state = sandbox.readiness()
    check("sandbox is ready", state["ready"], state)
    if not state["ready"]:
        return 1
    rt = sandbox._runtime()

    net = "tnciip-isolation-check"
    subprocess.run([rt, "network", "create", "--internal", net], check=True, capture_output=True)
    try:
        cmd = sandbox.browser_command(rt, "tnciip-isolation-probe", net)[:-1]
        r = subprocess.run([*cmd, "-c", PROBE], capture_output=True, text=True, timeout=60)
    finally:
        subprocess.run([rt, "network", "rm", net], capture_output=True)
    got = r.stdout.split()
    names = ["runs as non-root", "image is read-only", "scratch space works", "has no capabilities",
             "cannot reach the internet directly", "cannot reach the metadata address",
             "cannot chroot by itself"]
    check("probe ran", len(got) == len(names), r.stderr[-500:])
    for name, val in zip(names, got):
        check(f"browser container {name}", val == "True")

    out = sandbox.open_site("https://example.com/", "example.com")
    page, shot, _ = sandbox.parse_result(out["browser"])
    check("harmless site is captured", page.status == "CAPTURED" and "Example Domain" in page.title, (page.status, page.errors))
    check("screenshot was taken", bool(shot))
    check("traffic went through the proxy", any(e["action"] == "ALLOW" for e in sandbox.parse_proxy_log(out["proxy_log"])))
    check("browser's own sandbox was on", page.status == "CAPTURED" and out["sandbox"]["chromium_sandbox"])
    check("domain details were collected", bool((out["intel"].get("dns") or {}).get("A")), out["intel"])

    out = sandbox.open_site("http://169.254.169.254/", "169.254.169.254")
    page, _, _ = sandbox.parse_result(out["browser"])
    status = sandbox.refine_status(page.status, "169.254.169.254", sandbox.parse_proxy_log(out["proxy_log"]))
    check("internal address is refused", status == "BLOCKED_PRIVATE_TARGET", (page.status, status))

    left = subprocess.run([rt, "ps", "-aq", "--filter", "name=tnciip-cap-"], capture_output=True, text=True).stdout
    nets = subprocess.run([rt, "network", "ls", "-q", "--filter", "name=tnciip-cap-"], capture_output=True, text=True).stdout
    check("nothing is left behind", not left.strip() and not nets.strip(), left + nets)
    print(f"\n{len(failures)} failure(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
