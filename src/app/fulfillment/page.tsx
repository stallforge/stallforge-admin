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
    { key: "state", header: "State", cell: (r) => <Badge>{r.state}</Badge> },
    { key: "total", header: "Order total", cell: (r) => money(r.total_minor) },
    {
      key: "act",
      header: "",
      className: "text-right",
      cell: (r) =>
        r.state === "Paid" ? (
          <Button className="text-xs" onClick={() => void fulfill(r.id)}>
            Pack & ship
          </Button>
        ) : (
          <span className="text-xs text-[var(--sf-success)]">Shipped</span>
        ),
    },
  ];

  return (
    <AppShell
      title="Fulfillment"
      subtitle="Manual fulfillment provider — approve then create shipment"
    >
      <PageBody>
        {(msg || err) && (
          <p
            className={`mb-4 text-sm ${err ? "text-[var(--sf-danger)]" : "text-[var(--sf-accent-hot)]"}`}
          >
            {err ?? msg}
          </p>
        )}
        <div className="mb-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5">
            <p className="text-[10px] tracking-wider text-[var(--sf-muted)] uppercase">
              Provider
            </p>
            <p className="mt-2 text-lg font-medium">ful_manual</p>
            <p className="mt-1 text-xs text-[var(--sf-muted)]">
              Create blocked until order id is approved
            </p>
          </div>
          <div className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5">
            <p className="text-[10px] tracking-wider text-[var(--sf-muted)] uppercase">
              Flat-rate quote (standard)
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {shipping
                ? money(shipping.amount_minor, shipping.currency)
                : "—"}
            </p>
          </div>
        </div>
        <DataTable columns={columns} rows={orders} empty="No paid orders to fulfill" />
      </PageBody>
    </AppShell>
  );
}
