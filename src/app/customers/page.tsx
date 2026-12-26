"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { api, hasAnyPerm, hasPerm, loadSession, validateSession, type Session } from "@/lib/api";

type Customer = { id: string; email: string; name: string };

export default function CustomersPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [rows, setRows] = useState<Customer[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const canRead = hasAnyPerm(session, ["customers:read", "customers:write"]);
  const canWrite = hasPerm(session, "customers:write");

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
    const res = await api<{ customers: Customer[] }>("/v1/customers", { token: s.token });
    setRows(res.customers);
  }, []);

  useEffect(() => {
    if (!ready || !canRead) return;
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [ready, canRead, refresh]);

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

  if (ready && !canRead) {
    return (
      <AppShell title="Customers" subtitle="Shoppers linked to orders">
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Customers." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell title="Customers" subtitle="Shoppers linked to orders">
      <PageBody>
        <Notice err={err} msg={msg} />
        {ready && canRead ? (
          <>
            {canWrite ? (
              <Card className="mb-6">
                <CardContent>
                  <form onSubmit={onCreate}>
                    <FieldGroup className="flex flex-row flex-wrap items-end gap-3">
                      <Field className="w-48">
                        <FieldLabel htmlFor="name">Name</FieldLabel>
                        <Input
                          id="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                        />
                      </Field>
                      <Field className="w-56">
                        <FieldLabel htmlFor="email">Email</FieldLabel>
                        <Input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />
                      </Field>
                      <Button type="submit">Add customer</Button>
                    </FieldGroup>
                  </form>
                </CardContent>
              </Card>
            ) : null}
            <DataTable columns={columns} rows={rows} empty="No customers yet" />
          </>
        ) : null}
      </PageBody>
    </AppShell>
  );
}
