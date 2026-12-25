"""Tests for SINGLE-APP-Money-Trail-Hold-Recover-Antigravity-Build.md (Phases A–D · Stages 0–12)."""
from __future__ import annotations

import re
from decimal import Decimal
from pathlib import Path

from fastapi.testclient import TestClient

from app.core.db import SessionLocal, init_db
from app.core.hold_recovery import normalise_account, normalise_phone, normalise_ref
from app.main import app
from app.seed import seed_all

init_db()
with SessionLocal() as _db:
    seed_all(_db)


def _login(client: TestClient, username: str, password: str = "ChangeMe-Demo-2026") -> dict[str, str]:
    r = client.post("/api/core/auth/login", json={"username": username, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_t0_3_stage0_flags_default_off_and_locked():
    """T0-3: Every Stage-0 flag defaults OFF; CRYPTO_PUBLIC_CHAIN and CLOUD_MODEL hard-locked OFF."""
    client = TestClient(app)
    sup_h = _login(client, "supervisor@demo.local")
    flags = {f["flag_key"]: f for f in client.get("/api/core/flags", headers=sup_h).json()["flags"]}
    for k in ("M3_REAL_ENGAGEMENT", "CRYPTO_PUBLIC_CHAIN", "MAP_TILES", "EXTERNAL_GEOLOCATION", "DIRECT_BANK_API", "DIRECT_TELECOM_API", "CLOUD_MODEL"):
        assert k in flags, f"Missing Stage-0 flag {k}"
        assert flags[k]["enabled"] is False, f"Flag {k} must default OFF"
    for locked in ("CRYPTO_PUBLIC_CHAIN", "CLOUD_MODEL", "EXTERNAL_CLOUD_LLM"):
        res = client.post(f"/api/core/flags/{locked}", headers=sup_h, json={"enabled": True, "approval_ref": "TRY-BYPASS"})
        assert res.status_code == 403


def test_t0_5_no_bank_telecom_exchange_or_messaging_sdk_imports():
    """T0-5: Static scan confirms zero bank, telecom, crypto-exchange, or messaging SDK imports."""
    forbidden = re.compile(
        r"^\s*(from|import)\s+(ccxt|web3|binance|coinbase|razorpay|stripe|plaid|twilio|telethon|pyrogram|tweepy|whatsapp|facebook_business|openai|anthropic)\b",
        re.M,
    )
    app_root = Path(__file__).resolve().parents[1] / "app"
    hits = []
    for py in app_root.rglob("*.py"):
        txt = py.read_text(encoding="utf-8", errors="ignore")
        if forbidden.search(txt):
            hits.append(str(py))
    assert hits == [], f"Forbidden external SDK imports found: {hits}"


def test_stage2_normalisation_and_exact_grouped_complaints():
    """Stage 2 (PP-2, PP-4): Normalisation + exact identifier grouping (never by name) + exact Decimal sum."""
    assert normalise_phone("98401 23456") == "+919840123456"
    assert normalise_phone("09840123456") == "+919840123456"
    assert normalise_phone("+91-98401-23456") == "+919840123456"
    assert normalise_account(" SBI.Verify @okhdfcbank ") == "sbi.verify@okhdfcbank"
    assert normalise_account("1234-5678 9012") == "123456789012"
    assert normalise_ref("utr-syn 4401001") == "UTRSYN4401001"

    client = TestClient(app)
    io_h = _login(client, "chn.io@demo.local")
    r = client.get("/api/core/complaints/grouped", headers=io_h)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["group_count"] >= 1
    upi_grp = next(g for g in data["groups"] if g["normalised_identifier"] == "sbi.verify@okhdfcbank")
    assert upi_grp["link_basis"] == "ACCOUNT_OR_UPI"
    assert set(upi_grp["member_victims"]) >= {"VICTIM-01", "VICTIM-02"}
    assert Decimal(upi_grp["total_amount"]) == Decimal("40000.00")
