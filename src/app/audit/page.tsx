"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { api, hasPerm, loadSession, validateSession, type Session } from "@/lib/api";

type Entry = {
  id: string;
  seq: number;
  at_unix_ms: number;
  action: string;
  detail: string;
  actor: string;
  actor_role: string;
  target: string;
  outcome: string;
  source: string;
};

type AuditRow = {
  seq: number;
  at_unix_ms: number;
  action: string;
  detail: string;
  actor?: string;
  actor_role?: string;
  target?: string;
  outcome?: string;
  source?: string;
};

export default function AuditPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const canRead = hasPerm(session, "audit:read");

  useEffect(() => {
    const stored = loadSession();
    if (!stored) {
      setReady(true);
      return;
    }
    void validateSession(stored).finally(() => {
      setSession(loadSession() ?? stored);
      setReady(true);
    });
  }, []);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    const res = await api<{ entries: AuditRow[] }>("/v1/admin/audit", { token: s.token });
    setEntries(
      [...res.entries]
        .reverse()
        .map((e) => ({
          id: String(e.seq),
          seq: e.seq,
          at_unix_ms: e.at_unix_ms,
          action: e.action,
          detail: e.detail,
          actor: e.actor ?? "",
          actor_role: e.actor_role ?? "",
          target: e.target ?? "",
          outcome: e.outcome ?? "",
          source: e.source ?? "",
        })),
    );
  }, []);

  useEffect(() => {
    if (!ready || !canRead) return;
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [ready, canRead, refresh]);

  const columns: Column<Entry>[] = [
    {
      key: "seq",
      header: "Seq",
      cell: (r) => <span className="font-mono text-xs">#{r.seq}</span>,
    },
    {
      key: "when",
      header: "When",
      cell: (r) =>
        new Date(Number(r.at_unix_ms)).toLocaleString(undefined, {
          hour12: false,
        }),
    },
    { key: "action", header: "Action", cell: (r) => r.action },
    { key: "actor", header: "Actor", cell: (r) => r.actor || "—" },
    { key: "actor_role", header: "Role", cell: (r) => r.actor_role || "—" },
    { key: "target", header: "Target", cell: (r) => r.target || "—" },
    { key: "outcome", header: "Outcome", cell: (r) => r.outcome || "—" },
    { key: "source", header: "Source", cell: (r) => r.source || "—" },
    {
      key: "detail",
      header: "Detail",
      cell: (r) => (
        <span className="font-mono text-xs text-muted-foreground">{r.detail}</span>
      ),
    },
  ];

  if (ready && !canRead) {
    return (
      <AppShell
        title="Audit"
        subtitle="Append-only event log from the commerce kernel"
      >
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Audit." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Audit"
      subtitle="Append-only event log from the commerce kernel"
      actions={
        canRead ? (
          <Button type="button" variant="outline" onClick={() => void refresh()}>
            Refresh
          </Button>
        ) : undefined
      }
    >
      <PageBody>
        <Notice err={err} />
        {ready && canRead ? (
          <DataTable columns={columns} rows={entries} empty="No audit entries" />
        ) : null}
      </PageBody>
    </AppShell>
  );
}
