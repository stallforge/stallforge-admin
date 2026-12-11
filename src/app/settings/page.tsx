"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { Button } from "@/components/ui/Button";
import { API_BASE, api, loadSession, type Session } from "@/lib/api";

export default function SettingsPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [health, setHealth] = useState<string>("—");
  const [openapi, setOpenapi] = useState<string>("—");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [principal, setPrincipal] = useState("clerk");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setSession(loadSession());
    void api<{ status: string }>("/health")
      .then((h) => setHealth(h.status))
      .catch(() => setHealth("unreachable"));
    fetch(`${API_BASE}/openapi.json`)
      .then((r) => setOpenapi(r.ok ? "available" : "missing"))
      .catch(() => setOpenapi("unreachable"));
  }, []);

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
    <AppShell title="Settings" subtitle="API connection, users, persistence">
      <PageBody>
        {(msg || err) && (
          <p
            className={`mb-4 text-sm ${err ? "text-[var(--sf-danger)]" : "text-[var(--sf-accent-hot)]"}`}
          >
            {err ?? msg}
          </p>
        )}
        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-6">
            <h2 className="text-sm font-medium">Kernel connection</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--sf-muted)]">API base</dt>
                <dd className="font-mono text-xs">{API_BASE}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--sf-muted)]">Health</dt>
                <dd>{health}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--sf-muted)]">OpenAPI</dt>
                <dd>{openapi}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--sf-muted)]">Signed in as</dt>
                <dd>
                  {session?.email} ({session?.principal})
                </dd>
              </div>
            </dl>
            <Button className="mt-6" variant="outline" onClick={() => void persist()}>
              Force SQLite persist
            </Button>
          </section>

          <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-6">
            <h2 className="text-sm font-medium">Register user</h2>
            <p className="mt-1 text-xs text-[var(--sf-muted)]">
              Owner-only. Maps email to RBAC principal (`owner` / `clerk`).
            </p>
            <form onSubmit={register} className="mt-4 space-y-3">
              <label className="block text-xs text-[var(--sf-muted)]">
                Email
                <input
                  className="mt-1 w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  required
                />
              </label>
              <label className="block text-xs text-[var(--sf-muted)]">
                Password
                <input
                  className="mt-1 w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type="password"
                  minLength={8}
                  required
                />
              </label>
              <label className="block text-xs text-[var(--sf-muted)]">
                Principal
                <select
                  className="mt-1 w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                >
                  <option value="clerk">clerk</option>
                  <option value="owner">owner</option>
                </select>
              </label>
              <Button type="submit">Create user</Button>
            </form>
          </section>
        </div>
      </PageBody>
    </AppShell>
  );
}
