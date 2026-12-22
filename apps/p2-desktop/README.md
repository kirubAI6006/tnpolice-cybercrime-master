# P2 Offline Desktop Wrapper (Zone B Air-Gapped)

This directory holds the standalone Tauri desktop wrapper reference for air-gapped district workstation deployments of **Module 2 (Investigation CoWork)**.

Reference configuration adapted from [tnpolice-02-cyber-investigation/desktop](file:///Users/apple/projects/tnpolice-02-cyber-investigation/desktop).
- Binds API strictly to `127.0.0.1:8082` (`ZONE_MODE=P2_OFFLINE`).
- Bundles local PostgreSQL 16 + local Ollama weights offline.
- Blocks all external network egress and remote/mobile connections.
