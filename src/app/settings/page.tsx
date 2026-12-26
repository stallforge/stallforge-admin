"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  API_BASE,
  ApiError,
  api,
  hasAnyPerm,
  hasPerm,
  loadSession,
  validateSession,
  type Session,
} from "@/lib/api";
import {
  applyPreset,
  readStoredPreset,
  readStoredTheme,
  THEME_EVENT,
  THEME_PRESETS,
  type AdminPreset,
  type AdminTheme,
} from "@/lib/theme";

type UserRow = { id: string; email: string; role: string; active: boolean };
type RoleRow = {
  id: string;
  code: string;
  description: string;
  assigned: number;
  locked: boolean;
  permissions: string[];
};
type PluginRow = {
  id: string;
  version?: string;
  kind?: string;
  active?: boolean;
  health?: boolean | string;
};

const PLUGIN_LIST_LOAD_ERR =
  "Could not load plugins. Confirm the kernel is running at the API base, then retry.";

const PLUGIN_KIND_RANK: Record<string, number> = {
  tax: 0,
  payment: 1,
  fulfillment: 2,
};

function pluginCell(value: string | undefined): string {
  return typeof value === "string" && value.length > 0 ? value : "—";
}

function pluginRowsFromBody(body: unknown): PluginRow[] {
  let raw: unknown[] | null = null;
  if (
    body &&
    typeof body === "object" &&
    Array.isArray((body as { plugins?: unknown }).plugins)
  ) {
    raw = (body as { plugins: unknown[] }).plugins;
  } else if (Array.isArray(body)) {
    raw = body;
  } else {
    throw new Error(PLUGIN_LIST_LOAD_ERR);
  }
  const rows: PluginRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.id !== "string") continue;
    rows.push({
      id: rec.id,
      version: typeof rec.version === "string" ? rec.version : undefined,
      kind: typeof rec.kind === "string" ? rec.kind : undefined,
      active: typeof rec.active === "boolean" ? rec.active : undefined,
      health:
        typeof rec.health === "boolean" || typeof rec.health === "string"
          ? rec.health
          : undefined,
    });
  }
  return sortPluginRows(rows);
}

function pluginKindRank(kind: string | undefined): number {
  if (kind && kind in PLUGIN_KIND_RANK) return PLUGIN_KIND_RANK[kind];
  return 3;
}

function sortPluginRows(rows: PluginRow[]): PluginRow[] {
  return [...rows].sort((a, b) => {
    const rankA = pluginKindRank(a.kind);
    const rankB = pluginKindRank(b.kind);
    if (rankA !== rankB) return rankA - rankB;
    if (rankA === 3) {
      const kindCmp = (a.kind ?? "").localeCompare(b.kind ?? "");
      if (kindCmp !== 0) return kindCmp;
    }
    const activeA = a.active === true ? 0 : 1;
    const activeB = b.active === true ? 0 : 1;
    if (activeA !== activeB) return activeA - activeB;
    return a.id.localeCompare(b.id);
  });
}

const PLUGIN_JAIL_ERR = "plugin filename must be a local .wasm name";

function jailedPluginFilename(raw: string): string | null {
  const filename = raw.trim();
  if (
    !filename ||
    filename.includes("..") ||
    filename.includes("/") ||
    filename.includes("\\") ||
    !filename.endsWith(".wasm")
  ) {
    return null;
  }
  return filename;
}

function pluginMutField(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function loadedPluginNotice(
  out: { id?: unknown; version?: unknown; kind?: unknown },
  rows: PluginRow[],
  filename: string,
  kind: string,
): string {
  const fallback =
    rows.find((row) => row.id === pluginMutField(out.id)) ??
    rows.find((row) => row.kind === (pluginMutField(out.kind) ?? kind)) ??
    rows.find((row) => typeof row.id === "string" && filename.startsWith(row.id));
  const id = pluginMutField(out.id) ?? fallback?.id ?? "—";
  const version = pluginMutField(out.version) ?? fallback?.version ?? "—";
  return `Loaded ${id} ${version}.`;
}

function upgradedPluginNotice(
  out: { id?: unknown; version?: unknown },
  rows: PluginRow[],
  previousId: string,
): string {
  const id = pluginMutField(out.id) ?? previousId;
  const fallback = rows.find((row) => row.id === id);
  const version = pluginMutField(out.version) ?? fallback?.version ?? "—";
  return `Upgraded ${id} to ${version}.`;
}

const PERMISSION_GROUPS: { title: string; keys: string[] }[] = [
  {
    title: "Catalog and stock",
    keys: ["catalog:read", "catalog:write", "stock:read", "stock:write"],
  },
  {
    title: "Orders and money",
    keys: ["orders:read", "orders:write", "payments:approve", "fulfillment:approve"],
  },
  {
    title: "People",
    keys: [
      "customers:read",
      "customers:write",
      "returns:read",
      "returns:write",
      "audit:read",
    ],
  },
  { title: "Control", keys: ["settings:write", "roles:admin", "users:admin", "plugins:write"] },
];

function callerRole(session: Session | null): string {
  if (!session) return "";
  return session.role || session.principal || "";
}

function isOwnerCaller(session: Session | null): boolean {
  return callerRole(session) === "owner";
}

function isPermanentRole(code: string, locked: boolean): boolean {
  return locked || code === "owner" || code === "user";
}

function encodeEmail(email: string): string {
  return encodeURIComponent(email);
}

function groupedCatalog(catalog: string[]): { title: string; keys: string[] }[] {
  const remaining = new Set(catalog);
  const groups = PERMISSION_GROUPS.map((group) => {
    const keys = group.keys.filter((key) => remaining.has(key));
    for (const key of keys) remaining.delete(key);
    return { title: group.title, keys };
  }).filter((group) => group.keys.length > 0);
  if (remaining.size > 0) {
    groups.push({ title: "Other", keys: [...remaining] });
  }
  return groups;
}

export default function SettingsPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<string>("");
  const [health, setHealth] = useState<string>("—");
  const [openapi, setOpenapi] = useState<string>("—");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [actorPassword, setActorPassword] = useState("");
  const [principal, setPrincipal] = useState("user");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [plugins, setPlugins] = useState<PluginRow[]>([]);
  const [pluginsLoading, setPluginsLoading] = useState(true);
  const [pluginsError, setPluginsError] = useState(false);
  const [pluginsListErr, setPluginsListErr] = useState<string | null>(null);
  const [pluginFilename, setPluginFilename] = useState("");
  const [pluginKind, setPluginKind] = useState("tax");
  const [catalog, setCatalog] = useState<string[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [draftRole, setDraftRole] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<AdminPreset>("precision");
  const [activeMode, setActiveMode] = useState<AdminTheme>("light");
  const [deactivateEmail, setDeactivateEmail] = useState<string | null>(null);
  const [ownerAssignEmail, setOwnerAssignEmail] = useState<string | null>(null);
  const [ownerPassword, setOwnerPassword] = useState("");
  const [deleteRole, setDeleteRole] = useState<string | null>(null);
  const [upgradePlugin, setUpgradePlugin] = useState<PluginRow | null>(null);
  const [upgradeFilename, setUpgradeFilename] = useState("");
  const [unloadPlugin, setUnloadPlugin] = useState<PluginRow | null>(null);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [roleCode, setRoleCode] = useState("");
  const [roleDescription, setRoleDescription] = useState("");
  const [rolePerms, setRolePerms] = useState<string[]>([]);

  const canConnection = hasPerm(session, "settings:write");
  const canUsers = hasAnyPerm(session, ["users:admin", "roles:admin"]);
  const canRoles = hasPerm(session, "roles:admin");
  const canPlugins = hasPerm(session, "plugins:write");
  const canOpen = canConnection || canUsers || canRoles || canPlugins;
  const ownerCaller = isOwnerCaller(session);

  const pickerRoles = useMemo(() => {
    const list = roles.length > 0 ? roles : [{ code: "user" } as RoleRow];
    return list.filter((role) => role.code !== "owner" || ownerCaller);
  }, [roles, ownerCaller]);

  const refreshUsers = useCallback(async (token: string) => {
    const res = await api<{ users: { email: string; role: string; active: boolean }[] }>(
      "/v1/users",
      { token },
    );
    setUsers(
      (res.users ?? []).map((row) => ({
        id: row.email,
        email: row.email,
        role: row.role,
        active: row.active,
      })),
    );
  }, []);

  const refreshRoles = useCallback(async (token: string) => {
    const res = await api<{
      roles: {
        code: string;
        description: string;
        assigned?: number;
        locked?: boolean;
        permissions?: string[];
      }[];
    }>("/v1/roles", { token });
    setRoles(
      (res.roles ?? []).map((row) => ({
        id: row.code,
        code: row.code,
        description: row.description ?? "",
        assigned: typeof row.assigned === "number" ? row.assigned : 0,
        locked: Boolean(row.locked),
        permissions: Array.isArray(row.permissions) ? row.permissions : [],
      })),
    );
  }, []);

  const refreshCatalog = useCallback(async (token: string) => {
    const res = await api<{ permissions: string[] }>("/v1/permissions", { token });
    const list = Array.isArray(res.permissions)
      ? res.permissions.filter((item): item is string => typeof item === "string")
      : [];
    if (list.length === 0) {
      setCatalog([]);
      setCatalogLoaded(false);
      throw new Error("Permission catalog failed to load");
    }
    setCatalog(list);
    setCatalogLoaded(true);
  }, []);

  useEffect(() => {
    const stored = loadSession();
    if (!stored) return;
    void validateSession(stored).finally(() => {
      const next = loadSession() ?? stored;
      setSession(next);
      setReady(true);
    });
    void api<{ status: string }>("/health")
      .then((h) => setHealth(h.status))
      .catch(() => setHealth("unreachable"));
    fetch(`${API_BASE}/openapi.json`)
      .then((r) => setOpenapi(r.ok ? "available" : "missing"))
      .catch(() => setOpenapi("unreachable"));
  }, []);

  useEffect(() => {
    const sync = () => {
      setActivePreset(readStoredPreset());
      setActiveMode(readStoredTheme());
    };
    sync();
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!ready || !session || !canOpen) return;
    if (!tab) {
      if (canConnection) setTab("connection");
      else if (canUsers) setTab("users");
      else if (canRoles) setTab("roles");
      else {
        setPluginsLoading(true);
        setTab("plugins");
      }
    }
  }, [ready, session, canOpen, canConnection, canUsers, canRoles, tab]);

  useEffect(() => {
    if (!ready || !session || !canOpen) return;
    const token = session.token;
    void (async () => {
      try {
        if (canUsers) {
          await Promise.all([refreshUsers(token), refreshRoles(token)]);
        } else if (canRoles) {
          await refreshRoles(token);
        }
        if (canRoles) {
          await refreshCatalog(token);
        }
      } catch (e) {
        setErr((prev) => prev ?? (e instanceof Error ? e.message : "load failed"));
      }
    })();
  }, [ready, session, canOpen, canUsers, canRoles, refreshUsers, refreshRoles, refreshCatalog]);

  useEffect(() => {
    if (!ready || !session || !canPlugins) return;
    if (tab !== "plugins") return;
    const token = session.token;
    let cancelled = false;
    setPluginsLoading(true);
    setPluginsError(false);
    setPluginsListErr(null);
    void (async () => {
      try {
        const body = await api<unknown>("/v1/plugins", { token });
        if (cancelled) return;
        setPlugins(pluginRowsFromBody(body));
        setPluginsError(false);
        setPluginsListErr(null);
        setErr((prev) =>
          prev && prev.startsWith("Could not load plugins") ? null : prev,
        );
      } catch (e) {
        if (cancelled) return;
        setPlugins([]);
        setPluginsError(true);
        const listErr =
          e instanceof ApiError && e.status === 403
            ? `Could not load plugins. ${e.message}. Ask the owner to grant plugins:write.`
            : PLUGIN_LIST_LOAD_ERR;
        setPluginsListErr(listErr);
        setErr((prev) =>
          prev && !prev.startsWith("Could not load plugins") ? prev : listErr,
        );
      } finally {
        if (!cancelled) setPluginsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, session, canPlugins, tab]);

  async function refreshPlugins(token: string): Promise<PluginRow[]> {
    const body = await api<unknown>("/v1/plugins", { token });
    const rows = pluginRowsFromBody(body);
    setPlugins(rows);
    setPluginsError(false);
    return rows;
  }

  async function loadPlugin(e: FormEvent) {
    e.preventDefault();
    const s = loadSession();
    if (!s || busyRef.current) return;
    const filename = jailedPluginFilename(pluginFilename);
    if (!filename) {
      setMsg(null);
      setErr(
        `Plugin was not loaded. ${PLUGIN_JAIL_ERR}. Check the filename, then try again.`,
      );
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const out = await api<{ id?: unknown; version?: unknown; kind?: unknown }>(
        "/v1/plugins",
        {
          method: "POST",
          token: s.token,
          body: JSON.stringify({ filename, kind: pluginKind }),
        },
      );
      setPluginFilename("");
      try {
        const rows = await refreshPlugins(s.token);
        setMsg(loadedPluginNotice(out, rows, filename, pluginKind));
        setErr(null);
      } catch {
        setPluginsError(true);
        setErr(PLUGIN_LIST_LOAD_ERR);
      }
    } catch (err) {
      const apiErr = err instanceof Error ? err.message : "load failed";
      setMsg(null);
      setErr(
        `Plugin was not loaded. ${apiErr}. Check the filename, then try again.`,
      );
      try {
        await refreshPlugins(s.token);
      } catch {
        setPluginsError(true);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function confirmUpgrade() {
    const s = loadSession();
    if (!s || !upgradePlugin || busyRef.current) return;
    const filename = jailedPluginFilename(upgradeFilename);
    if (!filename) {
      setMsg(null);
      setErr(
        `Plugin was not upgraded. ${PLUGIN_JAIL_ERR}. The previous plugin stays active if the health check failed.`,
      );
      try {
        await refreshPlugins(s.token);
      } catch {
        setPluginsError(true);
      }
      return;
    }
    const previousId = upgradePlugin.id;
    busyRef.current = true;
    setBusy(true);
    try {
      const out = await api<{ id?: unknown; version?: unknown }>(
        `/v1/plugins/${encodeURIComponent(previousId)}/upgrade`,
        {
          method: "POST",
          token: s.token,
          body: JSON.stringify({ filename }),
        },
      );
      setUpgradePlugin(null);
      setUpgradeFilename("");
      try {
        const rows = await refreshPlugins(s.token);
        setMsg(upgradedPluginNotice(out, rows, previousId));
        setErr(null);
      } catch {
        setPluginsError(true);
        setErr(PLUGIN_LIST_LOAD_ERR);
      }
    } catch (err) {
      const apiErr = err instanceof Error ? err.message : "upgrade failed";
      setMsg(null);
      setErr(
        `Plugin was not upgraded. ${apiErr}. The previous plugin stays active if the health check failed.`,
      );
      try {
        await refreshPlugins(s.token);
      } catch {
        setPluginsError(true);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function confirmUnload() {
    const s = loadSession();
    if (!s || !unloadPlugin || busyRef.current) return;
    const id = unloadPlugin.id;
    const kind = pluginCell(unloadPlugin.kind);
    busyRef.current = true;
    setBusy(true);
    try {
      await api(`/v1/plugins/${encodeURIComponent(id)}/unload`, {
        method: "POST",
        token: s.token,
      });
      setUnloadPlugin(null);
      try {
        await refreshPlugins(s.token);
        setMsg(`Unloaded ${id}. The ${kind} slot uses the default plugin.`);
        setErr(null);
      } catch {
        setPluginsError(true);
        setErr(PLUGIN_LIST_LOAD_ERR);
      }
    } catch (err) {
      const apiErr = err instanceof Error ? err.message : "unload failed";
      setMsg(null);
      setErr(
        `Plugin was not unloaded. ${apiErr}. Tax, payment, and fulfillment slots cannot stay empty.`,
      );
      try {
        await refreshPlugins(s.token);
      } catch {
        setPluginsError(true);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function selectPreset(preset: AdminPreset) {
    applyPreset(preset);
    setActivePreset(preset);
    const meta = THEME_PRESETS.find((item) => item.id === preset);
    setMsg(`Theme switched to ${meta?.name ?? preset}.`);
    setErr(null);
  }

  async function register(e: FormEvent) {
    e.preventDefault();
    const s = loadSession();
    if (!s || busy) return;
    await submitRegister(s.token, principal);
  }

  async function submitRegister(token: string, role: string) {
    setBusy(true);
    try {
      await api("/v1/auth/register", {
        method: "POST",
        token,
        body: JSON.stringify({
          email,
          password,
          principal: role,
          ...(role === "owner" ? { actor_password: actorPassword } : {}),
        }),
      });
      setMsg(`Registered ${email} as ${role}`);
      setErr(null);
      setEmail("");
      setPassword("");
      setActorPassword("");
      setPrincipal("user");
      await refreshUsers(token);
      if (canRoles || canUsers) await refreshRoles(token);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "register failed");
    } finally {
      setBusy(false);
    }
  }

  async function persist() {
    const s = loadSession();
    if (!s || busy) return;
    setBusy(true);
    try {
      await api("/v1/admin/persist", { method: "POST", token: s.token });
      setMsg("Persist requested");
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "persist failed");
    } finally {
      setBusy(false);
    }
  }

  async function assignRole(targetEmail: string, role: string, stepUp?: string) {
    const s = loadSession();
    if (!s || busy) return;
    setBusy(true);
    try {
      const body =
        role === "owner"
          ? { role, password: stepUp ?? "" }
          : { role };
      await api(`/v1/users/${encodeEmail(targetEmail)}/role`, {
        method: "PUT",
        token: s.token,
        body: JSON.stringify(body),
      });
      setMsg(`Assigned ${targetEmail} to ${role}`);
      setErr(null);
      setOwnerAssignEmail(null);
      setOwnerPassword("");
      setDraftRole((prev) => {
        const next = { ...prev };
        delete next[targetEmail];
        return next;
      });
      await refreshUsers(s.token);
      await refreshRoles(s.token);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "assign failed");
    } finally {
      setBusy(false);
    }
  }

  function requestAssign(targetEmail: string) {
    const next = draftRole[targetEmail];
    if (!next) return;
    if (next === "owner") {
      setOwnerAssignEmail(targetEmail);
      setOwnerPassword("");
      return;
    }
    void assignRole(targetEmail, next);
  }

  async function setActive(targetEmail: string, active: boolean) {
    const s = loadSession();
    if (!s || busy) return;
    setBusy(true);
    try {
      await api(`/v1/users/${encodeEmail(targetEmail)}/active`, {
        method: "PUT",
        token: s.token,
        body: JSON.stringify({ active }),
      });
      setMsg(active ? `Reactivated ${targetEmail}` : `Deactivated ${targetEmail}`);
      setErr(null);
      setDeactivateEmail(null);
      await refreshUsers(s.token);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "status change failed");
    } finally {
      setBusy(false);
    }
  }

  function startCreateRole() {
    setEditingCode(null);
    setRoleCode("");
    setRoleDescription("");
    setRolePerms([]);
  }

  function startEditRole(row: RoleRow) {
    setEditingCode(row.code);
    setRoleCode(row.code);
    setRoleDescription(row.description);
    setRolePerms([...row.permissions]);
  }

  function togglePerm(key: string, on: boolean) {
    setRolePerms((prev) => {
      if (on) return prev.includes(key) ? prev : [...prev, key];
      return prev.filter((item) => item !== key);
    });
  }

  function permissionsForSave(): string[] {
    const held = new Set(
      Array.isArray(session?.permissions) ? session?.permissions : [],
    );
    const selected = rolePerms.filter((key) => hasPerm(session, key) || ownerCaller);
    if (!editingCode) return selected;
    const original = roles.find((row) => row.code === editingCode)?.permissions ?? [];
    const lockedKeep = original.filter((key) => !held.has(key) && !ownerCaller);
    return [...new Set([...selected, ...lockedKeep])];
  }

  async function saveRole(e: FormEvent) {
    e.preventDefault();
    const s = loadSession();
    if (!s || busy) return;
    if (!catalogLoaded) {
      setErr("Permission catalog failed to load");
      return;
    }
    setBusy(true);
    try {
      const permissions = permissionsForSave();
      if (editingCode) {
        await api(`/v1/roles/${encodeURIComponent(editingCode)}`, {
          method: "PUT",
          token: s.token,
          body: JSON.stringify({ description: roleDescription, permissions }),
        });
        setMsg(`Updated role ${editingCode}`);
      } else {
        await api("/v1/roles", {
          method: "POST",
          token: s.token,
          body: JSON.stringify({
            code: roleCode,
            description: roleDescription,
            permissions,
          }),
        });
        setMsg(`Created role ${roleCode}`);
      }
      setErr(null);
      startCreateRole();
      await refreshRoles(s.token);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "role save failed");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDeleteRole() {
    const s = loadSession();
    if (!s || !deleteRole || busy) return;
    setBusy(true);
    try {
      await api(`/v1/roles/${encodeURIComponent(deleteRole)}`, {
        method: "DELETE",
        token: s.token,
      });
      setMsg(`Deleted role ${deleteRole}. Holders move to user.`);
      setErr(null);
      if (editingCode === deleteRole) startCreateRole();
      setDeleteRole(null);
      await Promise.all([refreshRoles(s.token), canUsers ? refreshUsers(s.token) : Promise.resolve()]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "role delete failed");
    } finally {
      setBusy(false);
    }
  }

  const activeOwnerCount = users.filter((row) => row.role === "owner" && row.active).length;
  const selfEmail = (session?.email ?? "").toLowerCase();

  const userColumns: Column<UserRow>[] = [
    { key: "email", header: "Email", cell: (r) => r.email },
    { key: "role", header: "Role", cell: (r) => r.role },
    {
      key: "active",
      header: "Status",
      cell: (r) => <StatusBadge>{r.active ? "Active" : "Inactive"}</StatusBadge>,
    },
    {
      key: "actions",
      header: "Actions",
      cell: (r) => {
        const selected = draftRole[r.email] ?? r.role;
        const lastActiveOwner = r.role === "owner" && r.active && activeOwnerCount <= 1;
        const isSelf = r.email.toLowerCase() === selfEmail;
        return (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selected}
              onValueChange={(value) =>
                setDraftRole((prev) => ({ ...prev, [r.email]: value }))
              }
            >
              <SelectTrigger size="sm" className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {pickerRoles.map((role) => (
                    <SelectItem key={role.code} value={role.code}>
                      {role.code}
                    </SelectItem>
                  ))}
                  {!pickerRoles.some((role) => role.code === r.role) ? (
                    <SelectItem value={r.role}>{r.role}</SelectItem>
                  ) : null}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || selected === r.role}
              onClick={() => requestAssign(r.email)}
            >
              Assign
            </Button>
            {r.active ? (
              lastActiveOwner || isSelf ? null : (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => setDeactivateEmail(r.email)}
                >
                  Deactivate
                </Button>
              )
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void setActive(r.email, true)}
              >
                Reactivate
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const roleColumns: Column<RoleRow>[] = [
    { key: "code", header: "Code", cell: (r) => <span className="font-mono text-xs">{r.code}</span> },
    { key: "description", header: "Description", cell: (r) => r.description || "—" },
    { key: "assigned", header: "Assigned", cell: (r) => String(r.assigned) },
    {
      key: "locked",
      header: "Locked",
      cell: (r) => (isPermanentRole(r.code, r.locked) ? "Yes" : "No"),
    },
    {
      key: "actions",
      header: "Actions",
      cell: (r) =>
        isPermanentRole(r.code, r.locked) ? (
          <span className="text-[12px] text-[var(--admin-muted)]">Permanent</span>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => startEditRole(r)}
            >
              Edit
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => setDeleteRole(r.code)}
            >
              Delete
            </Button>
          </div>
        ),
    },
  ];

  const catalogGroups = groupedCatalog(catalog);

  const pluginColumns: Column<PluginRow>[] = [
    {
      key: "id",
      header: "Id",
      cell: (r) => <span className="font-mono text-xs">{r.id}</span>,
    },
    {
      key: "version",
      header: "Version",
      cell: (r) => <span className="font-mono text-xs">{pluginCell(r.version)}</span>,
    },
    {
      key: "kind",
      header: "Kind",
      cell: (r) => <span className="font-mono text-xs">{pluginCell(r.kind)}</span>,
    },
    {
      key: "active",
      header: "Active",
      cell: (r) =>
        typeof r.active === "boolean" ? (
          <StatusBadge>{r.active ? "Active" : "Inactive"}</StatusBadge>
        ) : (
          "—"
        ),
    },
    {
      key: "health",
      header: "Health",
      cell: (r) => {
        if (r.health === true) return <StatusBadge>Healthy</StatusBadge>;
        if (r.health === false) return <StatusBadge>Unhealthy</StatusBadge>;
        if (typeof r.health === "string" && r.health.length > 0) {
          return <StatusBadge>{r.health}</StatusBadge>;
        }
        return "—";
      },
    },
    {
      key: "actions",
      header: "Actions",
      cell: (r) => (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setUpgradePlugin(r);
              setUpgradeFilename("");
            }}
          >
            Upgrade plugin
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={() => setUnloadPlugin(r)}
          >
            Unload plugin
          </Button>
        </div>
      ),
    },
  ];

  if (ready && session && !canOpen) {
    return (
      <AppShell title="Settings" subtitle="Connection, users, roles, and plugins">
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Settings." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell title="Settings" subtitle="Connection, users, roles, and plugins">
      <PageBody>
        <Notice err={err} msg={msg} />
        {ready && canOpen ? (
          <Tabs
            value={tab || undefined}
            onValueChange={(value) => {
              if (value === "plugins") setPluginsLoading(true);
              setTab(value);
            }}
          >
            <TabsList>
              {canConnection ? <TabsTrigger value="connection">Connection</TabsTrigger> : null}
              {canUsers ? <TabsTrigger value="users">Users</TabsTrigger> : null}
              {canRoles ? <TabsTrigger value="roles">Roles</TabsTrigger> : null}
              {canPlugins ? <TabsTrigger value="plugins">Plugins</TabsTrigger> : null}
            </TabsList>

            {canConnection ? (
              <TabsContent value="connection" className="flex flex-col gap-5 pt-4">
                <section
                  aria-labelledby="appearance-heading"
                  className="admin-panel flex flex-col gap-5 p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--admin-border)] pb-4">
                    <div className="flex flex-col gap-1">
                      <h2 id="appearance-heading" className="text-[18px] font-semibold">
                        Appearance &amp; Themes
                      </h2>
                      <p className="text-[13px] text-[var(--admin-muted)]">
                        All 4 visual presets stay available live in both Light (default) and Dark modes. Your selection persists locally.
                      </p>
                    </div>
                    <ThemeSwitch />
                  </div>
                  <div data-testid="theme-preset-grid" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {THEME_PRESETS.map((preset) => {
                      const selected = activePreset === preset.id;
                      const swatches = activeMode === "dark" ? preset.darkSwatches : preset.lightSwatches;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`theme-preset-${preset.id}`}
                          aria-pressed={selected}
                          onClick={() => selectPreset(preset.id)}
                          className={`flex cursor-pointer flex-col gap-3 rounded-[var(--admin-radius-card)] border p-4 text-left transition-all ${
                            selected
                              ? "border-[var(--admin-accent)] bg-[var(--admin-accent-soft)]/50 ring-1 ring-[var(--admin-accent)]"
                              : "border-[var(--admin-border)] bg-[var(--admin-card)] hover:border-[var(--admin-border-strong)] hover:bg-[var(--admin-surface-2)]/50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[14.5px] font-semibold">{preset.name}</span>
                              <span className="text-[12px] text-[var(--admin-muted)]">{preset.tagline}</span>
                            </div>
                            {selected ? (
                              <StatusBadge>Active</StatusBadge>
                            ) : (
                              <span className="rounded-full border border-[var(--admin-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--admin-muted)]">
                                Select
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-shell)] p-2.5">
                            <span className="h-5 w-5 rounded-full border border-black/10" style={{ background: swatches.bg }} title="Canvas" />
                            <span className="h-5 w-5 rounded-full border border-black/10" style={{ background: swatches.surface }} title="Surface" />
                            <span className="h-5 w-5 rounded-full border border-black/10" style={{ background: swatches.accent }} title="Accent" />
                            <span className="h-5 w-5 rounded-full border border-black/10" style={{ background: swatches.ink }} title="Ink" />
                            <span className="ml-auto font-mono text-[11px] text-[var(--admin-muted)]">{preset.id}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <Card>
                  <CardHeader>
                    <CardTitle>Kernel connection</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <dl className="flex flex-col gap-3 text-sm">
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">API base</dt>
                        <dd className="font-mono text-xs">{API_BASE}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Health</dt>
                        <dd>{health}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">OpenAPI</dt>
                        <dd>{openapi}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">Signed in as</dt>
                        <dd>
                          {session?.email} ({callerRole(session)})
                        </dd>
                      </div>
                    </dl>
                  </CardContent>
                  <CardFooter>
                    <Button type="button" variant="outline" disabled={busy} onClick={() => void persist()}>
                      Force SQLite persist
                    </Button>
                  </CardFooter>
                </Card>
              </TabsContent>
            ) : null}

            {canUsers ? (
              <TabsContent value="users" className="flex flex-col gap-5 pt-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Register user</CardTitle>
                    <CardDescription>
                      New accounts start on user unless you assign another role.
                    </CardDescription>
                  </CardHeader>
                  <form onSubmit={(e) => void register(e)}>
                    <CardContent>
                      <FieldGroup>
                        <Field>
                          <FieldLabel htmlFor="reg-email">Email</FieldLabel>
                          <Input
                            id="reg-email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            type="email"
                            required
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor="reg-password">Password</FieldLabel>
                          <Input
                            id="reg-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            type="password"
                            minLength={8}
                            required
                          />
                        </Field>
                        {principal === "owner" ? (
                          <Field>
                            <FieldLabel htmlFor="reg-actor-password">
                              Current password
                            </FieldLabel>
                            <Input
                              id="reg-actor-password"
                              value={actorPassword}
                              onChange={(e) => setActorPassword(e.target.value)}
                              type="password"
                              required
                            />
                          </Field>
                        ) : null}
                        <Field>
                          <FieldLabel>Role</FieldLabel>
                          <Select value={principal} onValueChange={setPrincipal}>
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                {pickerRoles.map((role) => (
                                  <SelectItem key={role.code} value={role.code}>
                                    {role.code}
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </Field>
                      </FieldGroup>
                    </CardContent>
                    <CardFooter>
                      <Button type="submit" disabled={busy}>
                        Create user
                      </Button>
                    </CardFooter>
                  </form>
                </Card>
                <DataTable columns={userColumns} rows={users} empty="No users yet" />
              </TabsContent>
            ) : null}

            {canRoles ? (
              <TabsContent value="roles" className="flex flex-col gap-5 pt-4">
                <DataTable columns={roleColumns} rows={roles} empty="No roles yet" />
                <Card>
                  <CardHeader>
                    <CardTitle>{editingCode ? `Edit ${editingCode}` : "Create role"}</CardTitle>
                    <CardDescription>
                      You can grant only keys you already hold.
                    </CardDescription>
                  </CardHeader>
                  <form onSubmit={(e) => void saveRole(e)}>
                    <CardContent>
                      <FieldGroup>
                        {editingCode ? null : (
                          <Field>
                            <FieldLabel htmlFor="role-code">Code</FieldLabel>
                            <Input
                              id="role-code"
                              value={roleCode}
                              onChange={(e) => setRoleCode(e.target.value)}
                              required
                            />
                          </Field>
                        )}
                        <Field>
                          <FieldLabel htmlFor="role-description">Description</FieldLabel>
                          <Input
                            id="role-description"
                            value={roleDescription}
                            onChange={(e) => setRoleDescription(e.target.value)}
                          />
                        </Field>
                        {catalogLoaded ? (
                          catalogGroups.map((group) => (
                            <div key={group.title} className="flex flex-col gap-2">
                              <p className="text-sm font-medium">{group.title}</p>
                              {group.keys.map((key) => {
                                const held = hasPerm(session, key);
                                const checked = held
                                  ? rolePerms.includes(key)
                                  : Boolean(editingCode) && rolePerms.includes(key);
                                return (
                                  <label key={key} className="flex items-center gap-2 text-sm">
                                    <Checkbox
                                      checked={checked}
                                      disabled={!held || busy}
                                      onCheckedChange={(value) => togglePerm(key, value === true)}
                                    />
                                    <span className="font-mono text-xs">{key}</span>
                                    {!held ? (
                                      <span className="text-[12px] text-muted-foreground">
                                        You can grant only keys you already hold.
                                      </span>
                                    ) : null}
                                  </label>
                                );
                              })}
                            </div>
                          ))
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            Permission catalog is unavailable. Saving is blocked until it loads.
                          </p>
                        )}
                      </FieldGroup>
                    </CardContent>
                    <CardFooter className="gap-2">
                      <Button type="submit" disabled={busy || !catalogLoaded}>
                        {editingCode ? "Save role" : "Create role"}
                      </Button>
                      {editingCode ? (
                        <Button type="button" variant="outline" disabled={busy} onClick={startCreateRole}>
                          Cancel edit
                        </Button>
                      ) : null}
                    </CardFooter>
                  </form>
                </Card>
              </TabsContent>
            ) : null}

            {canPlugins ? (
              <TabsContent value="plugins" className="flex flex-col gap-6 pt-4">
                {pluginsLoading ? (
                  <p className="text-[14px] leading-[1.5] text-[var(--admin-muted)]">
                    Loading plugins…
                  </p>
                ) : pluginsError ? (
                  pluginsListErr && err !== pluginsListErr ? (
                    <Notice err={pluginsListErr} />
                  ) : null
                ) : (
                  <>
                    <DataTable
                      columns={pluginColumns}
                      rows={plugins}
                      empty="No plugins listed"
                    />
                    <Card>
                      <CardHeader>
                        <CardTitle>Load plugin</CardTitle>
                        <CardDescription>
                          Enter the .wasm filename already on the kernel plugin
                          directory. This screen does not store the file.
                        </CardDescription>
                      </CardHeader>
                      <form onSubmit={(e) => void loadPlugin(e)}>
                        <CardContent>
                          <FieldGroup>
                            <Field>
                              <FieldLabel htmlFor="plugin-filename">Filename</FieldLabel>
                              <Input
                                id="plugin-filename"
                                value={pluginFilename}
                                onChange={(e) => setPluginFilename(e.target.value)}
                                placeholder="tax-percent.wasm"
                                autoComplete="off"
                                required
                                className="overflow-x-auto font-mono text-xs"
                              />
                            </Field>
                            <Field>
                              <FieldLabel>Kind</FieldLabel>
                              <Select value={pluginKind} onValueChange={setPluginKind}>
                                <SelectTrigger className="w-full">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectGroup>
                                    <SelectItem value="tax">tax</SelectItem>
                                    <SelectItem value="payment">payment</SelectItem>
                                    <SelectItem value="fulfillment">
                                      fulfillment
                                    </SelectItem>
                                  </SelectGroup>
                                </SelectContent>
                              </Select>
                            </Field>
                          </FieldGroup>
                        </CardContent>
                        <CardFooter>
                          <Button type="submit" disabled={busy}>
                            Load plugin
                          </Button>
                        </CardFooter>
                      </form>
                    </Card>
                  </>
                )}
              </TabsContent>
            ) : null}
          </Tabs>
        ) : null}

        <AlertDialog
          open={deactivateEmail !== null}
          onOpenChange={(open) => {
            if (!open) setDeactivateEmail(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Deactivate user</AlertDialogTitle>
              <AlertDialogDescription>
                {deactivateEmail
                  ? `Deactivate ${deactivateEmail}? They cannot sign in until reactivated.`
                  : "Deactivate this user?"}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={busy || !deactivateEmail}
                onClick={(event) => {
                  event.preventDefault();
                  if (deactivateEmail) void setActive(deactivateEmail, false);
                }}
              >
                Deactivate
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={ownerAssignEmail !== null}
          onOpenChange={(open) => {
            if (!open) {
              setOwnerAssignEmail(null);
              setOwnerPassword("");
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Assign owner</AlertDialogTitle>
              <AlertDialogDescription>
                Confirm with your current password before assigning the owner role.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Field>
              <FieldLabel htmlFor="owner-step-up">Current password</FieldLabel>
              <Input
                id="owner-step-up"
                type="password"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                autoComplete="current-password"
              />
            </Field>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
              <Button
                type="button"
                disabled={busy || !ownerPassword || !ownerAssignEmail}
                onClick={() => {
                  if (!ownerAssignEmail) return;
                  void assignRole(ownerAssignEmail, "owner", ownerPassword);
                }}
              >
                Assign owner
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={deleteRole !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteRole(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete role</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteRole
                  ? `Delete ${deleteRole}? Holders move to user.`
                  : "Delete this role? Holders move to user."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={busy || !deleteRole}
                onClick={(event) => {
                  event.preventDefault();
                  void confirmDeleteRole();
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={upgradePlugin !== null}
          onOpenChange={(open) => {
            if (!open && !busy && !busyRef.current) {
              setUpgradePlugin(null);
              setUpgradeFilename("");
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Upgrade plugin</AlertDialogTitle>
              <AlertDialogDescription>
                {upgradePlugin
                  ? `Load a new .wasm filename for ${upgradePlugin.id}. A failed health check keeps the current plugin.`
                  : "Load a new .wasm filename. A failed health check keeps the current plugin."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Field>
              <FieldLabel htmlFor="plugin-upgrade-filename">Filename</FieldLabel>
              <Input
                id="plugin-upgrade-filename"
                value={upgradeFilename}
                onChange={(e) => setUpgradeFilename(e.target.value)}
                placeholder="tax-percent.wasm"
                autoComplete="off"
                className="overflow-x-auto font-mono text-xs"
              />
            </Field>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>Keep current plugin</AlertDialogCancel>
              <Button
                type="button"
                disabled={busy || !upgradeFilename.trim() || !upgradePlugin}
                onClick={() => void confirmUpgrade()}
              >
                Upgrade plugin
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog
          open={unloadPlugin !== null}
          onOpenChange={(open) => {
            if (!open && !busy && !busyRef.current) setUnloadPlugin(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Unload plugin</AlertDialogTitle>
              <AlertDialogDescription>
                {unloadPlugin
                  ? `Unload ${unloadPlugin.id}? The ${pluginCell(unloadPlugin.kind)} slot falls back to the default plugin. Plugin tables stay.`
                  : "Unload this plugin? The slot falls back to the default plugin. Plugin tables stay."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy}>Keep plugin loaded</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={busy || !unloadPlugin}
                onClick={(event) => {
                  event.preventDefault();
                  void confirmUnload();
                }}
              >
                Unload plugin
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </PageBody>
    </AppShell>
  );
}
