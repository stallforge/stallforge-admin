"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { StatTile } from "@/components/ui/StatTile";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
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
        <Button variant="outline" onClick={() => void refresh()}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          Refresh
        </Button>
      }
    >
      <PageBody>
        {err ? (
          <p className="mb-4 text-sm text-[var(--sf-danger)]" role="alert">
            {err}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Products"
            value={String(catalog?.products.length ?? "—")}
            hint={`${catalog?.variants.length ?? 0} variants`}
          />
          <StatTile label="Open (placed)" value={String(placed)} tone="accent" />
          <StatTile label="Paid" value={String(paid)} tone="success" />
          <StatTile
            label="Captured revenue"
            value={money(revenue)}
            hint={`${fulfilled} fulfilled`}
            tone="accent"
          />
        </div>

        <section className="mt-8">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-sm font-medium tracking-wide text-[var(--sf-muted)] uppercase">
              Recent orders
            </h2>
            <a
              href="/orders"
              className="text-xs text-[var(--sf-accent)] hover:text-[var(--sf-accent-hot)]"
            >
              View all →
            </a>
          </div>
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {orders.slice(0, 9).map((o) => (
              <a
                key={o.id}
                href={`/orders/${o.id}`}
                className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-4 transition hover:border-[var(--sf-accent)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm">{o.id}</span>
                  <Badge>{o.state}</Badge>
                </div>
                <p className="mt-2 text-sm text-[var(--sf-muted)]">
                  {o.location} · {money(o.total_minor)}
                </p>
              </a>
            ))}
            {orders.length === 0 ? (
              <p className="text-sm text-[var(--sf-muted)]">No orders yet — place one from Products.</p>
            ) : null}
          </div>
        </section>
      </PageBody>
    </AppShell>
  );
}
