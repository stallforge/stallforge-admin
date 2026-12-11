"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";

type Customer = { id: string; email: string; name: string };

export default function CustomersPage() {
  const [rows, setRows] = useState<Customer[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    const res = await api<{ customers: Customer[] }>("/v1/customers", { token: s.token });
    setRows(res.customers);
  }, []);

  useEffect(() => {
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const s = loadSession();
    if (!s) return;
    try {
      await api("/v1/customers", {
        method: "POST",
        token: s.token,
        body: JSON.stringify({ email, name }),
      });
      setMsg(`Created ${email}`);
      setErr(null);
      setEmail("");
      setName("");
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "create failed");
    }
  }

  const columns: Column<Customer>[] = [
    { key: "id", header: "ID", cell: (r) => <span className="font-mono text-xs">{r.id}</span> },
    { key: "name", header: "Name", cell: (r) => r.name },
    { key: "email", header: "Email", cell: (r) => r.email },
  ];

  return (
    <AppShell title="Customers" subtitle="Shoppers linked to orders">
      <PageBody>
        {(msg || err) && (
          <p
            className={`mb-4 text-sm ${err ? "text-[var(--sf-danger)]" : "text-[var(--sf-accent-hot)]"}`}
          >
            {err ?? msg}
          </p>
        )}
        <form
          onSubmit={onCreate}
          className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5"
        >
          <label className="text-xs text-[var(--sf-muted)]">
            Name
            <input
              className="mt-1 block w-48 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label className="text-xs text-[var(--sf-muted)]">
            Email
            <input
              type="email"
              className="mt-1 block w-56 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <Button type="submit">Add customer</Button>
        </form>
        <DataTable columns={columns} rows={rows} empty="No customers yet" />
      </PageBody>
    </AppShell>
  );
}
