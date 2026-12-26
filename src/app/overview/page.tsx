"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { PipelineBar } from "@/components/ui/PipelineBar";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, hasPerm, loadSession, validateSession } from "@/lib/api";
import { money } from "@/lib/utils";

type Catalog = {
  products: { id: string; name: string }[];
  variants: { id: string; price_minor: number }[];
};
type Order = { id: string; state: string; total_minor: number; location: string };

export default function OverviewPage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const [canReadOrders, setCanReadOrders] = useState(false);

  const refresh = useCallback(async () => {
    const stored = loadSession();
    if (!stored) return;
    await validateSession(stored);
    const s = loadSession() ?? stored;
    const canOrders = hasPerm(s, "orders:read");
    setCanReadOrders(canOrders);
    try {
      const cat = await api<Catalog>("/v1/catalog");
      setCatalog(cat);
      if (canOrders) {
        const ord = await api<{ orders: Order[] }>("/v1/orders", { token: s.token });
        setOrders(ord.orders);
      } else {
        setOrders([]);
      }
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const placed = orders.filter((o) => o.state === "Placed").length;
  const paid = orders.filter((o) => o.state === "Paid").length;
  const fulfilled = orders.filter((o) => o.state === "Fulfilled").length;
  const revenue = orders
    .filter((o) => o.state === "Paid" || o.state === "Fulfilled")
    .reduce((a, o) => a + o.total_minor, 0);

  const columns: Column<Order>[] = [
    {
      key: "id",
      header: "Ticket",
      cell: (r) => <span className="font-mono text-xs">{r.id}</span>,
    },
    { key: "location", header: "Stall", cell: (r) => r.location },
    {
      key: "state",
      header: "State",
      cell: (r) => <StatusBadge>{r.state}</StatusBadge>,
    },
    {
      key: "total",
      header: "Total",
      className: "text-right tabular-nums",
      cell: (r) => money(r.total_minor),
    },
  ];

  return (
    <AppShell
      title="Overview"
      subtitle="What is waiting on the desk right now"
      actions={
        <Button type="button" variant="outline" onClick={() => void refresh()}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      }
    >
      <PageBody className="flex flex-col gap-4">
        <Notice err={err} />
        {canReadOrders ? (
          <PipelineBar placed={placed} paid={paid} fulfilled={fulfilled} />
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {canReadOrders ? (
            <>
              <StatTile
                label="Captured"
                value={money(revenue)}
                hint={`${fulfilled} fulfilled`}
                emphasis
                tone="accent"
              />
              <StatTile
                label="Open tickets"
                value={String(placed)}
                hint="Placed, awaiting capture"
                tone={placed > 0 ? "accent" : "default"}
              />
              <StatTile label="Paid, unpacked" value={String(paid)} hint="Ready to ship" />
            </>
          ) : null}
          <StatTile
            label="Catalog"
            value={String(catalog?.products.length ?? "—")}
            hint={`${catalog?.variants.length ?? 0} variant${(catalog?.variants.length ?? 0) === 1 ? "" : "s"} on the rail`}
          />
        </div>

        {canReadOrders ? (
          <section className="flex flex-col gap-3">
            <div className="flex items-end justify-between">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
                Recent tickets
              </h2>
              <Button variant="link" asChild>
                <Link href="/orders">All orders</Link>
              </Button>
            </div>
            <DataTable
              columns={columns}
              rows={orders.slice(0, 9)}
              empty="No tickets yet"
              onRowClick={(r) => router.push(`/orders/${r.id}`)}
            />
          </section>
        ) : null}
      </PageBody>
    </AppShell>
  );
}
