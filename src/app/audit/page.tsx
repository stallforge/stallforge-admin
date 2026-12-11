"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";

type Entry = {
  id: string;
  seq: number;
  at_unix_ms: number;
  action: string;
  detail: string;
};

export default function AuditPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    const res = await api<{
      entries: { seq: number; at_unix_ms: number; action: string; detail: string }[];
    }>("/v1/admin/audit", { token: s.token });
    setEntries(
      [...res.entries]
        .reverse()
        .map((e) => ({ ...e, id: String(e.seq) })),
    );
  }, []);

  useEffect(() => {
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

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
    {
      key: "detail",
      header: "Detail",
      cell: (r) => (
        <span className="font-mono text-xs text-[var(--sf-muted)]">{r.detail}</span>
      ),
    },
  ];

  return (
    <AppShell
      title="Audit"
      subtitle="Append-only event log from the commerce kernel"
      actions={
        <Button variant="outline" onClick={() => void refresh()}>
          Refresh
        </Button>
      }
    >
      <PageBody>
        {err ? (
          <p className="mb-4 text-sm text-[var(--sf-danger)]">{err}</p>
        ) : null}
        <DataTable columns={columns} rows={entries} empty="No audit entries" />
      </PageBody>
    </AppShell>
  );
}
