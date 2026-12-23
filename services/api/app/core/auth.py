"""Authentication (bcrypt + JWT), 30-min inactivity lock, backend RBAC, and Zone B loopback guard."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import bcrypt
from fastapi import Depends, Header, HTTPException, Request, status
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import (
    BCRYPT_ROUNDS,
    INACTIVITY_LOCK_MINUTES,
    JWT_ALGORITHM,
    JWT_EXPIRE_MINUTES,
    JWT_SECRET_KEY,
    LOOPBACK_HOSTS,
)
from app.core.db import get_db
from app.core.models import User, UserSession

ALL_ROLES = {
    "PATROL_ANALYST",
    "VERIFYING_OFFICER",
    "INVESTIGATING_OFFICER",
    "APPROVING_AUTHORITY",
    "ANALYST",
    "SUPERVISOR",
    "LEGAL_CELL",
    "LEGAL_REVIEWER",
    "AUDITOR",
    "ADMIN",
}


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt(rounds=BCRYPT_ROUNDS)).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def _ensure_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


def create_session_token(
    db: Session, user: User, client_surface: str = "WEB", workstation_name: str = "local"
) -> tuple[str, UserSession]:
    jti = str(uuid4())
    now = datetime.now(timezone.utc)
    exp = now + timedelta(minutes=JWT_EXPIRE_MINUTES)
    sess = UserSession(
        user_id=user.user_id,
        token_jti=jti,
        client_surface=client_surface,
        workstation_name=workstation_name,
        last_activity_at=now,
        expires_at=exp,
    )
    db.add(sess)
    db.commit()
    db.refresh(sess)
    payload = {"sub": user.user_id, "role": user.role, "jti": jti, "exp": int(exp.timestamp())}
    token = jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)
    return token, sess


def get_current_context(
    authorization: str | None = Header(default=None),
    x_client_surface: str = Header(default="WEB"),
    db: Session = Depends(get_db),
) -> tuple[User, UserSession, str]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="MISSING_TOKEN")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except JWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="INVALID_TOKEN") from exc
    jti = payload.get("jti")
    sub = payload.get("sub")
    if not jti or not sub:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="MALFORMED_TOKEN")
    sess = db.execute(select(UserSession).where(UserSession.token_jti == jti)).scalar_one_or_none()
    if not sess or sess.revoked_at is not None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="SESSION_REVOKED")
    now = datetime.now(timezone.utc)
    if _ensure_utc(sess.expires_at) < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="SESSION_EXPIRED")
    user = db.execute(select(User).where(User.user_id == sub)).scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="USER_INACTIVE")
    idle_delta = now - _ensure_utc(sess.last_activity_at)
    if idle_delta > timedelta(minutes=INACTIVITY_LOCK_MINUTES) and not sess.is_screen_locked:
        sess.is_screen_locked = True
        db.commit()
    sess.last_activity_at = now
    db.commit()
    surface = (x_client_surface or sess.client_surface or "WEB").upper()
    return user, sess, surface


def get_current_user(ctx: tuple[User, UserSession, str] = Depends(get_current_context)) -> User:
    user, sess, _ = ctx
    if sess.is_screen_locked:
        raise HTTPException(status_code=423, detail="SESSION_LOCKED_INACTIVITY")
    return user


def require_roles(*allowed_roles: str):
    allowed = set(allowed_roles)

    def _checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"ROLE_FORBIDDEN: {user.role} cannot access this resource",
            )
        return user

    return _checker


def require_loopback(request: Request) -> None:
    """Strict Zone B guard: block any non-loopback caller from P2 raw evidence/chat endpoints."""
    client_host = request.client.host if request.client else ""
    if client_host not in LOOPBACK_HOSTS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ZONE_B_LOOPBACK_ONLY: P2 case evidence is restricted to local workstation (127.0.0.1).",
        )
    # Also block remote-surface header claiming to be MOBILE_PWA accessing raw P2 APIs
    surface = (request.headers.get("x-client-surface") or "").upper()
    if surface in ("MOBILE_PWA", "MOBILE_ANDROID", "MOBILE_IOS"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ZONE_B_MOBILE_BLOCKED: Raw P2 evidence and chat are prohibited on mobile clients (NC-3, §21).",
        )
