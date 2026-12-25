export interface UserInfo {
  user_id: string;
  username: string;
  full_name: string;
  role: "PATROL_ANALYST" | "INVESTIGATING_OFFICER" | "SUPERVISOR" | "LEGAL_CELL" | "AUDITOR" | "ADMIN";
  badge_number?: string;
  station_name?: string;
  district?: string;
  preferred_lang: "en" | "ta";
}

export function getClientSurface(): "WEB" | "MOBILE_PWA" {
  if (typeof window === "undefined") return "WEB";
  return window.innerWidth < 768 ? "MOBILE_PWA" : "WEB";
}

export function getToken(): string | null {
  return sessionStorage.getItem("tnciip_token");
}

export function setToken(token: string | null): void {
  if (token) sessionStorage.setItem("tnciip_token", token);
  else sessionStorage.removeItem("tnciip_token");
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const IS_STATIC_DEMO =
  import.meta.env.VITE_STATIC_DEMO === "true" ||
  (typeof window !== "undefined" && window.location.hostname.endsWith("github.io"));

/**
 * Temporarily enables the P2 Local Offline Investigation module online & on mobile
 * for interactive demo purposes. Flip to `false` before production deployment to
 * restore strict air-gapped loopback-only enforcement.
 */
export const ENABLE_P2_ONLINE_DEMO = true;

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (IS_STATIC_DEMO) {
    const { staticDemoFetch } = await import("./staticDemo");
    return staticDemoFetch<T>(path, init);
  }
  const token = getToken();
  const headers = new Headers(init.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  headers.set("X-Client-Surface", getClientSurface());
  if (!(init.body instanceof FormData) && !headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // keep status text
    }
    throw new ApiError(res.status, detail);
  }
  return res.json() as Promise<T>;
}

export async function apiDownload(path: string, filename: string): Promise<void> {
  if (IS_STATIC_DEMO) {
    const blob = new Blob(
      [
        `TN-CIIP Static Preview Export (${filename})\n` +
          `Generated from synthetic client-side demo data only.\n` +
          `For real SHA-256 hashed PDF/DOCX/XLSX evidence exports, run the on-premise FastAPI backend (127.0.0.1:8080).\n`,
      ],
      { type: "text/plain;charset=utf-8" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.endsWith(".csv") ? filename : `${filename}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const token = getToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  headers.set("X-Client-Surface", getClientSurface());
  const res = await fetch(path, { headers });
  if (!res.ok) throw new ApiError(res.status, `Download failed (HTTP ${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
