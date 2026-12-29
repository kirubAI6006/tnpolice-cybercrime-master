"""Egress guard: the browser container's only way out.

Resolves the name itself, refuses any non-public address, then connects to that exact IP, so DNS rebinding and
redirects to internal hosts are stopped here whatever the page does. One JSON log line per connection on stdout.
"""
from __future__ import annotations

import asyncio
import json
import sys
from urllib.parse import urlsplit

import netguard

PORTS = {80, 443}
MAX_BYTES = 60 * 1024 * 1024  # total per capture
MAX_EVENTS = 2000
IDLE = 30
_state = {"bytes": 0, "events": 0}


def log(**kw) -> None:
    _state["events"] += 1
    if _state["events"] <= MAX_EVENTS:
        sys.stdout.write(json.dumps(kw) + "\n")
        sys.stdout.flush()


async def _pipe(src: asyncio.StreamReader, dst: asyncio.StreamWriter) -> None:
    try:
        while True:
            chunk = await asyncio.wait_for(src.read(65536), IDLE)
            if not chunk:
                break
            _state["bytes"] += len(chunk)
            if _state["bytes"] > MAX_BYTES:
                break
            dst.write(chunk)
            await dst.drain()
    except (OSError, asyncio.TimeoutError):
        pass
    finally:
        dst.close()


async def _refuse(w: asyncio.StreamWriter, code: int, reason: str) -> None:
    w.write(f"HTTP/1.1 {code} Blocked\r\nX-Capture-Proxy: {reason}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".encode())
    try:
        await w.drain()
    except OSError:
        pass
    w.close()


async def handle(r: asyncio.StreamReader, w: asyncio.StreamWriter) -> None:
    host, port = "", 0
    try:
        head = await asyncio.wait_for(r.readuntil(b"\r\n\r\n"), IDLE)
        lines = head.decode("latin-1").split("\r\n")
        method, target, _ = lines[0].split(" ", 2)
        if method == "CONNECT":
            u = urlsplit("//" + target)
            host, port = u.hostname or "", u.port or 443
        else:
            u = urlsplit(target)
            host, port = u.hostname or "", u.port or 80
            if method not in ("GET", "HEAD") or u.scheme != "http":
                log(host=host, port=port, action="BLOCK", reason="METHOD")
                return await _refuse(w, 405, "METHOD")
        if port not in PORTS:
            log(host=host, port=port, action="BLOCK", reason="PORT")
            return await _refuse(w, 403, "PORT")
        ips = await asyncio.get_running_loop().run_in_executor(None, netguard.resolve_public, host, port)
        up_r, up_w = await asyncio.wait_for(asyncio.open_connection(ips[0], port), 12)
    except PermissionError:
        log(host=host, port=port, action="BLOCK", reason="NON_PUBLIC_ADDRESS")
        return await _refuse(w, 403, "NON_PUBLIC_ADDRESS")
    except (asyncio.TimeoutError, TimeoutError):
        log(host=host, port=port, action="FAIL", reason="TIMEOUT")
        return await _refuse(w, 504, "TIMEOUT")
    except (ValueError, UnicodeError, asyncio.IncompleteReadError, asyncio.LimitOverrunError):
        return await _refuse(w, 400, "BAD_REQUEST")
    except OSError as exc:  # includes socket.gaierror
        reason = "DNS_FAILURE" if type(exc).__name__ == "gaierror" else "CONNECT_FAILED"
        log(host=host, port=port, action="FAIL", reason=reason)
        return await _refuse(w, 502, reason)

    log(host=host, port=port, action="ALLOW", ip=ips[0])
    if method == "CONNECT":
        w.write(b"HTTP/1.1 200 Connection established\r\n\r\n")
        await w.drain()
    else:
        path = (u.path or "/") + (f"?{u.query}" if u.query else "")
        keep = [h for h in lines[1:] if h and h.split(":", 1)[0].lower() not in ("proxy-connection", "connection", "proxy-authorization")]
        up_w.write(("\r\n".join([f"{method} {path} HTTP/1.1", *keep, "Connection: close"]) + "\r\n\r\n").encode("latin-1"))
        await up_w.drain()
    await asyncio.gather(_pipe(r, up_w), _pipe(up_r, w))


async def main(bind: str = "0.0.0.0", port: int = 3128) -> None:
    server = await asyncio.start_server(handle, bind, port)
    log(action="READY")
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
