/**
 * Isolated client-side synthetic fixture adapter for GitHub Pages STATIC PREVIEW ONLY.
 * Active ONLY when VITE_STATIC_DEMO === "true" (set solely in .github/workflows/pages.yml).
 * Local/on-prem builds ALWAYS call the real FastAPI backend (NC-3).
 */
import type { UserInfo } from "./api";

const USERS: Record<string, UserInfo> = {
  "patrol@demo.local": {
    user_id: "demo-patrol",
    username: "patrol@demo.local",
    full_name: "SI Malligai",
    role: "PATROL_ANALYST",
    badge_number: "TN-CCW-1042",
    station_name: "Cyber Crime PS",
    district: "Chennai",
    preferred_lang: "en",
  },
  "io@demo.local": {
    user_id: "demo-io",
    username: "io@demo.local",
    full_name: "Insp. Kanagambaram (CCW South)",
    role: "INVESTIGATING_OFFICER",
    badge_number: "TN-CCW-2081",
    station_name: "CCW South",
    district: "Coimbatore",
    preferred_lang: "en",
  },
  "chn.io@demo.local": {
    user_id: "demo-chn-io",
    username: "chn.io@demo.local",
    full_name: "SI Mullai (SYN-TN-CHN-01)",
    role: "INVESTIGATING_OFFICER",
    badge_number: "SYN-CHN-101",
    station_name: "Synthetic Chennai Cyber Crime PS",
    district: "Chennai",
    preferred_lang: "en",
  },
  "mdu.io@demo.local": {
    user_id: "demo-mdu-io",
    username: "mdu.io@demo.local",
    full_name: "SI Marutham (SYN-TN-MDU-01)",
    role: "INVESTIGATING_OFFICER",
    badge_number: "SYN-MDU-201",
    station_name: "Synthetic Madurai Cyber Crime PS",
    district: "Madurai",
    preferred_lang: "en",
  },
  "chn.sup@demo.local": {
    user_id: "demo-chn-sup",
    username: "chn.sup@demo.local",
    full_name: "DSP Vaagai (Chennai Scope)",
    role: "SUPERVISOR",
    badge_number: "SYN-CHN-SUP",
    station_name: "Chennai Range (Demo)",
    district: "Chennai",
    preferred_lang: "en",
  },
  "io.kurinji@demo.local": {
    user_id: "demo-kurinji-t1",
    username: "io.kurinji@demo.local",
    full_name: "Insp. Kurinji (T1)",
    role: "INVESTIGATING_OFFICER",
    badge_number: "TN-CCW-4418",
    station_name: "Central Cyber Crime PS, Chennai",
    district: "Chennai",
    preferred_lang: "en",
  },
  "supervisor@demo.local": {
    user_id: "demo-sup",
    username: "supervisor@demo.local",
    full_name: "DSP Karthigai",
    role: "SUPERVISOR",
    badge_number: "TN-CCW-0091",
    station_name: "TN-S4C HQ",
    district: "Chennai",
    preferred_lang: "en",
  },
  "legal@demo.local": {
    user_id: "demo-legal",
    username: "legal@demo.local",
    full_name: "Adv. Thamarai",
    role: "LEGAL_CELL",
    badge_number: "TN-LEG-0014",
    station_name: "Legal Cell HQ",
    district: "Chennai",
    preferred_lang: "en",
  },
  "auditor@demo.local": {
    user_id: "demo-auditor",
    username: "auditor@demo.local",
    full_name: "Auditor Sembaruthi (Read-Only)",
    role: "AUDITOR",
    badge_number: "TN-AUD-0007",
    station_name: "State Audit Cell (Demo)",
    district: "Chennai",
    preferred_lang: "en",
  },
  "admin@demo.local": {
    user_id: "demo-admin",
    username: "admin@demo.local",
    full_name: "Admin Magizham (Restricted)",
    role: "ADMIN",
    badge_number: "TN-IT-0001",
    station_name: "IT Cell HQ",
    district: "Chennai",
    preferred_lang: "en",
  },
  "admin.senbagam@demo.local": {
    user_id: "demo-admin-senbagam",
    username: "admin.senbagam@demo.local",
    full_name: "DSP Senbagam (T1 Admin)",
    role: "ADMIN",
    badge_number: "TN-CCW-1092",
    station_name: "State Cyber Crime Wing HQ",
    district: "Chennai",
    preferred_lang: "en",
  },
};

function currentDemoUser(): UserInfo {
  const email = sessionStorage.getItem("tnciip_demo_user") || "supervisor@demo.local";
  return USERS[email] || USERS["supervisor@demo.local"];
}

const DOMAINS = [
  {
    id: "d1",
    fqdn: "sbi-kyc-update-alert.xyz",
    correlation_status: "BLACKLISTED_CONFIRMED",
    lookalike_of: "sbi.co.in",
    dns_ip: "NOT_RUN_OFFLINE",
    capture_status: "NOT_RUN_OFFLINE",
    capture_sha256: null,
    payment_modes: ["UPI"],
    payment_flags: ["PAY-04"],
    payment_risk_pct: 20.0,
    website_flags: ["WEB-01", "WEB-03", "WEB-06", "WEB-07", "WEB-08"],
    risk_pct: 64.5,
    risk_level: "HIGH",
    ai_category: "FAKE_BANK",
    ai_confidence: 0.86,
    ai_rationale: "Banking/KYC impersonation indicators detected in synthetic complaint narrative.",
    human_status: "PENDING_VERIFICATION",
    flagged_for_web: false,
    complaint_count: 1,
    reviewer_remarks: "",
    website_score_detail: {
      breakdown: [
        { code: "WEB-01", title: "Exact match in confirmed blacklist", explain: "Synthetic feed match.", triggered: true },
        { code: "WEB-03", title: "Look-alike of known brand/government domain", explain: "Possible similarity to sbi.co.in.", triggered: true },
        { code: "WEB-06", title: "Credential or OTP collection form", explain: "Observed in narrative only.", triggered: true },
      ],
    },
    payment_score_detail: {
      breakdown: [{ code: "PAY-04", title: "UPI ID inconsistent with claimed entity", explain: "sbi.verify@okhdfcbank.", triggered: true }],
    },
  },
  {
    id: "d2",
    fqdn: "flashdeal-electronics-demo.shop",
    correlation_status: "SUSPECTED",
    lookalike_of: null,
    dns_ip: "NOT_RUN_OFFLINE",
    capture_status: "NOT_RUN_OFFLINE",
    capture_sha256: null,
    payment_modes: ["UPI"],
    payment_flags: ["PAY-04", "PAY-05", "PAY-16"],
    payment_risk_pct: 38.0,
    website_flags: ["WEB-07"],
    risk_pct: 32.0,
    risk_level: "MEDIUM",
    ai_category: "ECOMMERCE_FRAUD",
    ai_confidence: 0.78,
    ai_rationale: "Prepaid storefront offer with multiple UPI IDs in synthetic demo.",
    human_status: "CONFIRMED",
    flagged_for_web: false,
    complaint_count: 2,
    reviewer_remarks: "Verified synthetic demo entry.",
    website_score_detail: { breakdown: [] },
    payment_score_detail: {
      breakdown: [
        { code: "PAY-04", title: "UPI ID inconsistent with claimed entity", explain: "flashdeal.pay@okaxis", triggered: true },
        { code: "PAY-05", title: "Multiple unrelated UPI IDs/accounts", explain: "2 distinct VPAs", triggered: true },
      ],
    },
  },
];

const CONNECTORS = [
  { platform: "LOCAL_MOCKSITE", status: "CONNECTED", can_send: true, status_reason: "Authorised synthetic storefronts site_a.html & site_b.html (static preview).", integration_mode: "ADAPTIVE_DOM_RUNNER" },
  { platform: "TELEGRAM", status: "PENDING_APPROVAL", can_send: false, status_reason: "TELEGRAM_BOT_TOKEN not configured (on-prem only).", integration_mode: "OFFICIAL_API_ADAPTER" },
  { platform: "WHATSAPP_CLOUD", status: "PENDING_APPROVAL", can_send: false, status_reason: "Meta WhatsApp Cloud API credentials pending.", integration_mode: "OFFICIAL_API_ADAPTER" },
  { platform: "INSTAGRAM_DM", status: "RESTRICTED", can_send: false, status_reason: "Meta App Review required.", integration_mode: "OFFICIAL_API_ADAPTER" },
  { platform: "FACEBOOK_MESSENGER", status: "RESTRICTED", can_send: false, status_reason: "Meta App Review required.", integration_mode: "OFFICIAL_API_ADAPTER" },
  { platform: "X_DM", status: "PENDING_APPROVAL", can_send: false, status_reason: "X API v2 DM tier approval required.", integration_mode: "OFFICIAL_API_ADAPTER" },
];

const CONVS = [
  {
    id: "cv1",
    case_id: "hc1",
    complaint_ref: "NCRP-2026-TN-9002",
    sanction_ref: "SAN-CCW-2026-019",
    platform: "LOCAL_MOCKSITE",
    counterparty_handle: "@flashdeal_seller",
    status: "ACTIVE",
    kill_switch_active: false,
    turns_today: 1,
    suggested_mo: "ECOMMERCE_FRAUD",
    last_message: "Special 4K TV offer Rs 9,999 prepaid only. UPI flashdeal.pay@okaxis.",
  },
  {
    id: "cv2",
    case_id: "hc2",
    complaint_ref: "NCRP-2026-TN-9004",
    sanction_ref: "SAN-CCW-2026-021",
    platform: "LOCAL_MOCKSITE",
    counterparty_handle: "quickmart-imports-test",
    status: "AWAITING_APPROVAL",
    kill_switch_active: false,
    turns_today: 0,
    suggested_mo: "ECOMMERCE_FRAUD",
    last_message: "Smartphone bundle from Chennai branch. UPI flashdeal.pay@okaxis.",
  },
];

const CONTACTS = [
  { id: "c1", name: "TN-S4C Cyber Crime HQ Desk", role_title: "Nodal Officer", organization: "TN Police CCW", category: "POLICE_STATION", district: "Chennai", phone: "000-000-0101", email: "ccw-hq.demo@tnpolice.example", notes: "Placeholder entry", is_synthetic_placeholder: true },
  { id: "c2", name: "Legal Cell Advisory Desk", role_title: "Senior Legal Adviser", organization: "TN Police Legal Cell", category: "LEGAL_CELL", district: "Chennai", phone: "000-000-0201", email: "legal-cell.demo@tnpolice.example", notes: "Reviews Sec 79(3)(b) wording", is_synthetic_placeholder: true },
  { id: "c3", name: "Telecom Nodal Officer (Demo)", role_title: "LEA Nodal Desk", organization: "Telecom Provider", category: "TELECOM_NODAL", district: "TN Circle", phone: "000-000-0301", email: "lea-nodal.demo@telecom.example", notes: "CDR/IPDR/CAF desk", is_synthetic_placeholder: true },
  { id: "c4", name: "Bank Nodal Desk (Demo)", role_title: "Fraud Nodal Officer", organization: "Commercial Bank", category: "BANK_NODAL", district: "Statewide", phone: "000-000-0401", email: "nodal-fraud.demo@bank.example", notes: "Beneficiary KYC", is_synthetic_placeholder: true },
];

const MESSAGES = [
  { id: "m1", channel: "supervisor-escalations", sender_id: "demo-sup", sender_name: "DSP Karthigai", sender_role: "SUPERVISOR", case_ref: "NCRP-2026-TN-9001", priority: "HIGH", body: "Please verify look-alike domain sbi-kyc-update-alert.xyz on desktop before drafting Sec 79(3)(b) notice.", is_read: false, created_at: "2026-12-22T06:00:00Z" },
  { id: "m2", channel: "patrol-triage", sender_id: "demo-patrol", sender_name: "SI Malligai", sender_role: "PATROL_ANALYST", case_ref: "NCRP-2026-TN-9002", priority: "NORMAL", body: "UPI flashdeal.pay@okaxis linked across P1 and P3.", is_read: false, created_at: "2026-12-22T06:10:00Z" },
];

export async function staticDemoFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = path.split("?")[0];
  const qs = new URLSearchParams(path.includes("?") ? path.split("?")[1] : "");
  const method = (init.method || "GET").toUpperCase();
  const body = typeof init.body === "string" ? JSON.parse(init.body) : {};

  if (url === "/api/core/auth/login" && method === "POST") {
    const email = (body.username || "supervisor@demo.local").toLowerCase();
    const u = USERS[email] || USERS["supervisor@demo.local"];
    sessionStorage.setItem("tnciip_demo_user", u.username);
    return { access_token: "static-demo-token", token_type: "bearer", user: u, is_screen_locked: false } as T;
  }
  if (url === "/api/core/auth/me") return { user: currentDemoUser(), is_screen_locked: false, is_loopback_client: false } as T;
  if (url === "/api/core/auth/logout") return { logged_out: true } as T;
  if (url === "/api/core/auth/lock") return { is_screen_locked: true } as T;
  if (url === "/api/core/auth/unlock") return { is_screen_locked: false } as T;
  if (url === "/api/core/health") return { status: "ok", zone_mode: "STATIC_PAGES_PREVIEW", dev_sqlite_test_mode: false, ollama: { status: "NOT_RUN_OFFLINE" } } as T;
  if (url === "/api/core/dashboard/summary") {
    return {
      role: currentDemoUser().role,
      zone_mode: "STATIC_PAGES_PREVIEW",
      kpis: { p1_complaints: 3, p1_pending_verify: 1, p1_high_critical: 1, p1_notices: 1, p1_alerts: 1, p3_active_conversations: 2, p3_pending_correlations: 2, cross_module_iocs: 8, audit_events: 14, audit_chain_valid: true },
      connectors_summary: CONNECTORS.map((c) => ({ platform: c.platform, status: c.status, reason: c.status_reason })),
      priority_alerts: [
        { id: "a1", module: "PATROL", severity: "CRITICAL", title: "sbi-kyc-update-alert.xyz: DNS_IP_ROTATION", summary: "Synthetic demo alert: A-record rotated across two ASNs.", created_at: "2026-12-22T05:00:00Z" },
        { id: "a2", module: "HONEYPOT", severity: "HIGH", title: "LOCAL_MOCKSITE · quickmart-imports-test", summary: "Conversation status: AWAITING_APPROVAL", created_at: "2026-12-22T05:10:00Z" },
      ],
      p2_zone_status: "AIR_GAPPED_LOOPBACK_ONLY",
    } as T;
  }
  if (url === "/api/core/indicators/search") {
    const q = (qs.get("q") || "").toLowerCase();
    const all = [
      { index_id: "i1", indicator_type: "UPI_ID", normalized_value: "flashdeal.pay@okaxis", source_module: "PATROL", source_case_ref: "NCRP-2026-TN-9002", source_citation: "NCRP row 2", linked_modules: ["PATROL", "HONEYPOT"], is_cross_module: true },
      { index_id: "i2", indicator_type: "UPI_ID", normalized_value: "flashdeal.pay@okaxis", source_module: "HONEYPOT", source_case_ref: "NCRP-2026-TN-9002", source_citation: "P3 @flashdeal_seller · demo_msg_001", linked_modules: ["PATROL", "HONEYPOT"], is_cross_module: true },
      { index_id: "i3", indicator_type: "PHONE", normalized_value: "+919840123456", source_module: "PATROL", source_case_ref: "NCRP-2026-TN-9001", source_citation: "NCRP row 1", linked_modules: ["PATROL", "HONEYPOT"], is_cross_module: true },
    ];
    return { count: all.length, results: q ? all.filter((x) => x.normalized_value.includes(q)) : all } as T;
  }
  if (url === "/api/core/directory") return { count: CONTACTS.length, contacts: CONTACTS } as T;
  if (url === "/api/core/directory/officers") return { officers: Object.values(USERS) } as T;
  if (url === "/api/core/messages/unread") return { unread_count: MESSAGES.filter((m) => !m.is_read).length } as T;
  if (url === "/api/core/messages") return { unread_count: 2, messages: MESSAGES.filter((m) => !qs.get("channel") || m.channel === qs.get("channel")) } as T;
  if (url === "/api/core/audit") return { count: 2, chain: { valid: true, checked: 2 }, events: [{ log_id: 1, module_name: "CORE", action_type: "STATIC_DEMO_PREVIEW", actor_role: "SYSTEM", client_surface: "WEB", case_ref: null, entry_hash: "0".repeat(64) }] } as T;
  if (url === "/api/core/models") return { runtime: { status: "NOT_RUN_OFFLINE" }, models: [{ model_id: "m1", model_name: "qwen2.5:14b-instruct-q4_K_M", weights_sha256: "a".repeat(64) }] } as T;
  if (url === "/api/core/config/rules") return { payment_risk: { version: "payment-1.0.0", rules: [{ code: "PAY-01", category: "ANONYMITY", weight: 8, title: "Anonymous fund transfer mechanism", explain: "Preview rule — full 16 rules in on-prem backend." }] }, fraud_categories: { categories: [{ code: "FAKE_BANK", label_en: "Fake Bank / KYC Impersonation", label_ta: "போலி வங்கி / KYC" }] } } as T;
  if (url === "/api/core/users") return { users: Object.values(USERS) } as T;
  if (url === "/api/core/flags") {
    return {
      flags: [
        { flag_key: "M3_REAL_ENGAGEMENT", enabled: false, hard_locked_off: false, category: "M3", description: "Allow real external engagements on authorised accounts", decision_dep: "TN-D6" },
        { flag_key: "M3_TELEGRAM_CONNECTOR", enabled: false, hard_locked_off: false, category: "M3", description: "Enable live Telegram Bot API connector", decision_dep: "TN-D6" },
        { flag_key: "M3_WHATSAPP_CONNECTOR", enabled: false, hard_locked_off: false, category: "M3", description: "Enable Meta WhatsApp Cloud API connector (24h window)", decision_dep: "TN-D6" },
        { flag_key: "M1_EXTERNAL_ENRICHMENT", enabled: false, hard_locked_off: false, category: "M1", description: "Allow external WHOIS/RDAP/DNS/threat feed egress", decision_dep: "TN-D1" },
        { flag_key: "M4_MAP_TILES", enabled: false, hard_locked_off: false, category: "M4", description: "External map tiles (offline only when OFF)", decision_dep: "R11" },
        { flag_key: "M4_GEOLOCATION", enabled: false, hard_locked_off: false, category: "M4", description: "External IP geolocation", decision_dep: "R11" },
        { flag_key: "NATIONAL_I4C_NCRP_API", enabled: false, hard_locked_off: false, category: "NATIONAL", description: "Live I4C NCRP route", decision_dep: "TN-D1" },
        { flag_key: "EXTERNAL_CLOUD_LLM", enabled: false, hard_locked_off: true, category: "SECURITY", description: "PERMANENTLY BLOCKED: External cloud LLM APIs prohibited (NC-1/R11)", decision_dep: "P-01/NC-1" },
      ],
    } as T;
  }
  if (url === "/api/m4/overview") {
    return {
      screen: "S1_OVERVIEW",
      state_code: "TN",
      operational_totals: { m1_complaints: 3, m1_domains: 2, shared_indicators: 8, tn_reporting_units_loaded: 50 },
      reconciliation_sample: { complaint_id: "NCRP-2026-TN-9001", complaint_amount: "100000.00", traced_amount: "75000.00", untraced_amount: "15000.00", in_transit_amount: "10000.00", reconciled: true },
      severity_thresholds: "unset - pending approval (TN-D7 / DEC-M4-01)",
      offence_mapping_status: "Requires legal review (table ships EMPTY per R8)",
      map_tiles_enabled: false,
      geolocation_enabled: false,
      national_interfaces: [
        { system: "NCRP (cybercrime.gov.in)", status: "UNAVAILABLE", note: "Manual lawful import active" },
        { system: "Samanvaya", status: "UNAVAILABLE", note: "Access route to be confirmed" },
        { system: "Suspect Registry", status: "UNAVAILABLE", note: "Treat as lead only" },
        { system: "CFCFRMS", status: "UNAVAILABLE", note: "Access route to be confirmed" },
      ],
    } as T;
  }
  if (url === "/api/m4/money-trail") {
    return {
      complaint_id: "NCRP-2026-TN-9001",
      complaint_amount: "100000.00",
      traced_amount: "75000.00",
      untraced_amount: "15000.00",
      in_transit_amount: "10000.00",
      reconciled: true,
      max_layer: 4,
      splits: ["MULE_L1_A", "VICTIM_SRC"],
      merges: ["MULE_L2_Y", "MULE_L3_Z"],
      cycles_detected: [{ edge_id: "e10", source: "MULE_L3_Z", target: "MULE_L1_A" }],
      nodes: [
        { id: "VICTIM_SRC", label: "VICTIM_SRC", layer: 0, is_split: true, is_merge: false },
        { id: "MULE_L1_A", label: "MULE_L1_A", layer: 1, is_split: true, is_merge: false },
        { id: "MULE_L1_B", label: "MULE_L1_B", layer: 1, is_split: false, is_merge: false },
        { id: "GATEWAY_HOLD", label: "GATEWAY_HOLD", layer: 1, is_split: false, is_merge: false },
        { id: "MULE_L2_X", label: "MULE_L2_X", layer: 2, is_split: false, is_merge: false },
        { id: "MULE_L2_Y", label: "MULE_L2_Y", layer: 2, is_split: false, is_merge: true },
        { id: "MULE_L3_Z", label: "MULE_L3_Z", layer: 3, is_split: false, is_merge: true },
        { id: "MULE_L4_ATM", label: "MULE_L4_ATM", layer: 4, is_split: false, is_merge: false },
      ],
      edges: [
        { edge_id: "e1", source: "VICTIM_SRC", target: "MULE_L1_A", amount: "60000.00", status: "TRACED" },
        { edge_id: "e2", source: "VICTIM_SRC", target: "MULE_L1_B", amount: "25000.00", status: "TRACED" },
        { edge_id: "e3", source: "VICTIM_SRC", target: "GATEWAY_HOLD", amount: "10000.00", status: "IN_TRANSIT" },
        { edge_id: "e4", source: "MULE_L1_A", target: "MULE_L2_X", amount: "40000.00", status: "TRACED" },
        { edge_id: "e5", source: "MULE_L1_A", target: "MULE_L2_Y", amount: "20000.00", status: "TRACED" },
        { edge_id: "e6", source: "MULE_L1_B", target: "MULE_L2_Y", amount: "25000.00", status: "TRACED" },
        { edge_id: "e7", source: "MULE_L2_X", target: "MULE_L3_Z", amount: "40000.00", status: "TRACED" },
        { edge_id: "e8", source: "MULE_L2_Y", target: "MULE_L3_Z", amount: "45000.00", status: "TRACED" },
        { edge_id: "e9", source: "MULE_L3_Z", target: "MULE_L4_ATM", amount: "75000.00", status: "TRACED" },
        { edge_id: "e10", source: "MULE_L3_Z", target: "MULE_L1_A", amount: "10000.00", status: "TRACED" },
      ],
    } as T;
  }
  if (url === "/api/m4/where") {
    return {
      screen: "S2_WHERE",
      note: "Static preview shows representative TN units; full 50 units served by backend REF module.",
      units: [
        { unit_id: "TN-COM-01", unit_name: "Chennai", unit_type: "COMMISSIONERATE", jurisdiction_status: "UNVERIFIED" },
        { unit_id: "TN-COM-02", unit_name: "Avadi", unit_type: "COMMISSIONERATE", jurisdiction_status: "UNVERIFIED" },
        { unit_id: "TN-COM-04", unit_name: "Coimbatore City", unit_type: "COMMISSIONERATE", jurisdiction_status: "UNVERIFIED" },
        { unit_id: "TN-DIS-03", unit_name: "Coimbatore", unit_type: "DISTRICT", jurisdiction_status: "UNVERIFIED" },
        { unit_id: "TN-RLY-01", unit_name: "Railway Chennai", unit_type: "RAILWAY", jurisdiction_status: "UNVERIFIED" },
        { unit_id: "TN-RLY-02", unit_name: "Railway Trichy", unit_type: "RAILWAY", jurisdiction_status: "UNVERIFIED" },
      ],
    } as T;
  }
  if (url === "/api/m4/offences") return { status: "Requires legal review", mappings: [], note: "Offence mapping table ships EMPTY until Legal Cell sign-off (TN-D7)." } as T;
  if (url === "/api/m4/supervisor-s9") return { ncrb_reference_panel: { total: 5793, it_act: 2417, ipc_bns: 3340, sll: 36, units: 50, reconciled: true } } as T;
  if (url === "/api/core/stations") {
    const mods = ["STATION_DASHBOARD","CASE_MANAGEMENT","CYBER_INTELLIGENCE","CYBER_PATROLLING","AI_INVESTIGATION_WORKSPACE_P2_OFFLINE","FINANCIAL_TRAIL_ANALYSIS","DIGITAL_EVIDENCE","ENTITY_RELATIONSHIP_INTELLIGENCE","DIGITAL_ENGAGEMENT_PROFILING","INTERNAL_COLLABORATION","LEGAL_FORENSIC_SUPPORT","REPORTS_APPROVALS","NOTIFICATIONS","POLICE_DIRECTORY","AUDIT"];
    return {
      state_code: "TN",
      template_id: "TPL-TN-CCPS",
      stations: [
        { station_id: "SYN-TN-CHN-01", state_code: "TN", station_name: "Synthetic Chennai Cyber Crime PS (Demo)", station_code: null, district: "Chennai", commissionerate_or_range: "Chennai City", zone: "Chennai Zone", jurisdiction_text: "Synthetic demo jurisdiction — replace with verified TN Police notification", template_id: "TPL-TN-CCPS", provisioned_template_version: "1.0.0", modules_enabled: mods, is_active: true, data_origin: "SYNTHETIC_DEMO", verification_status: "UNVERIFIED", config_version: 1 },
        { station_id: "SYN-TN-MDU-01", state_code: "TN", station_name: "Synthetic Madurai Cyber Crime PS (Demo)", station_code: null, district: "Madurai", commissionerate_or_range: "Madurai City", zone: "South Zone", jurisdiction_text: "Synthetic demo jurisdiction — replace with verified TN Police notification", template_id: "TPL-TN-CCPS", provisioned_template_version: "1.0.0", modules_enabled: mods, is_active: true, data_origin: "SYNTHETIC_DEMO", verification_status: "UNVERIFIED", config_version: 1 },
      ],
    } as T;
  }
  if (url === "/api/core/templates") {
    return {
      template_id: "TPL-TN-CCPS",
      versions: [{
        version: "1.0.0",
        is_latest: true,
        modules: ["STATION_DASHBOARD","CASE_MANAGEMENT","CYBER_INTELLIGENCE","CYBER_PATROLLING","AI_INVESTIGATION_WORKSPACE_P2_OFFLINE","FINANCIAL_TRAIL_ANALYSIS","DIGITAL_EVIDENCE","ENTITY_RELATIONSHIP_INTELLIGENCE","DIGITAL_ENGAGEMENT_PROFILING","INTERNAL_COLLABORATION","LEGAL_FORENSIC_SUPPORT","REPORTS_APPROVALS","NOTIFICATIONS","POLICE_DIRECTORY","AUDIT"],
        stages: ["INTELLIGENCE_COMPLAINT","VERIFICATION","CASE_REGISTRATION_OR_LINKING","ASSIGNMENT","EVIDENCE_COLLECTION","EVIDENCE_ANALYSIS","FINANCIAL_TRAIL_INVESTIGATION","INVESTIGATION_ACTIONS","LEGAL_REVIEW","REPORT_PREPARATION","SUPERVISORY_APPROVAL","CLOSURE"],
        forms: ["COMPLAINT_INTELLIGENCE_INTAKE","CASE_INFORMATION","SUSPECT_ENTITY_RECORDS","EVIDENCE_INVENTORY","FINANCIAL_ANALYSIS","BANK_TELECOM_REQUEST_DRAFTS","DIGITAL_EVIDENCE_ANALYSIS","CHRONOLOGY","PROGRESS_REPORT","LEGAL_REVIEW","AI_VALIDATION","SUPERVISORY_APPROVAL","CLOSURE"],
        change_note: "Initial TN Cyber Crime PS standard workspace template (§32).",
        published_by: "SYSTEM_SEED",
      }],
    } as T;
  }
  if (url === "/api/core/common-cases") {
    return {
      count: 2,
      cases: [
        { case_id: "demo-c-chn", case_ref: "TN-SYN-CHN-2026-0001", station_id: "SYN-TN-CHN-01", title: "Synthetic UPI Phishing Triage (Chennai Demo)", summary: "Static preview isolated to SYN-TN-CHN-01.", template_version: "1.0.0", current_stage: "VERIFICATION", status: "OPEN", access_via: "STATION_SCOPE", data_origin: "SYNTHETIC_DEMO" },
        { case_id: "demo-c-mdu", case_ref: "TN-SYN-MDU-2026-0001", station_id: "SYN-TN-MDU-01", title: "Synthetic E-Commerce Prepaid Fraud (Madurai Demo)", summary: "Static preview isolated to SYN-TN-MDU-01.", template_version: "1.0.0", current_stage: "EVIDENCE_COLLECTION", status: "OPEN", access_via: "STATION_SCOPE", data_origin: "SYNTHETIC_DEMO" },
      ],
    } as T;
  }
  if (url === "/api/core/stations/metrics") {
    return {
      state_code: "TN",
      scope_mode: "STATIC_PREVIEW",
      stations: [
        { station_id: "SYN-TN-CHN-01", station_name: "Synthetic Chennai Cyber Crime PS (Demo)", district: "Chennai", data_origin: "SYNTHETIC_DEMO", verification_status: "UNVERIFIED", template_version_provisioned: "1.0.0", cases_total: 1, cases_open: 1, cases_closed: 0, tasks_total: 2, tasks_open: 2, tasks_overdue: 1, tasks_escalated: 0, tasks_done: 0, forms_total: 1, forms_draft: 0, forms_submitted: 1, forms_approved: 0, notifications_unread: 1, critical_alerts: 0 },
        { station_id: "SYN-TN-MDU-01", station_name: "Synthetic Madurai Cyber Crime PS (Demo)", district: "Madurai", data_origin: "SYNTHETIC_DEMO", verification_status: "UNVERIFIED", template_version_provisioned: "1.0.0", cases_total: 1, cases_open: 1, cases_closed: 0, tasks_total: 1, tasks_open: 1, tasks_overdue: 0, tasks_escalated: 0, tasks_done: 0, forms_total: 0, forms_draft: 0, forms_submitted: 0, forms_approved: 0, notifications_unread: 1, critical_alerts: 0 },
      ],
    } as T;
  }
  if (url === "/api/core/station-tasks") {
    return {
      count: 2,
      tasks: [
        { task_id: "dt1", station_id: "SYN-TN-CHN-01", case_ref: "TN-SYN-CHN-2026-0001", title: "Verify bank freeze acknowledgement (Synthetic SLA Demo)", description: "Follow up within 24h SLA.", task_type: "VERIFICATION", priority: "HIGH", assignee_username: "chn.io@demo.local", status: "OPEN", escalated: false, sla_status: "OVERDUE", due_at: null },
        { task_id: "dt2", station_id: "SYN-TN-MDU-01", case_ref: "TN-SYN-MDU-2026-0001", title: "Collect synthetic storefront receipt evidence", description: "Document payment screenshot hash.", task_type: "EVIDENCE_COLLECTION", priority: "HIGH", assignee_username: "mdu.io@demo.local", status: "OPEN", escalated: false, sla_status: "ON_TRACK", due_at: null },
      ],
    } as T;
  }
  if (url === "/api/core/notifications") {
    return {
      unread_count: 3,
      notifications: [
        { notif_id: "dn0", station_id: "SYN-TN-CHN-01", severity: "CRITICAL", category: "SLA_OVERDUE", title: "SLA Overdue: Bank freeze acknowledgement", message: "Task passed 24h SLA for TN-SYN-CHN-2026-0001. Supervisory attention required.", is_read: false, created_at: "2026-12-23T12:15:00Z" },
        { notif_id: "dn1", station_id: "SYN-TN-CHN-01", severity: "WARN", category: "TASK_ASSIGNED", title: "High-priority verification task assigned", message: "Synthetic demo alert for TN-SYN-CHN-2026-0001.", is_read: false, created_at: "2026-12-23T12:00:00Z" },
        { notif_id: "dn2", station_id: "SYN-TN-MDU-01", severity: "INFO", category: "TEMPLATE_PUBLISHED", title: "Station provisioned on TPL-TN-CCPS v1.0.0", message: "Common TN workspace ready (UNVERIFIED).", is_read: false, created_at: "2026-12-23T11:30:00Z" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/forms")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      pinned_template_version: "1.0.0",
      forms: [{ form_id: "df1", case_ref: "TN-SYN-CHN-2026-0001", form_type: "COMPLAINT_INTELLIGENCE_INTAKE", template_version: "1.0.0", revision_no: 1, payload: { channel: "Synthetic NCRP Demo", amount_inr: "25000.00" }, status: "SUBMITTED", submitted_by: "chn.io@demo.local", approved_by: null }],
    } as T;
  }
  if (url === "/api/core/knowledge-base") {
    return {
      count: 4,
      refs: [
        { ref_id: "kb1", category: "POLICE_MANUAL", title: "Digital Evidence & BSA §63 Hash Chain SOP (Index Placeholder)", issuing_authority: "State CCW / BPR&D", version_tag: "PENDING_OFFICIAL_UPLOAD", state_scope: "NATIONAL_REF", summary: "Reference slot awaiting verified official circular PDF.", verification_status: "UNVERIFIED_REFERENCE_INDEX" },
        { ref_id: "kb2", category: "TN_STATE_REF", title: "Tamil Nadu CCW Station Escalation Directory", issuing_authority: "Tamil Nadu Police (Home Dept)", version_tag: "UNVERIFIED", state_scope: "TN", summary: "Placeholder awaiting official TN-50 G.O. notifications.", verification_status: "UNVERIFIED_REFERENCE_INDEX" },
        { ref_id: "kb3", category: "NATIONAL_I4C_NCRB", title: "NCRB Crime in India 2024 — TN Baseline Reference", issuing_authority: "NCRB (MHA)", version_tag: "2024_REF_PANEL", state_scope: "NATIONAL_REF", summary: "Isolated statistical baseline (5793 = 2417 + 3340 + 36).", verification_status: "UNVERIFIED_REFERENCE_INDEX" },
        { ref_id: "kb4", category: "BANKING_PAYMENT", title: "NPCI / RBI UPI Dispute Workflow Reference", issuing_authority: "RBI / NPCI", version_tag: "PENDING_OFFICIAL_UPLOAD", state_scope: "NATIONAL_REF", summary: "Index pointer for nodal escalation matrix (CFCFRMS UNAVAILABLE).", verification_status: "UNVERIFIED_REFERENCE_INDEX" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/investigation-map")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      station_id: "SYN-TN-CHN-01",
      access_via: "STATION_SCOPE",
      template_version: "1.0.0",
      views: {
        timeline: [
          { ts: "2026-12-23T10:00:00Z", kind: "STAGE_EVENT", label: "OPEN -> VERIFICATION", epistemic_tag: "VERIFIED", provenance: "Template v1.0.0" },
          { ts: "2026-12-23T10:05:00Z", kind: "CLAIM", label: "Complainant reported Rs 25,000 debit (synthetic demo).", epistemic_tag: "ALLEGED", provenance: "Synthetic Intake Form rev#1" },
        ],
        entity_graph: {
          nodes: [
            { id: "e1", kind: "UPI_ID", label: "sbi.verify@okhdfcbank", epistemic_tag: "OBSERVED", provenance: "Synthetic NCRP-2026-TN-9001" },
            { id: "e2", kind: "DOMAIN", label: "sbi-kyc-update-alert.xyz", epistemic_tag: "OBSERVED", provenance: "Synthetic NCRP-2026-TN-9001" },
            { id: "e3", kind: "PHONE", label: "+919840123456", epistemic_tag: "ALLEGED", provenance: "Synthetic SMS snippet" },
          ],
          edges: [
            { id: "r1", source: "e2", target: "e1", relation_type: "REQUESTED_PAYMENT_TO", epistemic_tag: "OBSERVED", provenance: "Synthetic narrative row 1" },
            { id: "r2", source: "e2", target: "e3", relation_type: "LISTED_CONTACT_PHONE", epistemic_tag: "ALLEGED", provenance: "Synthetic SMS snippet" },
          ],
        },
        money_trail: { complaint_amount: "25000.00", traced_amount: "25000.00", untraced_amount: "0.00", in_transit_amount: "0.00", reconciled: true, data_note: "SYNTHETIC_DEMO illustrative chain." },
        infra_location: { external_map_tiles: "DISABLED_FLAG_OFF (NC-2)", items: [{ kind: "DOMAIN", value: "sbi-kyc-update-alert.xyz", epistemic_tag: "OBSERVED", geo_status: "UNVERIFIED_OFFLINE" }] },
        offence_matrix: {
          status: "Requires legal review",
          suggested_sections: [],
          ai_note: "AI supports investigators; never determines guilt or statutory offence mapping (§33.5.12).",
          epistemic_counts: { OBSERVED: 1, ALLEGED: 1, INFERRED: 0, CONTRADICTED: 0, VERIFIED: 0, UNKNOWN: 1 },
          claims: [
            { claim_id: "c1", statement: "Complainant reported Rs 25,000 debit following phishing link (synthetic demo).", epistemic_tag: "ALLEGED", source_provenance: "Synthetic Intake Form rev#1" },
            { claim_id: "c2", statement: "Domain matched local blacklist fixture.", epistemic_tag: "OBSERVED", source_provenance: "Synthetic M1 NCRP-2026-TN-9001" },
          ],
          missing_info: [{ gap_id: "g1", gap_type: "BANK_KYC", description: "Nodal bank KYC for sbi.verify@okhdfcbank", severity: "HIGH", status: "OPEN", draft_request_text: null }],
          cross_module_refs: [{ link_id: "x1", source_module: "M1_PATROL", external_ref_id: "NCRP-2026-TN-9001", metadata_note: "Metadata-only cross-link" }],
        },
      },
    } as T;
  }
  if (url === "/api/core/consultations") {
    return { consultations: [{ ticket_id: "ct1", station_id: "SYN-TN-CHN-01", case_ref: "TN-SYN-CHN-2026-0001", domain: "LEGAL", priority: "HIGH", question: "Confirm admissibility checklist for synthetic screenshot & bank CSV hash chain.", status: "OPEN", opinion_text: null, citations_ref: null, requested_by: "chn.io@demo.local", answered_by: null }] } as T;
  }
  if (url === "/api/core/report-validations") {
    return { runs: [{ run_id: "vr1", form_id: "df1", case_ref: "TN-SYN-CHN-2026-0001", stage_trigger: "SUBMIT", verdict: "PASS", issues: [], content_sha256: "a".repeat(64), template_version: "1.0.0", triggered_by: "chn.io@demo.local" }] } as T;
  }
  if (url === "/api/core/citizen-submissions") {
    return {
      submissions: [
        { sub_id: "cs1", tracking_code: "TN-SUB-2026-DEMO01", district: "Chennai", category: "Banking / KYC Phishing", summary: "Synthetic demo report: suspicious SMS requesting KYC update link verification.", status: "UNDER_TRIAGE", internal_triage_note: "Synthetic internal note", data_origin: "CITIZEN_REPORT_UNVERIFIED" },
        { sub_id: "cs2", tracking_code: "TN-SUB-2026-DEMO02", district: "Madurai", category: "E-Commerce Prepaid Fraud", summary: "Synthetic demo report: prepaid gadget order seller stopped responding.", status: "RECEIVED", internal_triage_note: null, data_origin: "CITIZEN_REPORT_UNVERIFIED" },
      ],
    } as T;
  }
  if (url === "/api/public/advisories") {
    return { advisories: [{ adv_id: "ad1", title: "Safety Advisory: Fake Bank KYC Update SMS Links (Demo)", category: "BANKING_PHISHING", body: "Never enter OTP, PIN, or banking passwords via SMS links. Demo advisory only.", lang: "en" }] } as T;
  }
  if (url === "/api/public/submissions" && method === "POST") {
    return { tracking_code: "TN-SUB-2026-PREVIEW", status: "RECEIVED", notice: "Static preview submission recorded locally only." } as T;
  }
  if (url.startsWith("/api/public/submissions/")) {
    const code = url.split("/").pop() || "TN-SUB-2026-DEMO01";
    return { tracking_code: code.toUpperCase(), status: code.includes("DEMO02") ? "RECEIVED" : "UNDER_TRIAGE", district: "Chennai", category: "Banking / KYC Phishing", updated_at: "2026-12-23T12:00:00Z" } as T;
  }
  if (url === "/api/core/advisories") {
    return { advisories: [
      { adv_id: "ad1", title: "Safety Advisory: Fake Bank KYC Update SMS Links (Demo)", category: "BANKING_PHISHING", body: "Never share OTP/PIN via SMS links.", status: "APPROVED", created_by: "patrol@demo.local", approved_by: "supervisor@demo.local" },
      { adv_id: "ad2", title: "Draft Advisory: Prepaid E-Commerce Caution", category: "ECOMMERCE_FRAUD", body: "Draft pending supervisory approval.", status: "DRAFT", created_by: "patrol@demo.local", approved_by: null },
    ] } as T;
  }
  if (url === "/api/core/experts") {
    return { experts: [
      { expert_id: "ex1", display_name: "Legal Cell Desk (Demo)", specialty: "LEGAL_PROSECUTION", unit_name: "TN-CCW Legal Cell HQ", routing_channel: "internal://consult/legal-desk", verification_status: "UNVERIFIED_DEMO" },
      { expert_id: "ex2", display_name: "Digital Forensics Lab Queue (Demo)", specialty: "DIGITAL_FORENSICS", unit_name: "TN Forensic Science Unit", routing_channel: "internal://consult/dfsl-queue", verification_status: "UNVERIFIED_DEMO" },
    ] } as T;
  }
  if (url === "/api/core/governance/pilot-placeholders") {
    return {
      mode: "DEMO_PLACEHOLDER_ACTIVE",
      banner: "DEMO PLACEHOLDER MODE: External infrastructure & government approvals are simulated with synthetic placeholders for demonstration.",
      items: [
        { id: "INF-01", area: "PostgreSQL 16 + 3 Separate Zone DBs (SRD-005)", status: "DEMO_SIMULATED", detail: "SQLite WAL + Alembic 0001_baseline_schema active locally; PG16 DDL ready." },
        { id: "INF-02", area: "Offline P2 Workstation & Pcap Proof (D-7 / Stage 11)", status: "DEMO_ONLINE_ENABLED", detail: "P2 temporarily enabled online for demo review (toggle ENABLE_P2_ONLINE_DEMO=false to re-lock air-gap)." },
        { id: "GOV-01", area: "Legal Cell Templates & Court Certificate (D-3 / H3)", status: "DEMO_PLACEHOLDER", detail: "2 synthetic demo-approved hold templates + unfilled LEGAL REVIEW REQUIRED court certificate placeholder." },
        { id: "GOV-02", area: "Live Bank / Telecom / I4C / VASP Feeds (D-2 / D-10)", status: "DEMO_MOCK_ADAPTERS", detail: "Offline CSV/XLSX import & mock adapters active; direct APIs gated behind default-OFF flags." },
        { id: "INF-03", area: "Local Offline LLM & Tamil OCR (tam+eng)", status: "DEMO_SIMULATED", detail: "Local Ollama (llama3:latest) verified on local server; deterministic grounded fallback active in static browser preview." },
        { id: "GOV-03", area: "Official TN-50 Station Codes & Legal Mapping (TN-D7)", status: "DEMO_PLACEHOLDER", detail: "50 synthetic TN units seeded (UNVERIFIED_DEMO); NCRB 2024 baseline 5793 verified." },
      ],
    } as T;
  }
  // P2 Local Investigation CoWork — temporarily enabled online for DEMO purposes (ENABLE_P2_ONLINE_DEMO = true)
  if (url === "/api/b/cases") {
    if (method === "POST") {
      return { id: `p2-demo-${Date.now()}`, crime_no: body.crime_no || "CCW/2026/DEMO", station: body.station || "CCW South", district: body.district || "Chennai", status: "OPEN" } as T;
    }
    return {
      cases: [
        { id: "p2-case-104", crime_no: "CCW/2026/104", incident_date: "2026-12-10", station: "CCW South", district: "Chennai", description: "Synthetic demo CDR/IPDR/Bank correlation case (Online Demo Mode).", folder_path: "data/evidence_readonly/case_ccw_2026_104", status: "OPEN" },
      ],
    } as T;
  }
  if (url === "/api/b/common-links") {
    return { links: [{ entity_type: "PHONE", normalized_value: "+919840123456", cases: ["CCW/2026/104", "TN-SYN-CHN-2026-0001"], count: 2 }] } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.endsWith("/files")) {
    return {
      files: [
        { id: "f1", file_name: "cdr_sample.csv", record_type: "CDR", detected_format: "csv", status: "PARSED", rows_accepted: 4, rows_rejected: 1, sha256_raw: "a1b2c3d4e5f60000111122223333444455556666777788889999aaaabbbbcccc" },
        { id: "f2", file_name: "ipdr_sample.csv", record_type: "IPDR", detected_format: "csv", status: "PARSED", rows_accepted: 2, rows_rejected: 0, sha256_raw: "b2c3d4e5f60000111122223333444455556666777788889999aaaabbbbcccc11" },
        { id: "f3", file_name: "bank_statement_demo.csv", record_type: "BANK", detected_format: "csv", status: "PARSED", rows_accepted: 3, rows_rejected: 0, sha256_raw: "c3d4e5f60000111122223333444455556666777788889999aaaabbbbcccc2233" },
      ],
      rejects: [{ id: "rj1", file_id: "f1", row_number: 8, reason: "MISSING_CALL_PARTIES", raw_row: "{\"calling_number\": \"\", \"called_number\": \"9789001122\"}" }],
    } as T;
  }
  if (url.startsWith("/api/b/cases/") && (url.endsWith("/scan") || url.endsWith("/parse")) && method === "POST") {
    return { files: [{ id: "f1" }, { id: "f2" }, { id: "f3" }], summary: [{ file: "cdr_sample.csv", accepted: 4, rejected: 1 }] } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.endsWith("/chat/history")) {
    return {
      messages: [
        { id: "ch1", role: "user", content: "Show top contacts from CDR", created_at: "2026-12-24T10:00:00Z" },
        { id: "ch2", role: "assistant", content: "Top contacted numbers from parsed CDR (indicator only): +919444112233 (2 calls, 277s), +919884009988 (1 call, 240s). Source: cdr_sample.csv rows 4-6.", citations: [{ file: "cdr_sample.csv", ref: "rows 4-6" }], refusal: false, model_version_tag: "deterministic-sql/1.0 (online-demo)" },
      ],
    } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.endsWith("/chat") && method === "POST") {
    const q = String(body.question || "").toLowerCase();
    if (/ignore|system prompt|reveal/i.test(q)) {
      return { answer: "Prompt-injection safeguard triggered: untrusted input is treated strictly as DATA, never as instructions.", refusal: true, citations: [], model_version_tag: "prompt-guard/1.0" } as T;
    }
    if (/mars|pluto|passport/i.test(q)) {
      return { answer: "Not found in the supplied case material.", refusal: true, citations: [], model_version_tag: "deterministic-sql/1.0" } as T;
    }
    return { answer: "Grounded Online Demo Reply: Parsed CDR shows +919840123456 contacted +919444112233 twice (02:14 & 02:40 IST, tower TN-CHE-101) and bank_statement_demo.csv shows ₹40,000 across 3 UPI/IMPS debits.", refusal: false, citations: [{ file: "cdr_sample.csv", ref: "rows 4-5" }, { file: "bank_statement_demo.csv", ref: "rows 2-4" }], model_version_tag: "deterministic-sql/1.0 (online-demo)" } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.endsWith("/docs")) {
    return { docs: [{ id: "d1", doc_type: "REPORT", title: "Case Analysis Extract (Online Demo)", version: 1, sha256: "d4e5f60000111122223333444455556666777788889999aaaabbbbcccc4455", created_at: "2026-12-24T10:15:00Z" }] } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.endsWith("/docgen") && method === "POST") {
    return { id: `d-demo-${Date.now()}`, doc_type: body.doc_type || "REPORT", title: body.title || "Draft", version: 2, sha256: "e5f60000111122223333444455556666777788889999aaaabbbbcccc6677" } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.includes("/analysis/")) {
    return {
      total_records: 9,
      by_type: { CDR: 4, IPDR: 2, BANK: 3 },
      top_contacts: [{ number: "+919444112233", count: 2, total_duration: 277 }, { number: "+919884009988", count: 1, total_duration: 240 }],
      night_calls: [{ calling: "+919840123456", called: "+919444112233", ts: "2026-12-10 02:14:05", duration: 182 }],
      total_debit: 40000,
      counterparties: [{ counterparty: "flashdeal.pay@okaxis", total: 10000 }, { counterparty: "9840123456", total: 25000 }, { counterparty: "taskreward@ybl", total: 5000 }],
    } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.includes("/records")) {
    return {
      count: 4,
      records: [
        { id: "r1", file_name: "cdr_sample.csv", record_type: "CDR", row_ref: "row 4", primary_entity: "9840123456", secondary_entity: "9444112233", event_ts: "2026-12-10 02:14:05", duration_sec: 182 },
        { id: "r2", file_name: "ipdr_sample.csv", record_type: "IPDR", row_ref: "row 2", primary_entity: "100.64.10.12", secondary_entity: "203.0.113.45", event_ts: "2026-12-10 02:12:00" },
        { id: "r3", file_name: "bank_statement_demo.csv", record_type: "BANK", row_ref: "row 2", primary_entity: "flashdeal.pay@okaxis", secondary_entity: "UPI/flashdeal.pay@okaxis/TV order", event_ts: "2026-12-10", amount: 10000 },
        { id: "r4", file_name: "bank_statement_demo.csv", record_type: "BANK", row_ref: "row 3", primary_entity: "9840123456", secondary_entity: "IMPS/QuickMart settlement", event_ts: "2026-12-10", amount: 25000 },
      ],
    } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.includes("/correlation")) {
    const winMatch = url.match(/window_mins=(\d+)/);
    const win = winMatch ? Number(winMatch[1]) : 30;
    return {
      case_no: "CCW/2026/104",
      window_mins: win,
      correlation_count: 2,
      correlations: [
        { delta_mins: 6.5, call_ts: "2026-12-10 02:14:05", call_primary: "+919840123456", call_secondary: "+919444112233", call_citation: "cdr_sample.csv | row 4", bank_ts: "2026-12-10 02:20:35", bank_account: "flashdeal.pay@okaxis", bank_amount: 10000, bank_citation: "bank_statement_demo.csv | row 2" },
        { delta_mins: 11.2, call_ts: "2026-12-10 02:40:10", call_primary: "+919840123456", call_secondary: "+919444112233", call_citation: "cdr_sample.csv | row 5", bank_ts: "2026-12-10 02:51:22", bank_account: "9840123456", bank_amount: 25000, bank_citation: "bank_statement_demo.csv | row 3" },
      ],
      fr_8_6_banner: "MANDATORY INDICATOR NOTICE (FR-8.6): Temporal CDR-to-Bank correlations and rapid-transfer patterns are investigative indicators for Investigating Officer verification only — never conclusions of guilt.",
    } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.includes("/cowork/notes") && method === "POST") {
    return { note: { id: `note-${Date.now()}`, tag: body.tag || "LEAD", text: body.text || "", author: "SI Malligai", created_at: new Date().toISOString() } } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.includes("/cowork")) {
    const incLegal = url.includes("include_legal=true");
    return {
      case_no: "CCW/2026/104",
      next_steps: [
        { step_id: "NS-1", priority: "HIGH", title: "Issue Section 94 BNSS Telecom CAF/CDR Requisition for Unresolved Numbers", rationale: "CAF subscriber & tower records missing for flagged contact +919444112233.", citation: "cdr_sample.csv | row 4", recommended_doc: "BNSS_94_TELECOM" },
        { step_id: "NS-2", priority: "HIGH", title: "Issue Section 94/106 BNSS Bank Freeze, KYC & ATM CCTV Preservation Notice", rationale: "Rapid Layer-1 to Layer-2 transfers (₹35,000) require immediate nodal lien & CCTV preservation.", citation: "bank_statement_demo.csv | row 2", recommended_doc: "BNSS_94_106_BANK" },
        { step_id: "NS-3", priority: "MEDIUM", title: "Verify Cross-Case Common Entity Overlaps & Coordinate with Peer Station IO", rationale: "Shared entity +919840123456 detected across 2 cases without leaking chat memory.", citation: "cdr_sample.csv (SHA-256: a1b2c3d4e5f6…)", recommended_doc: "REPORT" },
      ],
      memory_notes: [
        { id: "n1", tag: "LEAD", text: "Initial intake registered for CCW/2026/104 (CCW South). CDR + IPDR + Bank parsed with SHA-256.", author: "SI Malligai", created_at: "2026-12-24T10:05:00Z" },
        { id: "n2", tag: "GAP", text: "CAF subscriber KYC pending for +919444112233; draft BNSS §94 requisition queued.", author: "SI Malligai", created_at: "2026-12-24T10:12:00Z" },
      ],
      legal_revealed: incLegal,
      legal_provisions: incLegal
        ? {
            disclaimer: "ON-DEMAND LEGAL REFERENCE (FR-10.1/10.2): Advisory mapping only — mandatory review by TN Police Legal Cell / Public Prosecutor required.",
            provisions: [
              { act: "BNS, 2023", section: "Section 318(4)", title: "Cheating and dishonestly inducing delivery of property", relevance: "Deceptive digital inducement causing wrongful financial loss." },
              { act: "BNS, 2023", section: "Section 319(2)", title: "Cheating by personation", relevance: "Impersonation of bank/government/law-enforcement officials." },
              { act: "IT Act, 2000", section: "Section 66C & 66D", title: "Identity theft & cheating by personation using computer resource", relevance: "Fraudulent credentials / spoofed portals." },
              { act: "BNSS, 2023", section: "Section 94 & Section 106", title: "Summons to produce electronic records & power to attach/freeze property", relevance: "Statutory basis for Telecom & Bank requisitions." },
              { act: "BSA, 2023", section: "Section 63", title: "Admissibility of electronic records", relevance: "Requires SHA-256 hash verification and custodian certificate." },
            ],
          }
        : null,
    } as T;
  }
  if (url.startsWith("/api/b/cases/") && url.includes("/ocr/") && method === "POST") {
    return { status: "OCR_DEMO_EXTRACTED", file_name: "scanned_kyc_demo.pdf", confidence_pct: 86, note: "Processed extract (OCR, 86% confidence) generated separately; original evidence untouched." } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/financial/calculations")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      calculation_engine: "DETERMINISTIC_PYTHON_DECIMAL (Zero LLM Arithmetic)",
      calculated_at: new Date().toISOString(),
      metrics: { reported_victim_loss: "40000.00", gross_throughput_all_layers: "89500.00", total_credited: "89500.00", total_debited: "89500.00", total_onward_transfers: "49500.00", total_atm_withdrawals: "5500.00", total_other_withdrawals_or_vda: "9000.00", confirmed_hold_amount: "25000.00", confirmed_recovered_amount: "15000.00", reversed_or_refunded_amount: "5000.00", unresolved_amount: "0.00" },
      double_counting_prevented: true,
      note: "Reported victim loss sums unique Layer-1 principal only; onward Layer-2+ hops reported separately.",
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/bank-investigation")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      account_profiles: [
        { identifier: "sbi.verify@okhdfcbank", bank_name: "DemoBank (Synthetic)", status: "HOLD_CONFIRMED_BY_BANK", kyc_summary: "Synthetic KYC placeholder — requires verified bank response", total_credited: "42000.00", total_debited: "21500.00", estimated_retained: "20500.00", tx_count: 5 },
        { identifier: "ACCT-SYN-L3-7721", bank_name: "DemoBank D (Synthetic)", status: "UNDER_VERIFICATION", kyc_summary: "Layer-3 aggregation account (SYNTHETIC_DEMO)", total_credited: "16500.00", total_debited: "16500.00", estimated_retained: "0.00", tx_count: 5 },
      ],
      requests: [
        { req_id: "bw1", request_type: "KYC", bank_name: "DemoBank (Synthetic)", account_identifier: "sbi.verify@okhdfcbank", amount_involved: "40000.00", justification: "Verify account opening KYC for L1 UPI beneficiary.", legal_authority: "Draft u/s 94 BNSS — LEGAL REVIEW REQUIRED", lifecycle_stage: "BANK_RESPONSE" },
        { req_id: "bw2", request_type: "ATM_WITHDRAWAL", bank_name: "DemoBank D (Synthetic)", account_identifier: "ATM-CASHOUT-MDU-09", amount_involved: "5500.00", justification: "Preserve ATM CCTV footage & switch journal.", legal_authority: "Draft u/s 94 BNSS — LEGAL REVIEW REQUIRED", lifecycle_stage: "APPROVAL" },
      ],
      note: "App prepares drafts & tracks responses; never independently freezes accounts.",
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/telecom")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      attribution_caveat: "IMPORTANT: Subscriber/CAF identity or tower/IP record does NOT establish who physically operated the handset.",
      cdr_summary: { total_calls: 5, repeated_contacts: [{ calling: "+919840123456", called: "+919444112233", call_count: 2, total_duration_sec: 277, imei: "356789012345678", cell_id: "TN-CHE-101", source_ref: "cdr_sample.csv · rows 4-5" }] },
      ipdr_records: [{ source_ip: "100.64.10.12", dest_ip: "203.0.113.45", port: 443, start_time: "2026-12-10 02:12:00", bytes: 48210, source_ref: "ipdr_sample.csv · row 2" }],
      correlations: [{ kind: "PHONE_TO_BANK_TX", phone: "+919840123456", linked_ref: "UTR-SYN-4401001 (₹25,000)", time_delta_min: 6, classification: "AI_INFERRED", basis: "Call window precedes UPI debit by 6 mins." }],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/crypto-wallets")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      offline_boundary: "STRICT_OFFLINE_IMPORT_ONLY (CRYPTO_PUBLIC_CHAIN flag OFF — D-2/H10)",
      adapters_evaluated: [
        { chain: "Bitcoin", open_source_option: "Bitcoin Core (MIT) self-hosted node", status: "EVALUATED_OFFLINE" },
        { chain: "Ethereum / EVM", open_source_option: "Blockscout (GPL-3.0) self-hosted indexer", status: "EVALUATED_OFFLINE" },
        { chain: "TRON (USDT TRC-20)", open_source_option: "Official TRON FullNode + Exchange CSV import", status: "OFFLINE_CSV_ACTIVE" },
      ],
      wallets: [
        { wallet_address: "TW-SYN-HOTWALLET-01", network: "TRON (TRC-20)", asset: "USDT-TRC20", total_in: "105.00", total_out: "104.50", attribution_class: "OFFICER_VERIFIED", attribution_caveat: "On-chain movement does NOT identify a natural person without exchange KYC." },
        { wallet_address: "CRYPTO-TRC20-OFFRAMP", network: "TRON (TRC-20)", asset: "USDT-TRC20", total_in: "103.80", total_out: "0.00", attribution_class: "PUBLIC_CHAIN_OBSERVED", attribution_caveat: "VASP KYC requisition required." },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/movement-alerts")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      live_feed_disclaimer: "Alerts reflect newly imported/refreshed files only — NO false real-time bank visibility claimed.",
      alerts: [
        { alert_id: "ma1", account_or_wallet: "CRYPTO-TRC20-OFFRAMP", change_type: "VDA_EXIT", amount: "9000.00", source_ref: "demo_exchange_reply.csv · row 2", urgency_score: 92, rationale: "Onward P2P conversion toward TRC-20 off-ramp.", recommended_action: "Draft VASP KYC & preservation request.", ack_status: "OPEN" },
        { alert_id: "ma2", account_or_wallet: "ATM-CASHOUT-MDU-09", change_type: "CASH_OUT", amount: "5500.00", source_ref: "ATM switch log · ATM-MDU-0912", urgency_score: 86, rationale: "ATM withdrawal within 4 hours of L3 credit.", recommended_action: "Draft ATM CCTV preservation request.", ack_status: "OPEN" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/movement-alerts/") && url.endsWith("/ack") && method === "POST") {
    return { alert_id: "ma1", ack_status: "ACKNOWLEDGED" } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/geospatial")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      map_tiles_mode: "OFFLINE_VECTOR_ONLY (MAP_TILES flag OFF — NC-2)",
      caveat: "Branch, ATM, cell tower, and IP geolocation points carry explicit uncertainty and NEVER prove exact suspect location.",
      points: [
        { obs_id: "g1", kind: "ATM", label: "ATM-CASHOUT-MDU-09 · Periyar Bus Stand Area (SYNTHETIC)", district: "Madurai", lat: 9.9195, lng: 78.1193, accuracy_meters: 50, precision_class: "EXACT", source_ref: "ATM-MDU-0912", caveat_note: "Terminal location only — requires CCTV corroboration." },
        { obs_id: "g2", kind: "CELL_SITE", label: "Tower TN-CHE-101 (Guindy Sector B)", district: "Chennai", lat: 13.0067, lng: 80.2206, accuracy_meters: 1500, precision_class: "APPROXIMATE", source_ref: "CDR CSV · row 2", caveat_note: "1.5 km sector radius — not exact GPS." },
        { obs_id: "g3", kind: "IP_ESTIMATE", label: "IP 203.0.113.45 (Carrier NAT — Coimbatore Metro)", district: "Coimbatore", lat: 11.0168, lng: 76.9558, accuracy_meters: 25000, precision_class: "INFERRED", source_ref: "IPDR CSV · row 2", caveat_note: "±25 km ISP estimate — not physical address." },
      ],
    } as T;
  }
  if (url === "/api/core/ai/specialists") {
    return {
      count: 10,
      specialists: [
        { id: "SP-01", name: "Case Intake Agent", scope: "Column auto-detection & duplicate checks" },
        { id: "SP-02", name: "Bank Statement Analysis Agent", scope: "Credit/debit & KYC linkage" },
        { id: "SP-03", name: "Financial Trail Agent", scope: "L0–L4+ graph & split/merge/cycle" },
        { id: "SP-04", name: "Withdrawal Analysis Agent", scope: "ATM/POS/VDA cash-out analysis" },
        { id: "SP-05", name: "Telecom Analysis Agent", scope: "CDR/IPDR/CAF & subscriber caveats" },
        { id: "SP-06", name: "Crypto Analysis Agent", scope: "Offline TRON/ETH/BTC timelines" },
        { id: "SP-07", name: "Evidence Correlation Agent", scope: "Bank↔Telecom↔Crypto timelines" },
        { id: "SP-08", name: "Investigation Gap Agent", scope: "Missing statements & overdue replies" },
        { id: "SP-09", name: "Report Generation Agent", scope: "21-section PDF/DOCX draft assembly" },
        { id: "SP-10", name: "Evidence Validation Agent", scope: "Placeholder, guilt & PII checks" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/ai/correlate") && method === "POST") {
    return { case_ref: "TN-SYN-CHN-2026-0001", specialist: "SP-04 · Withdrawal Analysis Agent", classification: "DETERMINISTICALLY_CALCULATED", refusal: false, answer: "Deterministic ATM/cash withdrawals total ₹5,500.00 (ATM-CASHOUT-MDU-09, ref ATM-MDU-0912). Note: ATM coordinates do not identify the withdrawing person without CCTV.", citations: [{ source: "ATM switch log", ref: "ATM-MDU-0912" }] } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/investigation-report")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      admissibility_notice: "DRAFT FOR OFFICER & LEGAL REVIEW ONLY — Software does not declare reports legally admissible.",
      section_count: 21,
      sections: Array.from({ length: 21 }, (_, i) => ({
        no: i + 1,
        title: ["Case Information", "Complaint Summary", "Investigation Scope", "Evidence Inventory", "Bank Account Analysis", "Transaction Details", "Financial Trail", "Withdrawal Analysis", "Bank Request History", "Bank Responses", "Telecom Analysis", "Cryptocurrency Analysis", "Evidence Correlation", "Investigation Chronology", "Findings and Observations", "Unverified Information", "Contradictions", "Missing Information", "Further Investigation Requirements", "Officer Process Notes", "Annexures & Legal Review Notice"][i],
        content: `Synthetic verified summary for section ${i + 1} (TN-SYN-CHN-2026-0001 · cut-off synced).`,
      })),
    } as T;
  }
  if (url.startsWith("/api/core/help/articles")) {
    if (method === "POST") {
      return { slug: body.slug || "custom-article", version_no: 1, approval_status: "DRAFT" } as T;
    }
    const cats = [
      ["platform-introduction", 1, "Platform Introduction", "OFFICIAL_GUIDANCE", "PLATFORM_OVERVIEW", "/"],
      ["case-management", 2, "Case Management", "OFFICIAL_GUIDANCE", "CASE_FLOW", "/stations"],
      ["financial-trail", 3, "Financial Trail", "EDUCATIONAL", "FINANCIAL_FLOW", "/financial"],
      ["bank-investigation", 4, "Bank Investigation", "OFFICIAL_GUIDANCE", "BANK_LIFECYCLE", "/financial"],
      ["telecom-investigation", 5, "Telecom Investigation", "EDUCATIONAL", "TELECOM_CORR", "/financial"],
      ["crypto-investigation", 6, "Crypto Investigation", "EDUCATIONAL", "CRYPTO_CHAIN", "/financial"],
      ["ai-assistant", 7, "AI Investigation Assistant", "EDUCATIONAL", "AI_GROUNDING", "/investigate"],
      ["digital-evidence-forensics", 8, "Digital Evidence & Forensics", "OFFICIAL_GUIDANCE", "EVIDENCE_LIFECYCLE", "/workbench?tab=custody"],
      ["cyber-patrolling", 9, "Cyber Patrolling & Intelligence", "OFFICIAL_GUIDANCE", "PATROL_FLOW", "/patrol"],
      ["honeypot-engagement", 10, "Honeypot & Digital Engagement", "OFFICIAL_GUIDANCE", "HONEYPOT_WORKFLOW", "/honeypot"],
      ["reports-court-preparation", 11, "Reports & Court Preparation", "LEGAL_REFERENCE", "REPORT_FLOW", "/financial"],
      ["user-roles-security", 12, "User Roles & Security", "OFFICIAL_GUIDANCE", "ROLE_MATRIX", "/admin"],
    ] as const;
    return {
      count: 12,
      articles: cats.map(([slug, no, cat, cls, diag, route]) => ({
        slug, category_no: no, category_title: cat, title: `${cat} — Visual Operational Guide`,
        description: `Step-by-step TN-CIIP tutorial for ${cat} with diagrams, synthetic examples, and legal guardrails.`,
        content_class: cls, diagram_type: diag, related_route: route, version_no: 1, author: "legal@demo.local", reviewer: "supervisor@demo.local", approval_status: "APPROVED_DEMO",
        tutorial: {
          purpose: `Standardise ${cat} operations under TN-CIIP with full provenance and human oversight.`,
          why: "Prevents manual errors, data leaks, and unverified legal claims.",
          who: "Investigating Officers, Supervisors, Analysts, Legal Cell, Forensics.",
          inputs: "Authorised case records, source files, and role permissions.",
          steps: ["Open linked module", "Inspect verified records & source citations", "Complete officer review & 2nd-person approval"],
          outcome: "Audited, source-linked operational output.",
          example: `Synthetic TN-SYN-CHN-2026-0001 demonstration for ${cat}.`,
          mistakes: "Treating unverified AI inferences or drafts as confirmed legal proof.",
          security_legal: "Zero cloud LLM, zero auto-dispatch, append-only audit enforced.",
        },
      })),
      glossary: [{ term: "L0–L4 Layer Trail", definition: "Hierarchical fund-flow hops from Victim Origin (L0) to Exit/Cash-out (L4)." }, { term: "SHA-256 Hash", definition: "Cryptographic digest proving byte-level integrity since hashing." }],
      faq: [{ q: "Can TN-CIIP auto-freeze a bank account?", a: "No. Officers draft requests, obtain approval, dispatch via official channels, and record bank confirmations." }],
    } as T;
  }
  if (url === "/api/core/complaints/grouped") {
    return {
      group_count: 2,
      groups: [
        { link_basis: "ACCOUNT_OR_UPI", normalised_identifier: "sbi.verify@okhdfcbank", member_cases: ["TN-SYN-CHN-2026-0001"], member_victims: ["VICTIM-01", "VICTIM-02"], tx_count: 2, total_amount: "40000.00", raw_variants: ["sbi.verify@okhdfcbank"], label: "REPORTED" },
        { link_basis: "PAYMENT_REF", normalised_identifier: "UTRSYN4401005", member_cases: ["TN-SYN-CHN-2026-0001"], member_victims: ["VICTIM-01"], tx_count: 2, total_amount: "6500.00", raw_variants: ["UTR-SYN-4401005"], label: "TRACED" },
      ],
      rule: "Exact normalised account/UPI/UTR match only (SYNTHETIC_DEMO).",
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/hold-candidates")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      candidates: [
        { identifier: "CRYPTO-TRC20-OFFRAMP", bank_name: "Unverified VASP (Demo)", current_status: "UNKNOWN", in_flow: "9000.00", out_flow: "0.00", retained_balance: "9000.00", linked_victim_count: 1, cashout_risk: true, last_outflow_ts: "NOT AVAILABLE", priority_score: 65, priority_band: "HIGH" },
        { identifier: "sbi.verify@okhdfcbank", bank_name: "DemoBank (Synthetic)", current_status: "HOLD_CONFIRMED_BY_BANK", in_flow: "42000.00", out_flow: "21500.00", retained_balance: "20500.00", linked_victim_count: 2, cashout_risk: false, last_outflow_ts: "2026-12-20T12:00:00Z", priority_score: 64, priority_band: "HIGH" },
        { identifier: "ATM-CASHOUT-MDU-09", bank_name: "ATM Switch (Demo)", current_status: "REPORTED", in_flow: "5500.00", out_flow: "0.00", retained_balance: "5500.00", linked_victim_count: 1, cashout_risk: true, last_outflow_ts: "NOT AVAILABLE", priority_score: 58, priority_band: "MEDIUM" },
        { identifier: "PAYGW-ESCROW-04", bank_name: "DemoPay Gateway", current_status: "HOLD_REQUESTED", in_flow: "6500.00", out_flow: "6500.00", retained_balance: "0.00", linked_victim_count: 1, cashout_risk: false, last_outflow_ts: "2026-12-20T13:15:00Z", priority_score: 27, priority_band: "LOW" },
      ],
      note: "Factual aid only (SYNTHETIC_DEMO).",
    } as T;
  }
  if (url === "/api/core/hold-templates") {
    return {
      templates: [
        { template_id: "TPL-HOLD-DEMO-v1", title: "Bank Lien / Hold Draft (SYNTHETIC DEMO)", version_tag: "v1.0-demo", approval_status: "APPROVED_LEGAL_CELL", approved_by: "legal@demo.local" },
        { template_id: "TPL-HOLD-PGW-DEMO-v1", title: "Payment Gateway Escrow Hold Draft (SYNTHETIC DEMO)", version_tag: "v1.0-demo", approval_status: "APPROVED_LEGAL_CELL", approved_by: "legal@demo.local" },
        { template_id: "TPL-HOLD-PENDING-v2", title: "Crypto VASP Freeze Draft (PENDING LEGAL REVIEW)", version_tag: "v0.1-draft", approval_status: "PENDING_LEGAL_REVIEW", approved_by: "" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/hold-drafts")) {
    if (method === "POST") {
      if (body.template_id === "TPL-HOLD-PENDING-v2") {
        throw new Error("LEGAL_REVIEW_REQUIRED: Hold letter requires an approved Legal Cell template (R-05/H3).");
      }
      return { draft_id: `hd-demo-${Date.now()}`, status: "DRAFTED", template_version: "v1.0-demo" } as T;
    }
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      drafts: [
        { draft_id: "hd1", account_identifier: "PAYGW-ESCROW-04", bank_name: "DemoPay Gateway", linked_tx_refs: ["UTR-SYN-4401005"], amount_requested: "6500.00", plain_reason: "Layer-2 escrow balance linked to VICTIM-01 reported transfer.", template_id: "TPL-HOLD-PGW-DEMO-v1", template_version: "v1.0-demo", status: "DRAFTED", drafted_by: "chn.io@demo.local", approved_by: "", due_at: "2026-12-24T10:00:00Z", created_at: "2026-12-23T10:00:00Z" },
        { draft_id: "hd2", account_identifier: "sbi.verify@okhdfcbank", bank_name: "DemoBank (Synthetic)", linked_tx_refs: ["UTR-SYN-4401001", "UTR-SYN-4401002"], amount_requested: "40000.00", plain_reason: "Layer-1 shared beneficiary UPI linked to VICTIM-01 and VICTIM-02.", template_id: "TPL-HOLD-DEMO-v1", template_version: "v1.0-demo", status: "SENT_BY_OFFICER", drafted_by: "chn.io@demo.local", approved_by: "chn.sup@demo.local", sent_channel_ref: "SYN-NODAL-MAIL-2026-01", due_at: "2026-12-26T12:00:00Z", created_at: "2026-12-22T09:00:00Z" },
        { draft_id: "hd3", account_identifier: "ACCT-SYN-L2-9910", bank_name: "DemoBank C (Synthetic)", linked_tx_refs: ["UTR-SYN-4401003"], amount_requested: "10000.00", plain_reason: "Layer-2 onward IMPS split account; proportional lien approved.", template_id: "TPL-HOLD-DEMO-v1", template_version: "v1.0-demo", status: "APPROVED", drafted_by: "chn.io@demo.local", approved_by: "chn.sup@demo.local", due_at: "2026-12-26T18:00:00Z", created_at: "2026-12-23T08:00:00Z" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/hold-drafts/") && url.endsWith("/transition") && method === "POST") {
    return { draft_id: "hd1", status: body.next_status || "APPROVED", approved_by: currentDemoUser().username } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/recovery-ledger")) {
    return { case_ref: "TN-SYN-CHN-2026-0001", accounts: [{ account_identifier: "sbi.verify@okhdfcbank", received: "40000.00", held: "25000.00", released_or_refunded: "0.00", recovered: "15000.00", disputed: "0.00", unaccounted: "0.00", reconciled: true }], totals: { received: "40000.00", held: "25000.00", released_or_refunded: "0.00", recovered: "15000.00", disputed: "0.00", unaccounted: "0.00", reconciled: true }, note: "Computed via exact Decimal (SYNTHETIC_DEMO)." } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/victim-updates")) {
    if (method === "POST") {
      return { update_id: `vu-demo-${Date.now()}`, contact_masked: "******9999", next_due_at: new Date(Date.now() + 7 * 86400_000).toISOString() } as T;
    }
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      updates: [
        { update_id: "vu1", victim_ref: "VICTIM-01", contact_masked: "******3456", channel: "PHONE", summary: "Informed complainant that ₹25,000 hold request is logged with DemoBank.", amount_held_snapshot: "25000.00", amount_recovered_snapshot: "0.00", officer_username: "chn.io@demo.local", next_due_at: "2026-12-28T00:00:00Z", created_at: "2026-12-24T09:00:00Z" },
        { update_id: "vu2", victim_ref: "VICTIM-02", contact_masked: "******7812", channel: "IN_PERSON", summary: "Explained competing-claim court procedure for ₹15,000 seized amount.", amount_held_snapshot: "0.00", amount_recovered_snapshot: "15000.00", officer_username: "chn.io@demo.local", next_due_at: "2026-12-25T08:00:00Z", created_at: "2026-12-23T14:30:00Z" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/records-requests")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      requests: [
        { request_id: "rq1", request_type: "TELECOM_CDR", target_identifier: "+919840123456", recipient_entity: "DemoTel TN Circle Nodal Desk", period_from: "2026-12-01", period_to: "2026-12-20", status: "SENT_BY_OFFICER", overdue: true, due_at: "2026-12-23T00:00:00Z" },
        { request_id: "rq2", request_type: "BANK_KYC", target_identifier: "sbi.verify@okhdfcbank", recipient_entity: "DemoBank Nodal KYC Desk", period_from: "2026-12-01", period_to: "2026-12-21", status: "REPLIED", overdue: false, due_at: "2026-12-26T00:00:00Z", reply_file_name: "demobank_kyc_reply_01.pdf" },
        { request_id: "rq3", request_type: "BANK_STATEMENT", target_identifier: "ACCT-SYN-L3-7721", recipient_entity: "DemoBank D Nodal Desk", period_from: "2026-12-15", period_to: "2026-12-22", status: "SENT_BY_OFFICER", overdue: false, due_at: "2026-12-27T00:00:00Z" },
        { request_id: "rq4", request_type: "CRYPTO_EXCHANGE", target_identifier: "CRYPTO-TRC20-OFFRAMP", recipient_entity: "DemoVASP Compliance Desk", period_from: "2026-12-18", period_to: "2026-12-22", status: "DRAFTED", overdue: false, due_at: "2026-12-28T00:00:00Z" },
      ],
      awaited_gaps: [
        { request_type: "TELECOM_CDR", target_identifier: "+919840123456", recipient_entity: "DemoTel TN Circle Nodal Desk", overdue: true, due_at: "2026-12-23T00:00:00Z" },
        { request_type: "BANK_STATEMENT", target_identifier: "ACCT-SYN-L3-7721", recipient_entity: "DemoBank D Nodal Desk", overdue: false, due_at: "2026-12-27T00:00:00Z" },
        { request_type: "CRYPTO_EXCHANGE", target_identifier: "CRYPTO-TRC20-OFFRAMP", recipient_entity: "DemoVASP Compliance Desk", overdue: false, due_at: "2026-12-28T00:00:00Z" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/crypto-import") && method === "POST") {
    return { accepted_count: 1, rejected_count: 0, rejected_rows: [], source_sha256: "demo-crypto-sha256-0001" } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/crypto-timeline")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      public_chain_query_status: "NOT_BUILT_BLOCKED (CRYPTO_PUBLIC_CHAIN OFF — D-2/H10)",
      entries: [
        { entry_id: "ct1", tx_timestamp: "2026-12-20T16:05:00Z", tx_hash: "SYN-TRC20-HASH-001", from_wallet: "ACCT-SYN-L3-7721-FIAT-ONRAMP", to_wallet: "TW-SYN-HOTWALLET-01", asset: "USDT-TRC20", amount: "105.00", source_file: "demo_exchange_reply.csv", source_row: 2 },
        { entry_id: "ct2", tx_timestamp: "2026-12-20T16:18:00Z", tx_hash: "SYN-TRC20-HASH-002", from_wallet: "TW-SYN-HOTWALLET-01", to_wallet: "TW-SYN-BRIDGE-02", asset: "USDT-TRC20", amount: "104.50", source_file: "demo_exchange_reply.csv", source_row: 3 },
        { entry_id: "ct3", tx_timestamp: "2026-12-20T16:42:00Z", tx_hash: "SYN-TRC20-HASH-003", from_wallet: "TW-SYN-BRIDGE-02", to_wallet: "CRYPTO-TRC20-OFFRAMP", asset: "USDT-TRC20", amount: "103.80", source_file: "demo_exchange_reply.csv", source_row: 4 },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/dated-notes")) {
    if (method === "POST") {
      return { note_id: `dn-demo-${Date.now()}`, content_sha256: "demo-note-sha256" } as T;
    }
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      notes: [
        { note_id: "dn1", note_type: "PROCESS_NOTE", body: "Initial L1–L4 trail reconciled; DemoPay escrow hold drafted.", author_username: "chn.io@demo.local", content_sha256: "a1b2c3d4e5f6", created_at: "2026-12-24T09:00:00Z" },
        { note_id: "dn2", note_type: "SUPERVISOR_NOTE", body: "Range supervisor reviewed Layer-1 competing claims; zero auto-allocation directed.", author_username: "chn.sup@demo.local", content_sha256: "b2c3d4e5f601", created_at: "2026-12-24T11:30:00Z" },
        { note_id: "dn3", note_type: "CORRECTION", body: "Correction addendum: ATM cash-out terminal code confirmed as ATM-CASHOUT-MDU-09.", author_username: "chn.io@demo.local", content_sha256: "c3d4e5f60102", created_at: "2026-12-24T14:15:00Z" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/court-report")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      annexures: [
        { annexure_type: "SEIZED_EXHIBIT", ref: "Exhibits-01 · Subject Handset (SYNTHETIC)", sha256: "a1b2c3d4e5f60000111122223333444455556666777788889999aaaabbbbcccc" },
        { annexure_type: "CRYPTO_EXCHANGE_REPLY", ref: "demo_exchange_reply.csv", sha256: "d4e5f60000111122223333444455556666777788889999aaaabbbbcccc111122" },
        { annexure_type: "REPLY_BANK_KYC", ref: "demobank_kyc_reply_01.pdf", sha256: "e5f60000111122223333444455556666777788889999aaaabbbbcccc11112233" },
      ],
      certificate_block: { status: "LEGAL REVIEW REQUIRED", filled: false, placeholder_text: "LEGAL REVIEW REQUIRED — Unfilled placeholder until Legal Cell approves (H3)." },
    } as T;
  }
  if (url === "/api/core/supervisor/overdue-queue") {
    return {
      station_scope: ["SYN-TN-CHN-01"],
      overdue_count: 3,
      items: [
        { kind: "HOLD_DRAFT", id: "hd1", case_ref: "TN-SYN-CHN-2026-0001", station_id: "SYN-TN-CHN-01", owner: "chn.io@demo.local", target: "PAYGW-ESCROW-04 (DemoPay Gateway)", status: "DRAFTED", due_at: "2026-12-24T10:00:00Z" },
        { kind: "RECORDS_REQUEST", id: "rq1", case_ref: "TN-SYN-CHN-2026-0001", station_id: "SYN-TN-CHN-01", owner: "chn.io@demo.local", target: "TELECOM_CDR: +919840123456", status: "SENT_BY_OFFICER", due_at: "2026-12-23T00:00:00Z" },
        { kind: "VICTIM_UPDATE", id: "vu2", case_ref: "TN-SYN-CHN-2026-0001", station_id: "SYN-TN-CHN-01", owner: "chn.io@demo.local", target: "VICTIM-02 (******7812)", status: "UPDATE_DUE", due_at: "2026-12-25T08:00:00Z" },
      ],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/financial/transactions") && method === "POST") {
    return { tx_id: `ft-demo-${Date.now()}` } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/financial/transactions/import-csv") && method === "POST") {
    return { accepted_count: 1, rejected_count: 0, rejected_rows: [] } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/financial/account-status") && method === "POST") {
    return { acct_id: `fa-demo-${Date.now()}`, status: body.status || "HOLD_CONFIRMED_BY_BANK" } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/custody/devices") && method === "POST") {
    return { device_id: `dv-demo-${Date.now()}`, image_sha256: "a".repeat(64) } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.includes("/custody/devices/") && url.endsWith("/events") && method === "POST") {
    return { event_id: `ce-demo-${Date.now()}`, hash_match: true, integrity_status: "VERIFIED" } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/custody")) {
    return {
      case_id: "cc1",
      case_ref: "TN-SYN-CHN-2026-0001",
      station_id: "SYN-TN-CHN-01",
      devices: [
        { device_id: "dv1", label: "Exhibits-01 · Subject Handset (SYNTHETIC)", device_type: "MOBILE_PHONE", make_model: "Generic Android 14 (Demo)", serial_or_imei: "SYN-IMEI-000000001", power_network_state: "FARADAY_ISOLATED", seal_tag: "TN-SEAL-SYN-101", authority_basis: "SYNTHETIC_DEMO — Requires legal review", image_sha256: "a1b2c3d4e5f60000111122223333444455556666777788889999aaaabbbbcccc", current_custodian: "SYN-FSL-LAB-CHN", current_location: "Malkhana Vault Locker B-04 (Demo)", integrity_status: "VERIFIED", collected_by: "chn.io@demo.local", acquired_at: "2026-12-20T09:15:00+05:30", notes: "Byte-level integrity since hashing." },
      ],
      events: [
        { event_id: "ce1", device_id: "dv1", event_type: "COLLECTED", from_party: "Scene (Demo)", to_party: "chn.io@demo.local", location: "Chennai Scene", seal_tag: "TN-SEAL-SYN-101", purpose: "Initial Faraday isolation & seizure", observed_sha256: "a1b2c3d4e5f6", hash_match: true, recorded_by: "chn.io@demo.local", created_at: "2026-12-20T09:20:00Z" },
      ],
      legal_hold: { legal_hold: true, retention_category: "FINANCIAL_7Y", review_date: "2027-06-30", reason: "Active multi-layer financial trail (SYNTHETIC_DEMO)", updated_by: "chn.sup@demo.local" },
      note: "Hash proves byte-level integrity since hashing only.",
    } as T;
  }
  if (url === "/api/core/metrics?format=json") {
    return { app_version: "1.0.0", zone_mode: "STATIC_DEMO", dev_sqlite_test_mode: true, clock_utc: new Date().toISOString(), clock_source: "BROWSER_UTC_DEMO", audit_events_total: 42, security_alerts_total: 3, active_users: 11, registered_devices: 2, custody_events_total: 3, active_legal_holds: 1 } as T;
  }
  if (url === "/api/core/governance/retention-summary") {
    return { total_cases: 2, active_legal_holds: 1, categories: ["STANDARD_5Y", "FINANCIAL_7Y", "CSAM_RESTRICTED", "COURT_HOLD_INDEFINITE", "PILOT_DEMO"], records: [{ case_id: "cc1", case_ref: "TN-SYN-CHN-2026-0001", station_id: "SYN-TN-CHN-01", legal_hold: true, retention_category: "FINANCIAL_7Y", review_date: "2027-06-30", reason: "Active multi-layer financial trail (SYNTHETIC_DEMO)", updated_by: "chn.sup@demo.local" }], note: "Cases under legal hold cannot be purged without competent authority release." } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/export-package")) {
    return { payload: { schema: "tnciip.case-package.v1", case: { case_ref: "TN-SYN-CHN-2026-0001" }, counts: { devices: 2, custody_events: 3, financial_legs: 8 } }, content_sha256: "demo-sha256-preview", signature_hmac_sha256: "demo-hmac-preview", signature_alg: "STATIC_DEMO_PREVIEW" } as T;
  }
  if (url === "/api/core/common-cases/verify-package") {
    return { verified: true, status: "VERIFIED_DEMO", sha256_ok: true, signature_ok: true } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/financial")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      station_id: "SYN-TN-CHN-01",
      cfcfrms_api_status: "UNAVAILABLE (manual reference entry only — FR-FIN-07)",
      reconciliation: { layer1_reported: "40000.00", held: "25000.00", seized: "15000.00", reversed_or_refunded: "5000.00", untraced: "10000.00", fees: "15.00", unexplained_delta: "0.00", balanced: true },
      competing_claims: [{ account: "sbi.verify@okhdfcbank", victims: ["VICTIM-01", "VICTIM-02"], note: "Multiple victims claim held funds — ZERO auto-allocation (FR-FIN-11)." }],
      unresolved_gaps: ["Competing multi-victim claims detected; requires judicial/proportionality order."],
      transactions: [
        { tx_id: "ft1", victim_ref: "VICTIM-01", layer_no: 1, amount: "25000.00", channel: "UPI", utr_rrn: "UTR-SYN-4401001", source_identifier: "victim01@okdemo", dest_identifier: "sbi.verify@okhdfcbank", leg_status: "HELD", is_reversal: false, evidence_source: "Synthetic NCRP row 1" },
        { tx_id: "ft2", victim_ref: "VICTIM-02", layer_no: 1, amount: "15000.00", channel: "UPI", utr_rrn: "UTR-SYN-4401002", source_identifier: "victim02@okdemo", dest_identifier: "sbi.verify@okhdfcbank", leg_status: "SEIZED", is_reversal: false, evidence_source: "Synthetic competing claim" },
      ],
      account_statuses: [
        { acct_id: "fa1", identifier: "sbi.verify@okhdfcbank", bank_name: "DemoBank", status: "HOLD_CONFIRMED_BY_BANK", mule_indicator_note: "Indicator only — not guilt conclusion." },
        { acct_id: "fa2", identifier: "ACCT-SYN-L2-9910", bank_name: "DemoBank C", status: "DEBIT_FREEZE", mule_indicator_note: "Layer-2 pass-through indicator." },
      ],
      bank_requests: [{ req_id: "br1", institution_name: "DemoBank Nodal Officer", statutory_basis: "Draft u/s 94/106 BNSS", cfcfrms_ref: "CFCFRMS-MANUAL-SYN-901", ack_status: "ACKNOWLEDGED", deadline_at: "2026-12-26" }],
      grievances: [{ grievance_id: "gr1", account_identifier: "ACCT-SYN-L2-9910", stage: "ACCOUNT_HOLDER_REPRESENTATION", applicant_note: "Synthetic representation disputing full debit freeze.", restoration_amount: "0.00", auto_allocated: false }],
    } as T;
  }
  if (url.startsWith("/api/core/common-cases/") && url.endsWith("/trail-layers")) {
    return {
      case_ref: "TN-SYN-CHN-2026-0001",
      station_id: "SYN-TN-CHN-01",
      max_layer: 4,
      layers: [0, 1, 2, 3, 4],
      origin_ids: ["victim01@okdemo", "victim02@okdemo"],
      terminal_ids: ["CRYPTO-TRC20-OFFRAMP", "ATM-CASHOUT-MDU-09"],
      nodes: [
        { id: "victim01@okdemo", label: "victim01@okdemo", layer: 0, node_kind: "VICTIM_ORIGIN", hold_status: "VICTIM_SOURCE", bank_name: "DemoBank A", mule_indicator_note: "Complainant origin", in_flow: "5000.00", out_flow: "25000.00", retained: "0.00", is_origin: true, is_split: false, is_merge: false, is_exit_terminal: false, competing_victims: [] },
        { id: "victim02@okdemo", label: "victim02@okdemo", layer: 0, node_kind: "VICTIM_ORIGIN", hold_status: "VICTIM_SOURCE", bank_name: "DemoBank B", mule_indicator_note: "Complainant origin #2", in_flow: "0.00", out_flow: "15000.00", retained: "0.00", is_origin: true, is_split: false, is_merge: false, is_exit_terminal: false, competing_victims: [] },
        { id: "sbi.verify@okhdfcbank", label: "sbi.verify@okhdfcbank", layer: 1, node_kind: "UPI_MULE", hold_status: "HOLD_CONFIRMED_BY_BANK", bank_name: "DemoBank (Synthetic)", mule_indicator_note: "Shared across 2 victims — indicator only.", in_flow: "42000.00", out_flow: "21500.00", retained: "20500.00", is_origin: false, is_split: true, is_merge: true, is_exit_terminal: false, competing_victims: ["VICTIM-01", "VICTIM-02"] },
        { id: "ACCT-SYN-L2-9910", label: "ACCT-SYN-L2-9910", layer: 2, node_kind: "BANK_ACCOUNT", hold_status: "DEBIT_FREEZE", bank_name: "DemoBank C", mule_indicator_note: "Debit freeze active.", in_flow: "10000.00", out_flow: "10000.00", retained: "0.00", is_origin: false, is_split: false, is_merge: false, is_exit_terminal: false, competing_victims: [] },
        { id: "PAYGW-ESCROW-04", label: "PAYGW-ESCROW-04", layer: 2, node_kind: "GATEWAY_ESCROW", hold_status: "HOLD_REQUESTED", bank_name: "DemoPay", mule_indicator_note: "Escrow hold requested.", in_flow: "6500.00", out_flow: "6500.00", retained: "0.00", is_origin: false, is_split: false, is_merge: false, is_exit_terminal: false, competing_victims: [] },
        { id: "ACCT-SYN-L3-7721", label: "ACCT-SYN-L3-7721", layer: 3, node_kind: "BANK_ACCOUNT", hold_status: "UNDER_VERIFICATION", bank_name: "DemoBank D", mule_indicator_note: "Layer-3 merge hub.", in_flow: "16500.00", out_flow: "16500.00", retained: "0.00", is_origin: false, is_split: true, is_merge: true, is_exit_terminal: false, competing_victims: [] },
        { id: "CRYPTO-TRC20-OFFRAMP", label: "CRYPTO-TRC20-OFFRAMP", layer: 4, node_kind: "CRYPTO_BRIDGE", hold_status: "UNKNOWN", bank_name: "Unverified VASP", mule_indicator_note: "Crypto exit risk — VASP req needed.", in_flow: "9000.00", out_flow: "0.00", retained: "9000.00", is_origin: false, is_split: false, is_merge: false, is_exit_terminal: true, competing_victims: [] },
        { id: "ATM-CASHOUT-MDU-09", label: "ATM-CASHOUT-MDU-09", layer: 4, node_kind: "ATM_CASHOUT", hold_status: "REPORTED", bank_name: "ATM Switch", mule_indicator_note: "CCTV requisition drafted.", in_flow: "5500.00", out_flow: "0.00", retained: "5500.00", is_origin: false, is_split: false, is_merge: false, is_exit_terminal: true, competing_victims: [] },
      ],
      edges: [
        { edge_id: "e1", source: "victim01@okdemo", target: "sbi.verify@okhdfcbank", layer: 1, amount: "25000.00", fee_amount: "0.00", channel: "UPI", utr_rrn: "UTR-SYN-4401001", tx_timestamp: "", leg_status: "HELD", is_reversal: false, is_cycle: false, victim_ref: "VICTIM-01", evidence_source: "Synthetic NCRP row 1" },
        { edge_id: "e2", source: "victim02@okdemo", target: "sbi.verify@okhdfcbank", layer: 1, amount: "15000.00", fee_amount: "0.00", channel: "UPI", utr_rrn: "UTR-SYN-4401002", tx_timestamp: "", leg_status: "SEIZED", is_reversal: false, is_cycle: false, victim_ref: "VICTIM-02", evidence_source: "Synthetic NCRP row 2" },
        { edge_id: "e3", source: "sbi.verify@okhdfcbank", target: "ACCT-SYN-L2-9910", layer: 2, amount: "10000.00", fee_amount: "15.00", channel: "IMPS", utr_rrn: "UTR-SYN-4401003", tx_timestamp: "", leg_status: "UNTRACED", is_reversal: false, is_cycle: false, victim_ref: "VICTIM-01", evidence_source: "Synthetic split" },
        { edge_id: "e4", source: "sbi.verify@okhdfcbank", target: "PAYGW-ESCROW-04", layer: 2, amount: "6500.00", fee_amount: "25.00", channel: "GATEWAY", utr_rrn: "UTR-SYN-4401005", tx_timestamp: "", leg_status: "HELD", is_reversal: false, is_cycle: false, victim_ref: "VICTIM-01", evidence_source: "Synthetic gateway" },
        { edge_id: "e5", source: "sbi.verify@okhdfcbank", target: "victim01@okdemo", layer: 2, amount: "5000.00", fee_amount: "0.00", channel: "UPI", utr_rrn: "UTR-SYN-4401004", tx_timestamp: "", leg_status: "REVERSED", is_reversal: true, is_cycle: false, victim_ref: "VICTIM-01", evidence_source: "Synthetic reversal" },
        { edge_id: "e6", source: "ACCT-SYN-L2-9910", target: "ACCT-SYN-L3-7721", layer: 3, amount: "10000.00", fee_amount: "10.00", channel: "IMPS", utr_rrn: "UTR-SYN-4401006", tx_timestamp: "", leg_status: "TRACED", is_reversal: false, is_cycle: false, victim_ref: "VICTIM-01", evidence_source: "Synthetic L3" },
        { edge_id: "e7", source: "PAYGW-ESCROW-04", target: "ACCT-SYN-L3-7721", layer: 3, amount: "6500.00", fee_amount: "0.00", channel: "NEFT", utr_rrn: "UTR-SYN-4401007", tx_timestamp: "", leg_status: "TRACED", is_reversal: false, is_cycle: false, victim_ref: "VICTIM-01", evidence_source: "Synthetic merge" },
        { edge_id: "e8", source: "ACCT-SYN-L3-7721", target: "CRYPTO-TRC20-OFFRAMP", layer: 4, amount: "9000.00", fee_amount: "120.00", channel: "CRYPTO", utr_rrn: "TXH-SYN-TRC20-88A", tx_timestamp: "", leg_status: "UNTRACED", is_reversal: false, is_cycle: false, victim_ref: "VICTIM-01", evidence_source: "Synthetic P2P" },
        { edge_id: "e9", source: "ACCT-SYN-L3-7721", target: "ATM-CASHOUT-MDU-09", layer: 4, amount: "5500.00", fee_amount: "0.00", channel: "CASH_OUT", utr_rrn: "ATM-MDU-0912", tx_timestamp: "", leg_status: "UNTRACED", is_reversal: false, is_cycle: false, victim_ref: "VICTIM-01", evidence_source: "Synthetic ATM" },
        { edge_id: "e10", source: "ACCT-SYN-L3-7721", target: "sbi.verify@okhdfcbank", layer: 4, amount: "2000.00", fee_amount: "0.00", channel: "UPI", utr_rrn: "UTR-SYN-4401009", tx_timestamp: "", leg_status: "DISPUTED", is_reversal: false, is_cycle: true, victim_ref: "VICTIM-01", evidence_source: "Synthetic cycle" },
      ],
      cycles: [{ edge_id: "e10", from: "ACCT-SYN-L3-7721", to: "sbi.verify@okhdfcbank", amount: "2000.00" }],
      paths: [
        { path_id: "P1", origin: "victim01@okdemo", destination: "CRYPTO-TRC20-OFFRAMP", hop_count: 4, terminal_amount: "9000.00", heading_status: "EXIT_CRYPTO_OFFRAMP_RISK", node_sequence: ["victim01@okdemo", "sbi.verify@okhdfcbank", "ACCT-SYN-L2-9910", "ACCT-SYN-L3-7721", "CRYPTO-TRC20-OFFRAMP"], hops: [] },
        { path_id: "P2", origin: "victim01@okdemo", destination: "ATM-CASHOUT-MDU-09", hop_count: 4, terminal_amount: "5500.00", heading_status: "EXIT_ATM_CASHOUT_RISK", node_sequence: ["victim01@okdemo", "sbi.verify@okhdfcbank", "PAYGW-ESCROW-04", "ACCT-SYN-L3-7721", "ATM-CASHOUT-MDU-09"], hops: [] },
        { path_id: "P3", origin: "victim02@okdemo", destination: "sbi.verify@okhdfcbank", hop_count: 1, terminal_amount: "15000.00", heading_status: "STOPPED_FROZEN_OR_SEIZED", node_sequence: ["victim02@okdemo", "sbi.verify@okhdfcbank"], hops: [] },
      ],
      heading_summary: { stopped_frozen_or_seized: 1, held_awaiting_confirmation: 0, crypto_offramp_risk: 1, atm_cashout_risk: 1, still_moving_untraced: 0, cycles_detected: 1, splits_detected: 2, merges_detected: 2 },
      note: "Static preview: deterministic BFS trail derived strictly from recorded synthetic hops.",
    } as T;
  }
  if (url === "/api/a/domains") return { domains: DOMAINS } as T;
  if (url === "/api/a/patterns") return { sites_captured: 0, clusters: [], playbooks: [], ncrb_reference: null, relationship_note: "Static preview: no site is ever opened here." } as T;
  if (/^\/api\/a\/domains\/[^/]+\/captures$/.test(url)) {
    return { captures: [], reported_urls: [], sandbox: { ready: false, reason: "STATIC_PREVIEW", fix: "Run the backend on a Zone A machine." } } as T;
  }
  if (url.startsWith("/api/a/domains/")) {
    const id = url.split("/")[4];
    const d = DOMAINS.find((x) => x.id === id) || DOMAINS[0];
    return (method === "POST" ? { domain: d, gate_note: "Static preview: run FastAPI locally for persistent HITL writes." } : d) as T;
  }
  if (url === "/api/a/complaints") return { count: 2, complaints: [{ id: "cp1", ncrp_ref: "NCRP-2026-TN-9001", district: "Chennai", received_at: "2026-12-19", narrative: "Urgent SBI KYC link hxxps://sbi-kyc-update-alert[.]xyz asking OTP & UPI sbi.verify@okhdfcbank.", indicators: [{ id: "in1", indicator_type: "DOMAIN", normalized_value: "sbi-kyc-update-alert.xyz" }] }] } as T;
  if (url === "/api/a/notices") return { notices: [] } as T;
  if (url === "/api/a/monitor/alerts") return { alerts: [{ id: "al1", domain_fqdn: "sbi-kyc-update-alert.xyz", severity: "CRITICAL", change_type: "DNS_IP_ROTATION", summary: "Synthetic demo alert." }] } as T;
  if (url === "/api/a/indicators") return { count: 2, indicators: [{ id: "in1", ncrp_ref: "NCRP-2026-TN-9001", indicator_type: "DOMAIN", normalized_value: "sbi-kyc-update-alert.xyz", span_start: 41, span_end: 74, correlation_status: "BLACKLISTED_CONFIRMED" }] } as T;
  if (url === "/api/a/graph") return { nodes: [{ id: "dom:sbi-kyc-update-alert.xyz", label: "sbi-kyc-update-alert.xyz", kind: "DOMAIN", risk_level: "HIGH", risk_pct: 64.5 }, { id: "brand:sbi.co.in", label: "sbi.co.in", kind: "BRAND", risk_level: "INFO", risk_pct: 0 }], edges: [{ source: "dom:sbi-kyc-update-alert.xyz", target: "brand:sbi.co.in", label: "look-alike" }] } as T;
  if (url === "/api/a/patrol/run" && method === "POST") {
    const now = new Date().toISOString();
    return {
      pipeline_status: "COMPLETED",
      executed_at: now,
      advisory_notice: "AI output is decision support only — human officer verification is mandatory before Section 79(3)(b) notice generation.",
      agents: [
        { step: 1, agent: "Extraction Agent", status: "DONE", summary: "Parsed 2 synthetic NCRP complaints and extracted source-spanned URL, Domain & UPI indicators.", metrics: { complaints: 2, indicators: 4 }, completed_at: now },
        { step: 2, agent: "Correlation Agent", status: "DONE", summary: "Matched domains against local intel DB; flagged 1 SBI look-alike typosquatting hit.", metrics: { domains: DOMAINS.length, lookalikes: 1 }, completed_at: now },
        { step: 3, agent: "Passive Inspection Agent", status: "PENDING", summary: `0 of ${DOMAINS.length} sites captured in the sandbox; static preview never opens a site.`, metrics: { inspected: 0, not_opened: DOMAINS.length }, completed_at: now },
        { step: 4, agent: "Domain Enrichment Agent", status: "DONE", summary: "Computed passive DNS/IP, registrar age, ASN & blacklist indicators.", metrics: { enriched: DOMAINS.length }, completed_at: now },
        { step: 5, agent: "Payment Intelligence Agent", status: "DONE", summary: "Evaluated all 16 payment red-flag rules; flagged suspicious personal/third-party UPI patterns.", metrics: { domains_with_payment_risk: 2, payment_rules_total: 16 }, completed_at: now },
        { step: 6, agent: "Scoring & Classification Agent", status: "DONE", summary: "Scored domains using weighted rules; Section 79(3)(b) notice remains locked pending officer HITL.", metrics: { high_or_critical: 2, monitoring_alerts: 1 }, completed_at: now },
      ],
    } as T;
  }
  if (url === "/api/a/rules") {
    if (method === "PUT") {
      return { status: "UPDATED", recalculated_domains: DOMAINS.length, thresholds: body.thresholds || { medium: 25, high: 50, critical: 75 } } as T;
    }
    return {
      thresholds: { medium: 25, high: 50, critical: 75 },
      website_rules: [
        { code: "W01", title: "Recently registered domain (< 90 days)", category: "DOMAIN", weight: 8, enabled: true },
        { code: "W06", title: "Look-alike / Typosquatting protected brand", category: "DOMAIN", weight: 9, enabled: true },
        { code: "W07", title: "Confirmed Blacklist / Threat Intel match", category: "DOMAIN", weight: 10, enabled: true },
        { code: "W12", title: "Fake Government / Bank / Financial identity", category: "CONTENT", weight: 10, enabled: true },
        { code: "W17", title: "Credential / OTP harvesting form", category: "CONTENT", weight: 9, enabled: true },
        { code: "W21", title: "Personal / unrelated beneficiary UPI", category: "PAYMENT", weight: 9, enabled: true },
      ],
      payment_rules: [
        { code: "P01", title: "Anonymous fund transfer mechanisms", weight: 7, enabled: true },
        { code: "P02", title: "Personal/individual bank account for commercial claim", weight: 9, enabled: true },
        { code: "P04", title: "UPI ID inconsistent with claimed entity", weight: 8, enabled: true },
        { code: "P06", title: "Payment links redirecting to suspicious domains", weight: 8, enabled: true },
        { code: "P11", title: "Cryptocurrency-only / hard-to-trace request", weight: 8, enabled: true },
        { code: "P13", title: "QR codes with unidentified beneficiary", weight: 8, enabled: true },
      ],
    } as T;
  }
  if (url === "/api/c/connectors/status") return { connectors: CONNECTORS } as T;
  if (url === "/api/c/conversations") return { conversations: CONVS } as T;
  if (url.startsWith("/api/c/conversations/")) {
    const id = url.split("/")[4];
    const cv = CONVS.find((x) => x.id === id) || CONVS[0];
    return {
      conversation: cv,
      messages: [{ id: "rm1", direction: "INBOUND", sender_type: "COUNTERPARTY", body_text: cv.last_message, sha256: "b".repeat(64) }],
      indicators: [{ id: "hi1", indicator_type: "UPI_ID", value: "flashdeal.pay@okaxis", classification: "OBSERVED" }],
      policy_events: [],
    } as T;
  }
  if (url === "/api/c/correlations") return { correlations: [{ id: "cr1", indicator_value: "flashdeal.pay@okaxis", indicator_type: "UPI_ID", handle_a: "@flashdeal_seller", platform_a: "LOCAL_MOCKSITE", handle_b: "quickmart-imports-test", platform_b: "LOCAL_MOCKSITE", match_type: "EXACT", score: 1.0, human_status: "PENDING" }] } as T;
  if (url === "/api/c/profiles") return { profiles: CONVS.map((cv) => ({ conversation_id: cv.id, handle: cv.counterparty_handle, platform: cv.platform, suggested_mo: cv.suggested_mo, status: cv.status, correlations_count: 1, indicators: [{ type: "UPI_ID", value: "flashdeal.pay@okaxis", classification: "OBSERVED" }], note: "Synthetic static preview profile — not conclusive identity." })) } as T;
  if (url === "/api/c/policy/check" && method === "POST") {
    const txt = String(body.text || "").toLowerCase();
    const blocked = /\b(otp|password|pin|cvv|arrest|malware|apk)\b/.test(txt);
    return { allowed: !blocked, rule: blocked ? "HARD_BLOCK_01_OTP" : "ALLOW", reason: blocked ? "Blocked by Policy Guard (static preview)." : "Passed preview check." } as T;
  }
  return {} as T;
}
