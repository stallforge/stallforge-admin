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

export default function FulfillmentPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [shipping, setShipping] = useState<{ amount_minor: number; currency: string } | null>(
    null,
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    const res = await api<{ orders: Order[] }>("/v1/orders", { token: s.token });
    setOrders(res.orders.filter((o) => o.state === "Paid" || o.state === "Fulfilled"));
    const q = await api<{ amount_minor: number; currency: string }>("/v1/shipping/quote");
    setShipping(q);
  }, []);

  useEffect(() => {
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

  async function fulfill(id: string) {
    const s = loadSession();
    if (!s) return;
    try {
      if (s.principal === "owner") {
        await api(`/v1/orders/${id}/fulfill/approve`, {
          method: "POST",
          token: s.token,
        });
      }
      await api(`/v1/orders/${id}/fulfill`, { method: "POST", token: s.token });
      setMsg(`Fulfilled ${id}`);
      setErr(null);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "fulfill failed");
    }
  }

  const columns: Column<Order>[] = [
    { key: "id", header: "Order", cell: (r) => <span className="font-mono text-xs">{r.id}</span> },
    { key: "loc", header: "Ship from", cell: (r) => r.location },
    { key: "state", header: "State", cell: (r) => <StatusBadge>{r.state}</StatusBadge> },
    { key: "total", header: "Order total", cell: (r) => money(r.total_minor) },
    {
      key: "act",
      header: "",
      className: "text-right",
      cell: (r) =>
        r.state === "Paid" ? (
          <Button type="button" size="sm" onClick={() => void fulfill(r.id)}>
            Pack & ship
          </Button>
        ) : (
          <Badge variant="secondary">Shipped</Badge>
        ),
    },
  ];

  return (
    <AppShell
      title="Fulfillment"
      subtitle="Manual fulfillment provider — approve then create shipment"
    >
      <PageBody>
        <Notice err={err} msg={msg} />
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Provider</CardDescription>
              <CardTitle>ful_manual</CardTitle>
              <CardDescription>
                Create blocked until order id is approved
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Flat-rate quote (standard)</CardDescription>
              <CardTitle className="text-2xl">
                {shipping
                  ? money(shipping.amount_minor, shipping.currency)
                  : "—"}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
        <DataTable columns={columns} rows={orders} empty="No paid orders to fulfill" />
      </PageBody>
    </AppShell>
  );
}
