# ADR Index — TN Cyber Crime Master App (TN-CIIP)

| ADR | Decision | Status |
|---|---|---|
| ADR-001 | **One Repository, Three Deployment Profiles (`CENTRAL`, `STATION_OFFLINE`, `MOBILE`)** — Fail-closed profile loader ensures M2 never loads on `CENTRAL`, M3 never loads on `STATION_OFFLINE`, and `MOBILE` exposes `MB` only. | Accepted (S0) |
| ADR-002 | **Approval-Gated Feature Flags (Default OFF)** — All external/legal/platform/security flags (`M3_REAL_ENGAGEMENT`, connectors, map tiles, geolocation, national I4C APIs) ship OFF and require `approval_ref` + audit event to enable; `EXTERNAL_CLOUD_LLM` permanently locked OFF. | Accepted (S0) |
| ADR-003 | **Strict Air-Gapped M2 Boundary & Zero Auto-Sync** — No shared runtime database between station and central; M2 reads folders read-only on `127.0.0.1`. No automatic identifier push from M1 or M2 into M3. | Accepted |
| ADR-004 | **M4 Exact Reconciliation & Empty Offence Mapping** — Graph engine enforces `complaint_amount == traced + untraced + in_transit`. Offence mapping ships empty (`"Requires legal review"`). Severity thresholds marked `"unset - pending approval"` until `TN-D7`. No `"accused"`/`"offender"` labels. | Accepted (S9) |
| ADR-005 | **Tamil Nadu-Only Scope with `state_code` Extensibility** — Only `state_code = 'TN'` seeded and enabled; national NCRB 2024 figures isolated inside a labelled reference panel and never summed with operational totals. | Accepted (S2) |
| ADR-006 | **Two-Person Verification in M1** — Proposer cannot verify their own classification proposal (`HTTP 403 SELF_VERIFICATION_FORBIDDEN`). | Accepted (S8) |
