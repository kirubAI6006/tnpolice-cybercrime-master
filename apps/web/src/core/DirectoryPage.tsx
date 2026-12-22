import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Copy, Check, Mail, Phone, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./AuthContext";
import { Button, EmptyState, Panel, StatusBadge } from "../components/ui/Primitives";

const CATEGORIES = [
  "",
  "POLICE_STATION",
  "SUPERVISOR_NODAL",
  "TELECOM_NODAL",
  "BANK_NODAL",
  "INTERMEDIARY_ABUSE",
  "LEGAL_CELL",
  "PLATFORM_LIAISON",
];

export function DirectoryPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") || "nodal") as "nodal" | "officers";
  const setTab = (k: string) => setParams({ tab: k }, { replace: true });

  const [contacts, setContacts] = useState<any[]>([]);
  const [officers, setOfficers] = useState<any[]>([]);
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", role_title: "", organization: "", category: "POLICE_STATION", district: "Chennai", phone: "", email: "", notes: "" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const canManage = ["ADMIN", "SUPERVISOR"].includes(user?.role || "");

  const load = async (cat = category, search = q) => {
    try {
      const [d, o] = await Promise.all([
        apiFetch<any>(`/api/core/directory?category=${encodeURIComponent(cat)}&q=${encodeURIComponent(search)}`),
        apiFetch<any>("/api/core/directory/officers"),
      ]);
      setContacts(d.contacts || []);
      setOfficers(o.officers || []);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const copy = (id: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1400);
  };

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await apiFetch("/api/core/directory", { method: "POST", body: JSON.stringify(form) });
      setMsg(`Added ${form.name} to directory.`);
      setShowAdd(false);
      setForm({ name: "", role_title: "", organization: "", category: "POLICE_STATION", district: "Chennai", phone: "", email: "", notes: "" });
      await load();
    } catch (ex: any) {
      setErr(ex.message);
    }
  };

  const delContact = async (id: string) => {
    try {
      await apiFetch(`/api/core/directory/${id}`, { method: "DELETE" });
      await load();
    } catch (ex: any) {
      setErr(ex.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold text-[#0B1F3A]">Contact Directory & Officer Roster</h1>
          <p className="text-[13px] text-[#4B5563]">
            Nodal desks for Sec 79(3)(b) notices, CDR/CAF/Bank requisitions, Legal Cell, and TN Police officers.
          </p>
        </div>
        {canManage && tab === "nodal" && (
          <Button size="sm" onClick={() => setShowAdd(!showAdd)}>
            <Plus className="w-4 h-4" aria-hidden="true" /> Add Contact
          </Button>
        )}
      </div>

      <div className="bg-[#FDF8EC] border border-[#E7D3A3] rounded-[6px] px-3 py-2 text-[12px] text-[#854D0E]">
        Seeded entries use synthetic <span className="mono">.example</span> placeholders. Replace with official TN Police Cyber Crime Wing nodal sheet prior to operational use.
      </div>

      <div className="flex flex-wrap gap-1 border-b border-[#DDD9CE] pb-2" role="tablist">
        <button role="tab" aria-selected={tab === "nodal"} type="button" onClick={() => setTab("nodal")} className={`min-h-[40px] lg:min-h-[34px] px-3.5 rounded-[6px] text-[13px] font-semibold ${tab === "nodal" ? "bg-[#0B1F3A] text-white" : "bg-white border border-[#DDD9CE] text-[#0B1F3A]"}`}>
          Nodal & Intermediary Desks ({contacts.length})
        </button>
        <button role="tab" aria-selected={tab === "officers"} type="button" onClick={() => setTab("officers")} className={`min-h-[40px] lg:min-h-[34px] px-3.5 rounded-[6px] text-[13px] font-semibold ${tab === "officers" ? "bg-[#0B1F3A] text-white" : "bg-white border border-[#DDD9CE] text-[#0B1F3A]"}`}>
          Officer Roster ({officers.length})
        </button>
      </div>

      {msg && <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] px-3 py-2 text-[13px]" role="status">{msg}</div>}
      {err && <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#9B1C1C] px-3 py-2 text-[13px]" role="alert">{err}</div>}

      {showAdd && canManage && (
        <Panel title="Add Directory Entry">
          <form onSubmit={addContact} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[13px]">
            <input placeholder="Name / Desk *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3" required />
            <input placeholder="Title *" value={form.role_title} onChange={(e) => setForm({ ...form, role_title: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3" required />
            <input placeholder="Organization *" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3" required />
            <select aria-label="Contact category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3">
              {CATEGORIES.filter(Boolean).map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
            </select>
            <input placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3" />
            <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3" />
            <input placeholder="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="min-h-[40px] rounded border border-[#DDD9CE] px-3 sm:col-span-2" />
            <Button type="submit" size="sm">Save Entry</Button>
          </form>
        </Panel>
      )}

      {tab === "nodal" && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="dir-q" className="sr-only">Search contacts</label>
            <input
              id="dir-q"
              value={q}
              onChange={(e) => { setQ(e.target.value); load(category, e.target.value); }}
              placeholder="Search name, district, organization, email…"
              className="flex-1 min-h-[42px] rounded-[6px] border border-[#DDD9CE] bg-white px-3 text-[14px]"
            />
            <select
              aria-label="Filter category"
              value={category}
              onChange={(e) => { setCategory(e.target.value); load(e.target.value, q); }}
              className="min-h-[42px] rounded-[6px] border border-[#DDD9CE] bg-white px-3 text-[14px]"
            >
              <option value="">All Categories</option>
              {CATEGORIES.filter(Boolean).map((c) => <option key={c} value={c}>{c.replace(/_/g, " ")}</option>)}
            </select>
          </div>

          {contacts.length === 0 ? (
            <EmptyState title="No contacts found" description="Adjust search or category filter." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {contacts.map((c) => (
                <article key={c.id} className="bg-white border border-[#DDD9CE] rounded-[8px] p-4 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-bold text-[15px] text-[#0B1F3A]">{c.name}</h2>
                      <p className="text-[12px] text-[#4B5563]">{c.role_title} · {c.organization}</p>
                    </div>
                    {canManage && (
                      <button type="button" aria-label={`Delete ${c.name}`} onClick={() => delContact(c.id)} className="p-1.5 rounded text-[#9B1C1C] hover:bg-[#FEF2F2]">
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge label={c.category} tone="info" />
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F6F5F0] border border-[#DDD9CE] text-[#111827]">{c.district}</span>
                    {c.is_synthetic_placeholder && <StatusBadge label="DEMO" tone="warn" />}
                  </div>
                  <div className="space-y-1 text-[12px] pt-1">
                    {c.phone && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 mono text-[#111827]"><Phone className="w-3.5 h-3.5 text-[#4B5563]" aria-hidden="true" /> {c.phone}</span>
                        <button type="button" onClick={() => copy(`p-${c.id}`, c.phone)} aria-label="Copy phone" className="text-[#0B1F3A] hover:underline inline-flex items-center gap-1">
                          {copiedId === `p-${c.id}` ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                    {c.email && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 mono text-[#111827] break-all"><Mail className="w-3.5 h-3.5 text-[#4B5563] shrink-0" aria-hidden="true" /> {c.email}</span>
                        <button type="button" onClick={() => copy(`e-${c.id}`, c.email)} aria-label="Copy email" className="text-[#0B1F3A] hover:underline shrink-0">
                          {copiedId === `e-${c.id}` ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                  {c.notes && <p className="text-[11px] text-[#4B5563] border-t border-[#EDEAE0] pt-1.5">{c.notes}</p>}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "officers" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {officers.map((o) => (
            <div key={o.user_id} className="bg-white border border-[#DDD9CE] rounded-[8px] p-4 space-y-1.5">
              <div className="font-bold text-[15px] text-[#0B1F3A]">{o.full_name}</div>
              <div className="text-[12px] text-[#4B5563]">{o.station_name} · {o.district}</div>
              <div className="mono text-[12px] text-[#111827]">{o.username}</div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <StatusBadge label={o.role} tone="info" />
                {o.badge_number && <span className="mono text-[11px] text-[#4B5563]">Badge: {o.badge_number}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
