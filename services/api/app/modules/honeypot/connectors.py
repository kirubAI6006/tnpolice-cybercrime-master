"""P3 Authorised Official Platform Connector Adapters (env-gated, honest status — NC-11, NC-12)."""
from __future__ import annotations

import os
from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class ConnectorCheck:
    platform: str
    status: str  # CONNECTED | RESTRICTED | PENDING_APPROVAL | ERROR
    can_send: bool
    reason: str
    mode: str


class BasePlatformConnector(ABC):
    platform: str

    @abstractmethod
    def check_status(self) -> ConnectorCheck:
        ...


class TelegramBotAdapter(BasePlatformConnector):
    platform = "TELEGRAM"

    def check_status(self) -> ConnectorCheck:
        tok = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
        if not tok:
            return ConnectorCheck(self.platform, "PENDING_APPROVAL", False, "TELEGRAM_BOT_TOKEN not set in env.", "OFFICIAL_API_ADAPTER")
        return ConnectorCheck(self.platform, "RESTRICTED", True, "Token present; live webhook verification required before CONNECTED.", "OFFICIAL_API_ADAPTER")

    def send_text(self, chat_id: str, text: str) -> dict:
        import httpx
        tok = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
        if not tok:
            return {"ok": False, "error": "TELEGRAM_BOT_TOKEN_NOT_CONFIGURED"}
        r = httpx.post(f"https://api.telegram.org/bot{tok}/sendMessage", json={"chat_id": chat_id, "text": text}, timeout=10.0)
        return {"ok": r.status_code == 200, "status_code": r.status_code, "body": r.json() if r.headers.get("content-type", "").startswith("application/json") else r.text}


class WhatsAppCloudAdapter(BasePlatformConnector):
    platform = "WHATSAPP_CLOUD"

    def check_status(self) -> ConnectorCheck:
        tok = os.getenv("WHATSAPP_ACCESS_TOKEN", "").strip()
        pid = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "").strip()
        if not tok or not pid:
            return ConnectorCheck(self.platform, "PENDING_APPROVAL", False, "Meta WhatsApp Cloud API token / phone_number_id pending.", "OFFICIAL_API_ADAPTER")
        return ConnectorCheck(self.platform, "RESTRICTED", True, "Credentials set; Meta business verification & webhook check required.", "OFFICIAL_API_ADAPTER")

    def send_text(self, to_phone: str, text: str) -> dict:
        import httpx
        tok = os.getenv("WHATSAPP_ACCESS_TOKEN", "").strip()
        pid = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "").strip()
        if not tok or not pid:
            return {"ok": False, "error": "WHATSAPP_CREDENTIALS_NOT_CONFIGURED"}
        r = httpx.post(
            f"https://graph.facebook.com/v20.0/{pid}/messages",
            headers={"Authorization": f"Bearer {tok}"},
            json={"messaging_product": "whatsapp", "to": to_phone, "type": "text", "text": {"body": text}},
            timeout=10.0,
        )
        return {"ok": r.status_code in (200, 201), "status_code": r.status_code, "body": r.json() if r.headers.get("content-type", "").startswith("application/json") else r.text}


class MetaGraphAdapter(BasePlatformConnector):
    def __init__(self, platform: str, env_key: str):
        self.platform = platform
        self.env_key = env_key

    def check_status(self) -> ConnectorCheck:
        if not os.getenv(self.env_key, "").strip():
            return ConnectorCheck(self.platform, "RESTRICTED", False, f"Meta App Review & {self.env_key} required.", "OFFICIAL_API_ADAPTER")
        return ConnectorCheck(self.platform, "RESTRICTED", False, "Awaiting platform permission audit.", "OFFICIAL_API_ADAPTER")


class XDMAPIAdapter(BasePlatformConnector):
    platform = "X_DM"

    def check_status(self) -> ConnectorCheck:
        if not os.getenv("X_BEARER_TOKEN", "").strip():
            return ConnectorCheck(self.platform, "PENDING_APPROVAL", False, "X API v2 DM tier approval & X_BEARER_TOKEN required.", "OFFICIAL_API_ADAPTER")
        return ConnectorCheck(self.platform, "RESTRICTED", False, "Token present; DM read/write scope check pending.", "OFFICIAL_API_ADAPTER")


class LocalMocksiteAdapter(BasePlatformConnector):
    platform = "LOCAL_MOCKSITE"

    def check_status(self) -> ConnectorCheck:
        return ConnectorCheck(self.platform, "CONNECTED", True, "Authorised synthetic storefronts site_a.html & site_b.html verified.", "ADAPTIVE_DOM_RUNNER")


def all_connector_checks() -> list[ConnectorCheck]:
    return [
        LocalMocksiteAdapter().check_status(),
        TelegramBotAdapter().check_status(),
        WhatsAppCloudAdapter().check_status(),
        MetaGraphAdapter("INSTAGRAM_DM", "INSTAGRAM_ACCESS_TOKEN").check_status(),
        MetaGraphAdapter("FACEBOOK_MESSENGER", "FB_PAGE_ACCESS_TOKEN").check_status(),
        XDMAPIAdapter().check_status(),
    ]
