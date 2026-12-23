"""SH-PROFILE: Fail-closed deployment profile loader (CENTRAL | STATION_OFFLINE | MOBILE | UNIFIED_LOCAL)."""
from __future__ import annotations

import os
from dataclasses import dataclass

VALID_PROFILES = ("CENTRAL", "STATION_OFFLINE", "MOBILE", "UNIFIED_LOCAL")


@dataclass(frozen=True)
class ProfileConfig:
    name: str
    load_shared: bool
    load_ref: bool
    load_m1_patrol: bool
    load_m2_investigation: bool
    load_m3_honeypot: bool
    load_m4_central: bool
    load_m4_station_case: bool
    load_mobile_mb: bool


PROFILE_MATRIX: dict[str, ProfileConfig] = {
    "CENTRAL": ProfileConfig(
        name="CENTRAL",
        load_shared=True,
        load_ref=True,
        load_m1_patrol=True,
        load_m2_investigation=False,  # R5: M2 NEVER loads on CENTRAL
        load_m3_honeypot=True,        # Flag M3_REAL_ENGAGEMENT defaults OFF
        load_m4_central=True,
        load_m4_station_case=False,
        load_mobile_mb=True,          # Central hosts API for MOBILE companion
    ),
    "STATION_OFFLINE": ProfileConfig(
        name="STATION_OFFLINE",
        load_shared=True,
        load_ref=True,                # Read-only lookup subset
        load_m1_patrol=False,         # R5: No internet-facing M1
        load_m2_investigation=True,   # Air-gapped station M2
        load_m3_honeypot=False,       # R5: M3 connectors NEVER load on STATION_OFFLINE
        load_m4_central=False,
        load_m4_station_case=True,    # Local case-view subset only
        load_mobile_mb=False,
    ),
    "MOBILE": ProfileConfig(
        name="MOBILE",
        load_shared=True,
        load_ref=False,
        load_m1_patrol=False,
        load_m2_investigation=False,  # R9: Zero M2 access on mobile
        load_m3_honeypot=False,
        load_m4_central=False,
        load_m4_station_case=False,   # R9: Zero M4 case screens on mobile
        load_mobile_mb=True,
    ),
    "UNIFIED_LOCAL": ProfileConfig(
        name="UNIFIED_LOCAL",
        load_shared=True,
        load_ref=True,
        load_m1_patrol=True,
        load_m2_investigation=True,   # Guarded by loopback middleware
        load_m3_honeypot=True,
        load_m4_central=True,
        load_m4_station_case=True,
        load_mobile_mb=True,
    ),
}


def resolve_profile(profile_name: str | None = None) -> ProfileConfig:
    """Resolve active profile; FAIL CLOSED on unknown value (S0 / T0-5)."""
    raw = (profile_name if profile_name is not None else os.getenv("TNCIIP_PROFILE") or os.getenv("ZONE_MODE") or "UNIFIED_LOCAL").strip().upper()
    # Map legacy ZONE_MODE aliases cleanly
    alias = {"P1_ZONE_A": "CENTRAL", "P2_OFFLINE": "STATION_OFFLINE", "P3_ZONE_C": "CENTRAL"}
    name = alias.get(raw, raw)
    if name not in PROFILE_MATRIX:
        raise RuntimeError(f"INVALID_PROFILE: '{raw}' is not a permitted profile ({', '.join(VALID_PROFILES)}). Failing closed.")
    return PROFILE_MATRIX[name]
