import React, { createContext, useContext, useEffect, useState } from "react";
import { apiFetch, getClientSurface, getToken, setToken, UserInfo } from "../lib/api";
import { Lang, STRINGS } from "../i18n/strings";

interface AuthCtx {
  user: UserInfo | null;
  loading: boolean;
  locked: boolean;
  isLoopback: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  login: (username: string, password: string) => Promise<void>;
  lock: () => Promise<void>;
  unlock: (password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [isLoopback, setIsLoopback] = useState(true);
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem("tnciip_lang") === "ta" ? "ta" : "en"));

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("tnciip_lang", l);
    document.documentElement.lang = l;
  };

  const t = (key: string) => STRINGS[lang][key] || STRINGS.en[key] || key;

  useEffect(() => {
    document.documentElement.lang = lang;
    const tok = getToken();
    if (!tok) {
      setLoading(false);
      return;
    }
    apiFetch<{ user: UserInfo; is_screen_locked: boolean; is_loopback_client: boolean }>("/api/core/auth/me")
      .then((res) => {
        setUser(res.user);
        setLocked(res.is_screen_locked);
        setIsLoopback(res.is_loopback_client);
      })
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (username: string, password: string) => {
    const res = await apiFetch<{ access_token: string; user: UserInfo; is_screen_locked: boolean }>(
      "/api/core/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ username, password, client_surface: getClientSurface() }),
      }
    );
    setToken(res.access_token);
    setUser(res.user);
    setLocked(res.is_screen_locked);
  };

  const lock = async () => {
    await apiFetch("/api/core/auth/lock", { method: "POST" }).catch(() => {});
    setLocked(true);
  };

  const unlock = async (password: string) => {
    await apiFetch("/api/core/auth/unlock", { method: "POST", body: JSON.stringify({ password }) });
    setLocked(false);
  };

  const logout = async () => {
    await apiFetch("/api/core/auth/logout", { method: "POST" }).catch(() => {});
    setToken(null);
    setUser(null);
    setLocked(false);
  };

  return (
    <Ctx.Provider value={{ user, loading, locked, isLoopback, lang, setLang, t, login, lock, unlock, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
}
