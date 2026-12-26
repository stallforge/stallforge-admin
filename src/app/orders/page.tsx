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
import { api, hasAnyPerm, loadSession, validateSession, type Session } from "@/lib/api";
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
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState("all");
  const [err, setErr] = useState<string | null>(null);

  const canRead = hasAnyPerm(session, ["orders:read", "orders:write"]);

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
    setOrders(res.orders);
  }, []);

  useEffect(() => {
    if (!ready || !canRead) return;
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [ready, canRead, refresh]);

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

  if (ready && !canRead) {
    return (
      <AppShell
        title="Orders"
        subtitle="Pipeline: Placed → Paid → Fulfilled (or Cancelled)"
      >
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Orders." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Orders"
      subtitle="Pipeline: Placed → Paid → Fulfilled (or Cancelled)"
      actions={
        canRead ? (
          <Button type="button" variant="outline" onClick={() => void refresh()}>
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
        ) : undefined
      }
    >
      <PageBody>
        <Notice err={err} />
        {ready && canRead ? (
          <>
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
          </>
        ) : null}
      </PageBody>
    </AppShell>
  );
}
