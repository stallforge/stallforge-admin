"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { StatusBadge } from "@/components/ui/StatusBadge";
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
    { key: "state", header: "State", cell: (r) => <StatusBadge>{r.state}</StatusBadge> },
    { key: "total", header: "Amount", cell: (r) => money(r.total_minor) },
    {
      key: "act",
      header: "",
      className: "text-right",
      cell: (r) =>
        r.state === "Placed" ? (
          <Button type="button" size="sm" onClick={() => void capture(r.id)}>
            Capture
          </Button>
        ) : (
          <Badge variant="secondary">Settled</Badge>
        ),
    },
  ];

  return (
    <AppShell
      title="Payments"
      subtitle="Manual provider — initiate, approve, authorize + capture"
    >
      <PageBody>
        <Notice err={err} msg={msg} />
        <div className="mb-6 grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>Provider</CardDescription>
              <CardTitle>pp_manual</CardTitle>
              <CardDescription>
                Operator approve required before authorize
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Awaiting capture</CardDescription>
              <CardTitle className="text-3xl">
                {orders.filter((o) => o.state === "Placed").length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Paid</CardDescription>
              <CardTitle className="text-3xl">
                {orders.filter((o) => o.state === "Paid").length}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
        <DataTable columns={columns} rows={orders} empty="No payable orders" />
      </PageBody>
    </AppShell>
  );
}
