"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, hasAnyPerm, hasPerm, loadSession, validateSession, type Session } from "@/lib/api";
import { money } from "@/lib/utils";

type Order = { id: string; state: string; total_minor: number; location: string };

export default function PaymentsPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const canRead = hasAnyPerm(session, ["orders:read", "orders:write", "payments:approve"]);
  const canWrite = hasPerm(session, "orders:write");
  const canApprove = hasPerm(session, "payments:approve");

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
    const res = await api<{ orders: Order[] }>("/v1/orders", { token: s.token });
    setOrders(res.orders.filter((o) => o.state === "Placed" || o.state === "Paid"));
  }, []);

  useEffect(() => {
    if (!ready || !canRead) return;
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [ready, canRead, refresh]);

  async function approveOnly(id: string) {
    const s = loadSession() ?? session;
    if (!s) return;
    try {
      const init = await api<{ session_id: string }>(`/v1/orders/${id}/pay/initiate`, {
        method: "POST",
        token: s.token,
        headers: { "Idempotency-Key": `pay-initiate-${id}` },
      });
      await api(`/v1/payments/${init.session_id}/approve`, {
        method: "POST",
        token: s.token,
      });
      setMsg(`Approved ${id}`);
      setErr(null);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "approve failed");
    }
  }

  async function capture(id: string) {
    const s = loadSession() ?? session;
    if (!s) return;
    try {
      const init = await api<{ session_id: string }>(`/v1/orders/${id}/pay/initiate`, {
        method: "POST",
        token: s.token,
        headers: { "Idempotency-Key": `pay-initiate-${id}` },
      });
      if (hasPerm(s, "payments:approve")) {
        await api(`/v1/payments/${init.session_id}/approve`, {
          method: "POST",
          token: s.token,
        });
      }
      await api(`/v1/orders/${id}/pay/capture`, {
        method: "POST",
        token: s.token,
        headers: { "Idempotency-Key": `pay-capture-${id}` },
      });
      setMsg(`Captured ${id}`);
      setErr(null);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "capture failed");
    }
  }

  const columns: Column<Order>[] = [
    { key: "id", header: "Order", cell: (r) => <span className="font-mono text-xs">{r.id}</span> },
    { key: "loc", header: "Location", cell: (r) => r.location },
    { key: "state", header: "State", cell: (r) => <StatusBadge>{r.state}</StatusBadge> },
    { key: "total", header: "Amount", cell: (r) => money(r.total_minor) },
    {
      key: "act",
      header: "",
      className: "text-right",
      cell: (r) =>
        r.state === "Placed" ? (
          canWrite ? (
            <Button type="button" size="sm" onClick={() => void capture(r.id)}>
              Capture
            </Button>
          ) : canApprove ? (
            <Button type="button" size="sm" onClick={() => void approveOnly(r.id)}>
              Approve
            </Button>
          ) : null
        ) : (
          <Badge variant="secondary">Settled</Badge>
        ),
    },
  ];

  if (ready && !canRead) {
    return (
      <AppShell
        title="Payments"
        subtitle="Manual provider — initiate, approve, authorize + capture"
      >
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Payments." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Payments"
      subtitle="Manual provider — initiate, approve, authorize + capture"
    >
      <PageBody>
        <Notice err={err} msg={msg} />
        {ready && canRead ? (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <StatTile
                label="Provider"
                value="pp_manual"
                hint="Approve before authorize"
              />
              <StatTile
                label="Awaiting capture"
                value={String(orders.filter((o) => o.state === "Placed").length)}
                emphasis
                tone="accent"
              />
              <StatTile
                label="Paid"
                value={String(orders.filter((o) => o.state === "Paid").length)}
                tone="success"
              />
            </div>
            <DataTable columns={columns} rows={orders} empty="No payable orders" />
          </>
        ) : null}
      </PageBody>
    </AppShell>
  );
}
