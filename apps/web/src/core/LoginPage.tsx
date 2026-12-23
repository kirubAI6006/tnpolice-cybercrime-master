import React, { useState } from "react";
import { Link } from "react-router";
import { Shield } from "lucide-react";
import { useAuth } from "./AuthContext";
import { DEMO_ACCOUNTS_CATALOG, DEMO_CATEGORIES, DEMO_PASSWORD_VALUE } from "../lib/demoUsers";
import { IS_STATIC_DEMO } from "../lib/api";
import { Button, TnpShieldMark } from "../components/ui/Primitives";

export function LoginPage() {
  const { login, lang, setLang, t } = useAuth();
  const [username, setUsername] = useState("supervisor@demo.local");
  const [password, setPassword] = useState("ChangeMe-Demo-2026");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await login(username, password);
    } catch (ex: any) {
      setErr(ex?.message === "INVALID_CREDENTIALS" ? "Invalid username or password." : `Sign-in failed: ${ex?.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F0] flex flex-col">
      <div className="authority-strip" />
      <header className="bg-[#0B1F3A] text-white px-3 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-2 safe-top">
        <div className="flex items-center gap-2.5 min-w-0">
          <TnpShieldMark className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <div className="text-[14px] sm:text-[15px] font-bold truncate">Tamil Nadu Police · Cyber Crime Wing</div>
            <div className="text-[11px] text-[#D4A23C] truncate">TN-CIIP Unified Platform</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setLang(lang === "en" ? "ta" : "en")}
          className="min-h-[38px] px-3 rounded-[6px] border border-[#D4A23C]/70 text-[12px] font-semibold"
        >
          {lang === "en" ? "தமிழ்" : "EN"}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 bg-white border border-[#DDD9CE] rounded-[8px] overflow-hidden">
          <div className="bg-[#0B1F3A] text-white p-6 lg:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <TnpShieldMark className="w-14 h-14" />
              <h1 className="text-[24px] font-bold leading-tight text-balance">
                Cybercrime Intelligence & Investigation Platform
              </h1>
              <p className="text-[14px] text-[#CBD5E1]">
                Unified governance console uniting Cyber Patrolling (P1), Air-Gapped Investigation CoWork (P2), and Authorised Interactive Honeypots (P3).
              </p>
              <ul className="space-y-2 text-[13px] text-[#E2E8F0]">
                <li className="flex items-center gap-2"><Shield className="w-4 h-4 text-[#D4A23C] shrink-0" aria-hidden="true" /> Local-first AI · Zero cloud LLM calls</li>
                <li className="flex items-center gap-2"><Shield className="w-4 h-4 text-[#D4A23C] shrink-0" aria-hidden="true" /> Human-in-the-loop hard gates · BSA §63 SHA-256</li>
                <li className="flex items-center gap-2"><Shield className="w-4 h-4 text-[#D4A23C] shrink-0" aria-hidden="true" /> Append-only hash-chained audit trail</li>
              </ul>
            </div>
            <div className="text-[11px] text-[#D4A23C] border-t border-[#1A355C] pt-3">
              {t("demoBanner")}
            </div>
          </div>

          <div className="p-6 lg:p-8 space-y-5">
            <div>
              <h2 className="text-[20px] font-bold text-[#0B1F3A]">{t("signIn")}</h2>
              <p className="text-[13px] text-[#4B5563]">Authorised Tamil Nadu Police personnel only.</p>
              {IS_STATIC_DEMO && (
                <p className="mt-2 text-[12px] rounded-[6px] border border-[#E7D3A3] bg-[#FDF8EC] text-[#854D0E] px-2.5 py-1.5 font-medium">
                  GitHub Pages Static Preview — uses synthetic client fixtures. Real FastAPI backend & DB run on-premise (127.0.0.1).
                </p>
              )}
            </div>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-[13px] font-semibold text-[#111827] mb-1">
                  Officer ID / Email
                </label>
                <input
                  id="login-email"
                  name="username"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full min-h-[44px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]"
                  required
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-[13px] font-semibold text-[#111827] mb-1">
                  Password
                </label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-[6px] border border-[#DDD9CE] px-3 text-[14px]"
                  required
                />
              </div>
              {err && <p className="text-[13px] text-[#9B1C1C] font-medium" role="alert">{err}</p>}
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Signing in…" : t("signIn")}
              </Button>
            </form>

            <div className="pt-3 border-t border-[#EDEAE0] space-y-2.5">
              <p className="text-[12px] font-semibold text-[#4B5563]">
                Synthetic Demo Roles by Category (password pre-filled: <code className="font-mono">{DEMO_PASSWORD_VALUE}</code>)
              </p>
              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {DEMO_CATEGORIES.map((cat) => {
                  const group = DEMO_ACCOUNTS_CATALOG.filter((a) => a.category === cat);
                  return (
                    <div key={cat}>
                      <div className="text-[10px] font-bold uppercase tracking-wide text-[#4B5563] mb-1">{cat}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {group.map((a) => (
                          <button
                            key={a.email}
                            type="button"
                            title={a.accessSummary}
                            onClick={() => {
                              setUsername(a.email);
                              setPassword(DEMO_PASSWORD_VALUE);
                            }}
                            className={`min-h-[32px] px-2.5 rounded-[6px] border text-[11px] font-medium ${
                              username === a.email
                                ? "border-[#0B1F3A] bg-[#0B1F3A] text-white"
                                : "border-[#DDD9CE] bg-[#FAF9F5] text-[#111827] hover:bg-[#EDEAE0]"
                            }`}
                          >
                            {a.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
      <footer className="border-t border-[#DDD9CE] bg-white px-4 py-2 text-center text-[11px] text-[#4B5563]">
        {t("disclaimer")} · <Link to="/about" className="text-[#0B1F3A] font-semibold hover:underline">Public Safeguards & Scope</Link>
      </footer>
    </div>
  );
}
