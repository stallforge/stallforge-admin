"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, hasAnyPerm, hasPerm, loadSession, validateSession, type Session } from "@/lib/api";
import { money } from "@/lib/utils";

type Order = { id: string; state: string; total_minor: number; location: string };

export default function FulfillmentPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [shipping, setShipping] = useState<{ amount_minor: number; currency: string } | null>(
    null,
  );
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const canRead = hasAnyPerm(session, [
    "orders:read",
    "orders:write",
    "fulfillment:approve",
  ]);
  const canWrite = hasPerm(session, "orders:write");
  const canApprove = hasPerm(session, "fulfillment:approve");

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
    setOrders(res.orders.filter((o) => o.state === "Paid" || o.state === "Fulfilled"));
    const q = await api<{ amount_minor: number; currency: string }>("/v1/shipping/quote");
    setShipping(q);
  }, []);

  useEffect(() => {
    if (!ready || !canRead) return;
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [ready, canRead, refresh]);

  async function approveOnly(id: string) {
    const s = loadSession() ?? session;
    if (!s) return;
    try {
      await api(`/v1/orders/${id}/fulfill/approve`, {
        method: "POST",
        token: s.token,
      });
      setMsg(`Approved ${id}`);
      setErr(null);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "approve failed");
    }
  }

  async function fulfill(id: string) {
    const s = loadSession() ?? session;
    if (!s) return;
    try {
      if (hasPerm(s, "fulfillment:approve")) {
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
          canWrite ? (
            <Button type="button" size="sm" onClick={() => void fulfill(r.id)}>
              Pack & ship
            </Button>
          ) : canApprove ? (
            <Button type="button" size="sm" onClick={() => void approveOnly(r.id)}>
              Approve
            </Button>
          ) : null
        ) : (
          <Badge variant="secondary">Shipped</Badge>
        ),
    },
  ];

  if (ready && !canRead) {
    return (
      <AppShell
        title="Fulfillment"
        subtitle="Manual fulfillment provider — approve then create shipment"
      >
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Fulfillment." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Fulfillment"
      subtitle="Manual fulfillment provider — approve then create shipment"
    >
      <PageBody>
        <Notice err={err} msg={msg} />
        {ready && canRead ? (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <StatTile
                label="Provider"
                value="ful_manual"
                hint="Create blocked until the ticket is approved"
              />
              <StatTile
                label="Flat-rate quote"
                value={
                  shipping ? money(shipping.amount_minor, shipping.currency) : "—"
                }
                hint="standard"
                emphasis
              />
            </div>
            <DataTable columns={columns} rows={orders} empty="No paid orders to fulfill" />
          </>
        ) : null}
      </PageBody>
    </AppShell>
  );
}
