import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, EmptyState, Panel, StatusBadge } from "../components/ui/Primitives";

export function SearchPage() {
  const { t } = useAuth();
  const [q, setQ] = useState("flashdeal.pay@okaxis");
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
    runSearch(q);
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-bold text-[#0B1F3A]">Cross-Module Indicator Search</h1>
        <p className="text-[13px] text-[#4B5563]">
          Search normalised phones, UPIs, domains, wallets, and IPs across permitted modules. Case chat stays isolated.
        </p>
      </div>

      <Panel>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(q);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <label htmlFor="ioc-search" className="sr-only">{t("searchPlaceholder")}</label>
          <input
            id="ioc-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="flex-1 min-h-[44px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]"
          />
          <Button type="submit" disabled={loading}>
            <Search className="w-4 h-4" aria-hidden="true" /> {loading ? "Searching…" : "Search"}
          </Button>
        </form>
      </Panel>

      <Panel title={`Matches (${results.length})`}>
        {results.length === 0 ? (
          <EmptyState title="No matching indicators" description="Try searching a phone (+919840123456), UPI (flashdeal.pay@okaxis), or domain." />
        ) : (
          <div className="space-y-2.5">
            {results.map((r) => (
              <div key={r.index_id} className="border border-[#DDD9CE] rounded-[6px] p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="mono font-bold text-[#0B1F3A] break-all" translate="no">{r.normalized_value}</span>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge label={r.indicator_type} tone="info" />
                    <StatusBadge label={r.source_module} />
                    {r.is_cross_module && <StatusBadge label="CROSS-MODULE LINK" tone="warn" />}
                  </div>
                </div>
                <p className="text-[12px] text-[#4B5563]">
                  Case/Ref: <strong>{r.source_case_ref}</strong> · {r.source_citation}
                </p>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
