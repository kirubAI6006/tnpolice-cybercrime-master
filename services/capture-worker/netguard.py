"""Public-address check shared by the proxy and intel roles."""
from __future__ import annotations

import ipaddress
import socket

# Transition ranges that Python calls "global" but which can embed a private IPv4 address.
_TUNNELS = [ipaddress.ip_network(n) for n in ("64:ff9b::/96", "64:ff9b:1::/48", "2002::/16", "2001::/32")]


def is_public(addr: str) -> bool:
    ip = ipaddress.ip_address(addr.split("%")[0])
    if ip.version == 6:
        if ip.ipv4_mapped:
            ip = ip.ipv4_mapped
        elif any(ip in n for n in _TUNNELS):
            return False
    return ip.is_global and not ip.is_multicast


def resolve_public(host: str, port: int) -> list[str]:
    """Resolve once; refuse if ANY answer is non-public. Callers connect to the returned IP (no re-resolve)."""
    infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    ips = list(dict.fromkeys(i[4][0] for i in infos))
    if not ips or not all(is_public(ip) for ip in ips):
        raise PermissionError("NON_PUBLIC_ADDRESS")
    return sorted(ips, key=lambda a: ":" in a)  # IPv4 first: container networks often lack IPv6
