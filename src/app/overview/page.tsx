"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, loadSession } from "@/lib/api";
import { money } from "@/lib/utils";

type Catalog = {
  products: { id: string; name: string }[];
  variants: { id: string; price_minor: number }[];
};
type Order = { id: string; state: string; total_minor: number; location: string };

export default function OverviewPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    try {
      const cat = await api<Catalog>("/v1/catalog");
      setCatalog(cat);
      const ord = await api<{ orders: Order[] }>("/v1/orders", { token: s.token });
      setOrders(ord.orders);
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

  return (
    <AppShell
      title="Overview"
      subtitle="Live kernel snapshot — catalog, pipeline, recent orders"
      actions={
        <Button type="button" variant="outline" onClick={() => void refresh()}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      }
    >
      <PageBody>
        <Notice err={err} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Products"
            value={String(catalog?.products.length ?? "—")}
            hint={`${catalog?.variants.length ?? 0} variants`}
          />
          <StatTile label="Open (placed)" value={String(placed)} />
          <StatTile label="Paid" value={String(paid)} />
          <StatTile
            label="Captured revenue"
            value={money(revenue)}
            hint={`${fulfilled} fulfilled`}
          />
        </div>

        <section className="mt-8 flex flex-col gap-3">
          <div className="flex items-end justify-between">
            <h2 className="text-sm font-medium text-muted-foreground uppercase">
              Recent orders
            </h2>
            <Button variant="link" asChild>
              <Link href="/orders">View all</Link>
            </Button>
          </div>
          {orders.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>No orders yet</EmptyTitle>
                <EmptyDescription>Place one from Products.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
              {orders.slice(0, 9).map((o) => (
                <Link key={o.id} href={`/orders/${o.id}`}>
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="font-mono text-sm">{o.id}</CardTitle>
                        <StatusBadge>{o.state}</StatusBadge>
                      </div>
                      <CardDescription>
                        {o.location} · {money(o.total_minor)}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>
      </PageBody>
    </AppShell>
  );
}
