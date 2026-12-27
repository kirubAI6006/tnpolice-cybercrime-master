import React, { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Eye, EyeOff, FileCheck2, Globe, KeyRound, LockKeyhole, ServerOff } from "lucide-react";
import { useAuth } from "./AuthContext";
import { DEMO_ACCOUNTS_CATALOG, DEMO_CATEGORIES, DEMO_PASSWORD_VALUE } from "../lib/demoUsers";
import { IS_STATIC_DEMO } from "../lib/api";
import { Button, TnpShieldMark } from "../components/ui/Primitives";

const ASSURANCES = [
  { icon: ServerOff, title: "Local-first AI", body: "Zero cloud LLM calls. Inference stays on-premise." },
  { icon: FileCheck2, title: "Human-in-the-loop", body: "AI recommends; a verified officer decides. SHA-256 evidence." },
  { icon: KeyRound, title: "Tamper-evident audit", body: "Append-only, hash-chained trail of every action." },
];

export function LoginPage() {
  const { login, lang, setLang, t } = useAuth();
  const [username, setUsername] = useState("supervisor@demo.local");
  const [password, setPassword] = useState(DEMO_PASSWORD_VALUE);
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [errKey, setErrKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState<string>(DEMO_CATEGORIES[0]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      await login(username, password);
    } catch (ex: any) {
      setErr(ex?.message === "INVALID_CREDENTIALS" ? "Invalid username or password." : `Sign-in failed: ${ex?.message}`);
      setErrKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F0] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel */}
      <aside className="relative bg-[#0B1F3A] text-white overflow-hidden lg:min-h-[100dvh] flex flex-col">
        <div className="authority-strip" />
        <div className="flex items-center justify-between gap-3 px-5 sm:px-8 lg:px-12 pb-2 pt-[calc(1.5rem+env(safe-area-inset-top))]">
          <div className="flex items-center gap-3 min-w-0 anim-fade-in">
            <TnpShieldMark className="w-11 h-11" />
            <div className="min-w-0">
              <div className="text-[15px] font-bold leading-tight truncate">Tamil Nadu Police</div>
              <div className="text-[12px] text-[#D4A23C] truncate">Cyber Crime Wing · TN-CIIP</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "ta" : "en")}
            className="lg:hidden h-10 px-3.5 rounded-full border border-white/25 text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-white/10"
          >
            <Globe className="w-4 h-4" aria-hidden="true" />
            {lang === "en" ? "தமிழ்" : "EN"}
          </button>
        </div>

        <div className="flex-1 flex flex-col justify-center px-5 sm:px-8 lg:px-12 py-8 lg:py-12 max-w-xl">
          <p className="anim-fade-up text-[12px] font-bold uppercase tracking-[0.16em] text-[#D4A23C]">Cybercrime Intelligence &amp; Investigation</p>
          <h1 className="anim-fade-up [animation-delay:70ms] mt-3 text-[28px] sm:text-[34px] lg:text-[40px] font-bold leading-[1.1] tracking-tight text-balance">
            One secure console for patrol, investigation and engagement.
          </h1>
          <ul className="hidden sm:block mt-8 space-y-4">
            {ASSURANCES.map((a, i) => (
              <li key={a.title} className="anim-fade-up flex gap-3.5" style={{ animationDelay: `${180 + i * 90}ms` }}>
                <span className="w-10 h-10 rounded-[12px] bg-white/10 inline-flex items-center justify-center shrink-0">
                  <a.icon className="w-5 h-5 text-[#D4A23C]" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-[14px] font-semibold">{a.title}</div>
                  <div className="text-[13px] text-white/65 leading-snug">{a.body}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="hidden lg:block px-12 pb-8 text-[12px] text-white/50 max-w-xl">{t("demoBanner")}</p>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col min-h-0">
        <div className="hidden lg:flex justify-end px-10 pt-6">
          <button type="button" onClick={() => setLang(lang === "en" ? "ta" : "en")} className="h-10 px-4 rounded-full border border-[#D3CFC2] bg-white text-[13px] font-semibold text-[#0B1F3A] inline-flex items-center gap-1.5 hover:bg-[#EDEAE0]">
            <Globe className="w-4 h-4" aria-hidden="true" />
            {lang === "en" ? "தமிழ்" : "English"}
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6 lg:py-10">
          <div className="w-full max-w-[460px] -mt-8 lg:mt-0 relative z-10 bg-white rounded-[20px] border border-[#E4E0D4] shadow-[var(--shadow-2)] p-5 sm:p-8 anim-fade-up [animation-delay:120ms]">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-[12px] bg-[#0B1F3A] inline-flex items-center justify-center">
                <LockKeyhole className="w-5 h-5 text-[#D4A23C]" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[22px] font-bold text-[#0B1F3A] leading-tight">{t("signIn")}</h2>
                <p className="text-[13px] text-[#4B5563]">Authorised Tamil Nadu Police personnel only.</p>
              </div>
            </div>

            {IS_STATIC_DEMO && (
              <p className="mt-4 text-[12px] rounded-[10px] border border-[#EBD9A8] bg-[#FDF8EC] text-[#6B4A0C] px-3 py-2 font-medium">
                Static preview using synthetic fixtures. The live API and database run on-premise.
              </p>
            )}

            <form onSubmit={submit} className="mt-6 space-y-4" noValidate={false}>
              <div>
                <label htmlFor="login-email" className="field-label">
                  Officer ID / Email
                </label>
                <input id="login-email" name="username" type="email" autoComplete="username" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} className="w-full" required />
              </div>
              <div>
                <label htmlFor="login-password" className="field-label">
                  Password
                </label>
                <div className="relative">
                  <input id="login-password" name="password" type={showPw ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full pr-12" required />
                  <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw} className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full inline-flex items-center justify-center text-[#4B5563] hover:bg-[#EDEAE0]">
                    {showPw ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                  </button>
                </div>
              </div>
              {err && (
                <p key={errKey} className="anim-shake text-[13px] text-[#9B1C1C] font-medium bg-[#FEF2F2] border border-[#FECACA] rounded-[10px] px-3 py-2" role="alert">
                  {err}
                </p>
              )}
              <Button type="submit" loading={busy} className="w-full group">
                {busy ? "Signing in…" : t("signIn")}
                {!busy && <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />}
              </Button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#EDEAE0]">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[12.5px] font-bold text-[#0B1F3A]">Demo roles</p>
                <p className="text-[11.5px] text-[#6B7280]">
                  Password <code className="mono">{DEMO_PASSWORD_VALUE}</code>
                </p>
              </div>
              <div role="tablist" aria-label="Demo role categories" className="tab-strip mt-3">
                {DEMO_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={category === cat}
                    onClick={() => setCategory(cat)}
                    className={`px-3 text-[12px] font-semibold ${category === cat ? "bg-white text-[#0B1F3A]" : "text-[#4B5563] hover:text-[#0B1F3A]"}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div key={category} className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 anim-fade-in">
                {DEMO_ACCOUNTS_CATALOG.filter((a) => a.category === category).map((a) => {
                  const sel = username === a.email;
                  return (
                    <button
                      key={a.email}
                      type="button"
                      title={a.accessSummary}
                      aria-pressed={sel}
                      onClick={() => {
                        setUsername(a.email);
                        setPassword(DEMO_PASSWORD_VALUE);
                      }}
                      className={`text-left rounded-[12px] border px-3 py-2.5 min-h-[52px] ${sel ? "border-[#0B1F3A] bg-[#0B1F3A] text-white shadow-[var(--shadow-2)]" : "border-[#E4E0D4] bg-[#FAF9F5] hover:border-[#B9B4A4] hover:bg-white"}`}
                    >
                      <span className="block text-[13px] font-semibold truncate">{a.fullName}</span>
                      <span className={`block text-[11.5px] truncate ${sel ? "text-[#D4A23C]" : "text-[#6B7280]"}`}>{a.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <footer className="px-4 pb-5 text-center text-[11.5px] text-[#6B7280]">
          {t("disclaimer")} ·{" "}
          <Link to="/about" className="text-[#0B1F3A] font-semibold underline-offset-2 hover:underline">
            Public safeguards &amp; scope
          </Link>
        </footer>
      </main>
    </div>
  );
}
