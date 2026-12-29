"""TN-CIIP Master App FastAPI Entrypoint — profile-gated, fail-closed (S0)."""
from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.comms import router as comms_router
from app.core.config import APP_VERSION, CORS_ORIGINS, ZONE_MODE
from app.core.db import SessionLocal, init_db
from app.core.flags import router as flags_router
from app.core.profiles import resolve_profile
from app.core.router import router as core_router
from app.core.stations import router as stations_router
from app.core.station_ops import router as station_ops_router
from app.core.workbench import router as workbench_router
from app.core.governance import core_router as governance_core_router, public_router as governance_public_router
from app.core.financial_ops import router as financial_router
from app.core.custody import router as custody_router
from app.core.hold_recovery import router as hold_recovery_router
from app.core.records_crypto_court import router as rcc_router
from app.core.financial_intake import router as fin_intake_router
from app.core.intel_modules import router as intel_router
from app.core.ai_and_reports import router as ai_reports_router
from app.core.help_centre import router as help_router
from app.modules.dashboard.router import router as m4_router
from app.modules.honeypot.router import router as honeypot_router
from app.modules.investigate.router import router as investigate_router
from app.modules.mobile.router import router as mobile_router
from app.modules.patrol.capture_routes import router as patrol_capture_router
from app.modules.patrol.router import router as patrol_router
from app.modules.ref.router import router as ref_router
from app.seed import seed_all


ACTIVE_PROFILE = resolve_profile()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    if os.getenv("TNCIIP_AUTO_SEED", "1") == "1":
        with SessionLocal() as db:
            seed_all(db)
    yield


def build_app(profile_name: str | None = None) -> FastAPI:
    """Profile-aware app factory (T0-1..T0-5). Fails closed on unknown profile."""
    prof = resolve_profile(profile_name) if profile_name is not None else ACTIVE_PROFILE
    application = FastAPI(
        title=f"TN Police Cyber Crime Master App (TN-CIIP · {prof.name})",
        version=APP_VERSION,
        description="Tamil Nadu-only scope (state_code=TN). Profile-gated SH, REF, M1, M2, M3, M4, MB.",
        lifespan=lifespan,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Client-Surface"],
    )
    application.include_router(core_router)
    application.include_router(comms_router)
    application.include_router(flags_router)
    application.include_router(stations_router)
    application.include_router(station_ops_router)
    application.include_router(workbench_router)
    application.include_router(governance_core_router)
    application.include_router(governance_public_router)
    application.include_router(financial_router)
    application.include_router(custody_router)
    application.include_router(hold_recovery_router)
    application.include_router(rcc_router)
    application.include_router(fin_intake_router)
    application.include_router(intel_router)
    application.include_router(ai_reports_router)
    application.include_router(help_router)
    if prof.load_ref:
        application.include_router(ref_router)
    if prof.load_m1_patrol:
        application.include_router(patrol_router)
        application.include_router(patrol_capture_router)
    if prof.load_m2_investigation:
        application.include_router(investigate_router)
    if prof.load_m3_honeypot:
        application.include_router(honeypot_router)
    if prof.load_m4_central or prof.load_m4_station_case:
        application.include_router(m4_router)
    if prof.load_mobile_mb:
        application.include_router(mobile_router)

    @application.get("/")
    def root():
        return {
            "platform": "TN-CIIP Master App",
            "state_code": "TN",
            "version": APP_VERSION,
            "profile": prof.name,
            "zone_mode": ZONE_MODE,
            "modules_loaded": {
                "ref": prof.load_ref,
                "m1_patrol": prof.load_m1_patrol,
                "m2_investigation": prof.load_m2_investigation,
                "m3_honeypot": prof.load_m3_honeypot,
                "m4_central": prof.load_m4_central,
                "m4_station_case": prof.load_m4_station_case,
                "mb_mobile": prof.load_mobile_mb,
            },
            "docs": "/docs",
        }

    return application


app = build_app()
