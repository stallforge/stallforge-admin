"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { API_BASE, api, loadSession, type Session } from "@/lib/api";
import {
  applyPreset,
  readStoredPreset,
  readStoredTheme,
  THEME_EVENT,
  THEME_PRESETS,
  type AdminPreset,
  type AdminTheme,
} from "@/lib/theme";

export default function SettingsPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [health, setHealth] = useState<string>("—");
  const [openapi, setOpenapi] = useState<string>("—");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [principal, setPrincipal] = useState("clerk");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<AdminPreset>("precision");
  const [activeMode, setActiveMode] = useState<AdminTheme>("light");

  useEffect(() => {
    setSession(loadSession());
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
    if (!s) return;
    try {
      await api("/v1/auth/register", {
        method: "POST",
        token: s.token,
        body: JSON.stringify({ email, password, principal }),
      });
      setMsg(`Registered ${email} as ${principal}`);
      setErr(null);
      setEmail("");
      setPassword("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "register failed");
    }
  }

  async function persist() {
    const s = loadSession();
    if (!s) return;
    try {
      await api("/v1/admin/persist", { method: "POST", token: s.token });
      setMsg("Persist requested");
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "persist failed");
    }
  }

  return (
    <AppShell title="Settings" subtitle="Appearance, kernel connection, users, persistence">
      <PageBody>
        <Notice err={err} msg={msg} />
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

        <div className="grid gap-6 xl:grid-cols-2">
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
                    {session?.email} ({session?.principal})
                  </dd>
                </div>
              </dl>
            </CardContent>
            <CardFooter>
              <Button type="button" variant="outline" onClick={() => void persist()}>
                Force SQLite persist
              </Button>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Register user</CardTitle>
              <CardDescription>
                Owner-only. Maps email to RBAC principal (`owner` / `clerk`).
              </CardDescription>
            </CardHeader>
            <form onSubmit={register}>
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
                  <Field>
                    <FieldLabel>Principal</FieldLabel>
                    <Select value={principal} onValueChange={setPrincipal}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectItem value="clerk">clerk</SelectItem>
                          <SelectItem value="owner">owner</SelectItem>
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                </FieldGroup>
              </CardContent>
              <CardFooter>
                <Button type="submit">Create user</Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      </PageBody>
    </AppShell>
  );
}
