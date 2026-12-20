"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api, loadSession } from "@/lib/api";
import { money } from "@/lib/utils";

type Order = {
  id: string;
  location: string;
  state: string;
  total_minor: number;
};

const FILTERS = ["all", "Placed", "Paid", "Fulfilled", "Cancelled"] as const;

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("all");
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    const res = await api<{ orders: Order[] }>("/v1/orders", { token: s.token });
    setOrders(res.orders);
  }, []);

  useEffect(() => {
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

  const filtered =
    filter === "all" ? orders : orders.filter((o) => o.state === filter);

  const columns: Column<Order>[] = [
    {
      key: "id",
      header: "Order",
      cell: (r) => <span className="font-mono text-xs">{r.id}</span>,
    },
    { key: "location", header: "Location", cell: (r) => r.location },
    {
      key: "state",
      header: "State",
      cell: (r) => <StatusBadge>{r.state}</StatusBadge>,
    },
    {
      key: "total",
      header: "Total",
      cell: (r) => money(r.total_minor),
    },
  ];

  return (
    <AppShell
      title="Orders"
      subtitle="Pipeline: Placed → Paid → Fulfilled (or Cancelled)"
      actions={
        <Button type="button" variant="outline" onClick={() => void refresh()}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      }
    >
      <PageBody>
        <Notice err={err} />
        <ToggleGroup
          type="single"
          value={filter}
          onValueChange={(value) => {
            if (value) setFilter(value);
          }}
          variant="outline"
          spacing={2}
          className="mb-4"
        >
          {FILTERS.map((f) => (
            <ToggleGroupItem key={f} value={f}>
              {f}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <DataTable
          columns={columns}
          rows={filtered}
          empty="No orders match this filter"
          onRowClick={(r) => router.push(`/orders/${r.id}`)}
        />
      </PageBody>
    </AppShell>
  );
}
