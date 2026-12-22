"""TN-CIIP FastAPI Modular Monolith Entrypoint."""
from __future__ import annotations

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import APP_VERSION, CORS_ORIGINS, ZONE_MODE
from app.core.db import SessionLocal, init_db
from app.core.comms import router as comms_router
from app.core.router import router as core_router
from app.modules.honeypot.router import router as honeypot_router
from app.modules.investigate.router import router as investigate_router
from app.modules.patrol.router import router as patrol_router
from app.seed import seed_all


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    if os.getenv("TNCIIP_AUTO_SEED", "1") == "1":
        with SessionLocal() as db:
            seed_all(db)
    yield


app = FastAPI(
    title="TN Police Cybercrime Intelligence & Investigation Platform (TN-CIIP)",
    version=APP_VERSION,
    description="Unified governance + P1 Patrol + P2 Air-Gapped CoWork + P3 Interactive Honeypots",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Client-Surface"],
)

app.include_router(core_router)
app.include_router(comms_router)
if ZONE_MODE in ("UNIFIED_LOCAL", "P1_ZONE_A"):
    app.include_router(patrol_router)
if ZONE_MODE in ("UNIFIED_LOCAL", "P2_OFFLINE"):
    app.include_router(investigate_router)
if ZONE_MODE in ("UNIFIED_LOCAL", "P3_ZONE_C"):
    app.include_router(honeypot_router)


@app.get("/")
def root():
    return {
        "platform": "TN-CIIP",
        "version": APP_VERSION,
        "zone_mode": ZONE_MODE,
        "docs": "/docs",
    }
