export const API_BASE =
  process.env.NEXT_PUBLIC_STALLFORGE_API ?? "http://127.0.0.1:8080";

export type Session = {
  token: string;
  email: string;
  principal: string;
  permissions?: string[];
  role?: string;
  user_id?: string;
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

/** Missing or non-array permissions is an empty grant, never a full grant. */
export function hasPerm(
  session: Session | null | undefined,
  key: string,
): boolean {
  const list = session?.permissions;
  if (!Array.isArray(list)) return false;
  return list.includes(key);
}

export function hasAnyPerm(
  session: Session | null | undefined,
  keys: readonly string[],
): boolean {
  return keys.some((key) => hasPerm(session, key));
}

/**
 * Paint helper for /v1/auth/me refresh.
 * meOk + array → that list. Failed me + saved array → saved (keep last list).
 * Missing saved → empty. Never treat a missing list as full access.
 */
export function nextSessionPermissions(
  saved: unknown,
  meOk: boolean,
  mePermissions: unknown,
): string[] {
  if (meOk && Array.isArray(mePermissions)) {
    return mePermissions.filter((item): item is string => typeof item === "string");
  }
  if (Array.isArray(saved)) {
    return saved.filter((item): item is string => typeof item === "string");
  }
  return [];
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

type MePayload = {
  email?: string;
  principal?: string;
  role?: string;
  user_id?: string;
  permissions?: unknown;
};

let refreshFailed = false;

export function sessionRefreshFailed(): boolean {
  return refreshFailed;
}

/** Confirm stored token still works against the live kernel. */
export async function validateSession(s: Session): Promise<boolean> {
  refreshFailed = false;
  const stored = loadSession() ?? s;
  const saved = Array.isArray(stored.permissions)
    ? stored.permissions
    : Array.isArray(s.permissions)
      ? s.permissions
      : undefined;
  try {
    const me = await api<MePayload>("/v1/auth/me", { token: s.token });
    const permissions = nextSessionPermissions(saved, true, me.permissions);
    const next: Session = {
      ...stored,
      token: stored.token || s.token,
      email: typeof me.email === "string" ? me.email : stored.email,
      principal:
        typeof me.principal === "string" ? me.principal : stored.principal,
      permissions,
    };
    if (typeof me.role === "string") next.role = me.role;
    if (typeof me.user_id === "string") next.user_id = me.user_id;
    saveSession(next);
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return false;
    }
    // Later failed me: keep the last saved list. Never write empty over a saved list.
    refreshFailed = true;
    const permissions = nextSessionPermissions(saved, false, undefined);
    if (Array.isArray(saved)) {
      const current = loadSession();
      if (current) {
        saveSession({ ...current, permissions });
      }
      return true;
    }
    // First load with no saved list: empty grant. Token is not 401, stay signed in.
    return true;
  }
}
