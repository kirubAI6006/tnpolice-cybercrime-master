import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { AlertCircle, Search } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, EmptyState, PageGuide, Panel, StatusBadge } from "../components/ui/Primitives";

const SAMPLE_SEARCHES = [
  { label: "UPI ID", value: "flashdeal.pay@okaxis" },
  { label: "Phone Number", value: "+919840123456" },
  { label: "Suspicious Website", value: "sbi-kyc-update-alert.xyz" },
];

export function SearchPage() {
  const { t } = useAuth();
  const [params] = useSearchParams();
  const initialQ = params.get("q") || "flashdeal.pay@okaxis";
  const [q, setQ] = useState(initialQ);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = async (term: string) => {
    setLoading(true);
    try {
      const res = await apiFetch<any>(`/api/core/indicators/search?q=${encodeURIComponent(term)}`);
      setResults(res.results || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQ(initialQ);
    runSearch(initialQ);
  }, [initialQ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] sm:text-[24px] font-bold text-[#0B1F3A] tracking-tight">Search Phone, UPI, Account or Website</h1>
        <p className="text-[13px] text-[#4B5563] mt-0.5">
          Check whether a phone number, UPI ID, bank account, or website link has appeared in any complaint or case.
        </p>
      </div>

      <PageGuide
        title="How to use search"
        summary="Type or paste any phone number, UPI ID, or website address below. A match only shows a possible link (lead) — always confirm with original case files before taking action."
      />

      <Panel>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(q);
          }}
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="ioc-search" className="sr-only">{t("searchPlaceholder")}</label>
            <input
              id="ioc-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Enter phone number, UPI ID, website or account…"
              className="flex-1 text-[14px]"
            />
            <Button type="submit" loading={loading}>
              {!loading && <Search className="w-4 h-4" aria-hidden="true" />}
              {loading ? "Searching…" : "Search"}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="text-[#6B7280] font-medium">Try an example:</span>
            {SAMPLE_SEARCHES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => {
                  setQ(s.value);
                  runSearch(s.value);
                }}
                className="px-2.5 py-1 rounded-full border border-[#DDD9CE] bg-[#FAF9F5] hover:bg-[#EDEAE0] text-[#0B1F3A] font-medium"
              >
                {s.label}: <span className="mono">{s.value}</span>
              </button>
            ))}
          </div>
        </form>
      </Panel>

      <Panel title={`Matching Records (${results.length})`} subtitle="Matches are investigative leads only — not proof of identity or guilt.">
        {results.length === 0 ? (
          <EmptyState
            title="No matching records found"
            description="Try one of the example buttons above, or enter a different phone number, UPI ID, or website."
          />
        ) : (
          <div className="space-y-2.5">
            {results.map((r) => (
              <div key={r.index_id} className="border border-[#E4E0D4] rounded-[12px] bg-[#FAF9F5] p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="mono font-bold text-[14px] text-[#0B1F3A] break-all" translate="no">{r.normalized_value}</span>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge label={r.indicator_type} tone="info" />
                    <StatusBadge label={r.source_module} />
                    {r.is_cross_module && <StatusBadge label="SEEN IN MULTIPLE MODULES" tone="warn" />}
                  </div>
                </div>
                <p className="text-[12.5px] text-[#4B5563]">
                  Source record: <strong className="text-[#0B1F3A]">{r.source_case_ref}</strong> · {r.source_citation}
                </p>
                <p className="text-[11.5px] text-[#854D0E] flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Lead only — verify with original bank, telecom, or complaint records.
                </p>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
