"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";
import { money } from "@/lib/utils";

type Order = { id: string; state: string; total_minor: number; location: string };

export default function PaymentsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    const res = await api<{ orders: Order[] }>("/v1/orders", { token: s.token });
    setOrders(res.orders.filter((o) => o.state === "Placed" || o.state === "Paid"));
  }, []);

  useEffect(() => {
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

  async function capture(id: string) {
    const s = loadSession();
    if (!s) return;
    try {
      const init = await api<{ session_id: string }>(`/v1/orders/${id}/pay/initiate`, {
        method: "POST",
        token: s.token,
      });
      if (s.principal === "owner") {
        await api(`/v1/payments/${init.session_id}/approve`, {
          method: "POST",
          token: s.token,
        });
      }
      await api(`/v1/orders/${id}/pay/capture`, { method: "POST", token: s.token });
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
    { key: "state", header: "State", cell: (r) => <Badge>{r.state}</Badge> },
    { key: "total", header: "Amount", cell: (r) => money(r.total_minor) },
    {
      key: "act",
      header: "",
      className: "text-right",
      cell: (r) =>
        r.state === "Placed" ? (
          <Button className="text-xs" onClick={() => void capture(r.id)}>
            Capture
          </Button>
        ) : (
          <span className="text-xs text-[var(--sf-success)]">Settled</span>
        ),
    },
  ];

  return (
    <AppShell
      title="Payments"
      subtitle="Manual provider — initiate, approve, authorize + capture"
    >
      <PageBody>
        {(msg || err) && (
          <p
            className={`mb-4 text-sm ${err ? "text-[var(--sf-danger)]" : "text-[var(--sf-accent-hot)]"}`}
          >
            {err ?? msg}
          </p>
        )}
        <div className="mb-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5">
            <p className="text-[10px] tracking-wider text-[var(--sf-muted)] uppercase">
              Provider
            </p>
            <p className="mt-2 text-lg font-medium">pp_manual</p>
            <p className="mt-1 text-xs text-[var(--sf-muted)]">
              Operator approve required before authorize
            </p>
          </div>
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5">
            <p className="text-[10px] tracking-wider text-[var(--sf-muted)] uppercase">
              Awaiting capture
            </p>
            <p className="mt-2 text-3xl font-semibold">
              {orders.filter((o) => o.state === "Placed").length}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5">
            <p className="text-[10px] tracking-wider text-[var(--sf-muted)] uppercase">Paid</p>
            <p className="mt-2 text-3xl font-semibold text-[var(--sf-success)]">
              {orders.filter((o) => o.state === "Paid").length}
            </p>
          </div>
        </div>
        <DataTable columns={columns} rows={orders} empty="No payable orders" />
      </PageBody>
    </AppShell>
  );
}
