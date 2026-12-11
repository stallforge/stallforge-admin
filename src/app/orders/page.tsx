"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";
import { money } from "@/lib/utils";

type Order = {
  id: string;
  location: string;
  state: string;
  total_minor: number;
};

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
      cell: (r) => <Badge>{r.state}</Badge>,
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
        <Button variant="outline" onClick={() => void refresh()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          Refresh
        </Button>
      }
    >
      <PageBody>
        {err ? (
          <p className="mb-4 text-sm text-[var(--sf-danger)]">{err}</p>
        ) : null}
        <div className="mb-4 flex flex-wrap gap-2">
          {["all", "Placed", "Paid", "Fulfilled", "Cancelled"].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                filter === f
                  ? "border-[var(--sf-accent)] text-[var(--sf-accent-hot)]"
                  : "border-[var(--sf-border)] text-[var(--sf-muted)] hover:border-[var(--sf-accent)]"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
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
