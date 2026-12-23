/**
 * Canonical Cybercrime Category -> RAG (Red / Amber / Green) & Module Mapping Registry.
 * NOTE: Legal section mapping remains "Requires legal review" (R8 / §33.5.12).
 */
export type RagTone = "red" | "amber" | "green";

export interface CyberCategoryDef {
  key: string;
  label: string;
  rag: RagTone;
  ragLabel: "CRITICAL / RED" | "WATCH / AMBER" | "CONTROLLED / GREEN";
  primaryRoute: string;
  primaryModule: string;
  secondaryRoute: string;
  secondaryModule: string;
  sampleCount: number;
  legalStatus: string;
  actionHint: string;
}

export const RAG_STYLE: Record<RagTone, { badge: string; dot: string; rowBorder: string; cardTop: string }> = {
  red: {
    badge: "bg-[#FEF2F2] text-[#9B1C1C] border-[#FECACA]",
    dot: "bg-[#DC2626]",
    rowBorder: "border-l-4 border-l-[#DC2626]",
    cardTop: "border-t-[3px] border-t-[#DC2626]",
  },
  amber: {
    badge: "bg-[#FEFCE8] text-[#854D0E] border-[#FDE68A]",
    dot: "bg-[#D97706]",
    rowBorder: "border-l-4 border-l-[#D97706]",
    cardTop: "border-t-[3px] border-t-[#D97706]",
  },
  green: {
    badge: "bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]",
    dot: "bg-[#16A34A]",
    rowBorder: "border-l-4 border-l-[#16A34A]",
    cardTop: "border-t-[3px] border-t-[#16A34A]",
  },
};

export const CYBER_CATEGORIES: CyberCategoryDef[] = [
  {
    key: "FAKE_BANK_KYC",
    label: "Banking / KYC Phishing",
    rag: "red",
    ragLabel: "CRITICAL / RED",
    primaryRoute: "/patrol",
    primaryModule: "P1 Patrol",
    secondaryRoute: "/workbench?tab=matrix",
    secondaryModule: "Workbench Matrix",
    sampleCount: 1,
    legalStatus: "Requires legal review",
    actionHint: "Two-person HITL verify domain & draft Sec 79(3)(b) notice",
  },
  {
    key: "UPI_PAYMENT_FRAUD",
    label: "UPI / Financial Mule Fraud",
    rag: "red",
    ragLabel: "CRITICAL / RED",
    primaryRoute: "/m4",
    primaryModule: "M4 Money Trail",
    secondaryRoute: "/workbench?tab=money",
    secondaryModule: "Workbench Trail",
    sampleCount: 1,
    legalStatus: "Requires legal review",
    actionHint: "Reconcile layer 1–6 graph & track bank freeze SLA",
  },
  {
    key: "ECOMMERCE_PREPAID",
    label: "E-Commerce Prepaid Fraud",
    rag: "amber",
    ragLabel: "WATCH / AMBER",
    primaryRoute: "/honeypot",
    primaryModule: "P3 Honeypot",
    secondaryRoute: "/stations?tab=cases",
    secondaryModule: "Stations Cases",
    sampleCount: 2,
    legalStatus: "Requires legal review",
    actionHint: "Review exact/fuzzy correlations & storefront receipts",
  },
  {
    key: "TASK_CRYPTO_SCAM",
    label: "Part-Time Task / Crypto Scam",
    rag: "amber",
    ragLabel: "WATCH / AMBER",
    primaryRoute: "/patrol",
    primaryModule: "P1 Patrol",
    secondaryRoute: "/workbench?tab=graph",
    secondaryModule: "Entity Graph",
    sampleCount: 1,
    legalStatus: "Requires legal review",
    actionHint: "Tag wallet entity OBSERVED w/ source provenance",
  },
  {
    key: "CDR_TELECOM_LINK",
    label: "Telecom / CDR Analysis",
    rag: "amber",
    ragLabel: "WATCH / AMBER",
    primaryRoute: "/investigate",
    primaryModule: "P2 Offline CoWork",
    secondaryRoute: "/workbench?tab=matrix",
    secondaryModule: "Missing-Info Gaps",
    sampleCount: 1,
    legalStatus: "Requires legal review",
    actionHint: "Process locally on loopback 127.0.0.1 only (air-gapped)",
  },
  {
    key: "PUBLIC_ADVISORY_AWARE",
    label: "Public Cyber Safety Advisories",
    rag: "green",
    ragLabel: "CONTROLLED / GREEN",
    primaryRoute: "/governance?tab=citizen",
    primaryModule: "Governance Feed",
    secondaryRoute: "/about",
    secondaryModule: "Public Portal",
    sampleCount: 1,
    legalStatus: "Two-person approved",
    actionHint: "Published on citizen portal after supervisor sign-off",
  },
];
