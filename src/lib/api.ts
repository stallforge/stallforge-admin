export const API_BASE =
  process.env.NEXT_PUBLIC_STALLFORGE_API ?? "http://127.0.0.1:8080";

export type Session = {
  token: string;
  email: string;
  principal: string;
};

const KEY = "sf_admin_session";

export function loadSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearSession() {
  localStorage.removeItem(KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Drop local session and bounce to login when the kernel rejects the token. */
function handleUnauthorized() {
  if (typeof window === "undefined") return;
  clearSession();
  if (window.location.pathname !== "/") {
    window.location.replace("/");
  }
}

export async function api<T>(
  path: string,
  opts: RequestInit & { token?: string } = {},
): Promise<T> {
  const headers = new Headers(opts.headers);
  if (opts.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  if (opts.token) headers.set("authorization", `Bearer ${opts.token}`);
  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) handleUnauthorized();
    throw new ApiError(res.status, data.error ?? res.statusText);
  }
  return data as T;
}

/** Confirm stored token still works against the live kernel. */
export async function validateSession(s: Session): Promise<boolean> {
  try {
    await api("/v1/auth/me", { token: s.token });
    return true;
  } catch {
    return false;
  }
}
