"""TN-CIIP Core Configuration — enforces local-first, loopback-safe defaults."""
from __future__ import annotations

import os
import secrets
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[4]
API_DIR = Path(__file__).resolve().parents[2]
CONFIG_RULES_DIR = ROOT_DIR / "config" / "rules"
CONTRACTS_DIR = ROOT_DIR / "packages" / "shared-contracts"
MOCKSITES_DIR = ROOT_DIR / "mocksites"
DATA_DIR = ROOT_DIR / "data"
EVIDENCE_READONLY_DIR = DATA_DIR / "evidence_readonly"
OUTPUT_DIR = DATA_DIR / "output"
CAPTURES_DIR = DATA_DIR / "captures"
EXPORTS_DIR = DATA_DIR / "exports"

for _d in (EVIDENCE_READONLY_DIR, OUTPUT_DIR, CAPTURES_DIR, EXPORTS_DIR):
    _d.mkdir(parents=True, exist_ok=True)

APP_VERSION = "1.0.0"
ZONE_MODE = os.getenv("ZONE_MODE", "UNIFIED_LOCAL")  # UNIFIED_LOCAL | P1_ZONE_A | P2_OFFLINE | P3_ZONE_C
DEV_SQLITE_TEST_MODE = os.getenv("DEV_SQLITE_TEST_MODE", "true").lower() in ("1", "true", "yes")
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{(DATA_DIR / 'tnciip_dev.db').as_posix()}",
)
# Ephemeral dev secret when env unset (never hardcode a static prod secret in git)
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or secrets.token_hex(32)
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_ACCESS_EXPIRE_MINUTES", "480"))
INACTIVITY_LOCK_MINUTES = int(os.getenv("INACTIVITY_LOCK_MINUTES", "30"))
BCRYPT_ROUNDS = int(os.getenv("BCRYPT_ROUNDS", "10"))
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL_NAME = os.getenv("OLLAMA_MODEL_NAME", "qwen2.5:14b-instruct-q4_K_M")
OCR_CONFIDENCE_THRESHOLD = float(os.getenv("OCR_CONFIDENCE_THRESHOLD", "0.75"))
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "ChangeMe-Demo-2026")
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "CORS_ORIGINS",
        "http://127.0.0.1:5175,http://localhost:5175,http://127.0.0.1:5173,http://localhost:5173",
    ).split(",")
    if o.strip()
]
LOOPBACK_HOSTS = {"127.0.0.1", "::1", "localhost", "testclient"}
