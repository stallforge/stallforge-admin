"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";

type Ret = { id: string; order_id: string; reason: string; state: string };
type Order = { id: string; state: string };

export default function ReturnsPage() {
  const [rows, setRows] = useState<Ret[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderId, setOrderId] = useState("");
  const [reason, setReason] = useState("wrong size");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    const [rets, ords] = await Promise.all([
      api<{ returns: Ret[] }>("/v1/returns", { token: s.token }),
      api<{ orders: Order[] }>("/v1/orders", { token: s.token }),
    ]);
    setRows(rets.returns);
    const eligible = ords.orders.filter((o) => o.state === "Paid" || o.state === "Fulfilled");
    setOrders(eligible);
    if (!orderId && eligible[0]) setOrderId(eligible[0].id);
  }, [orderId]);

  useEffect(() => {
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const s = loadSession();
    if (!s) return;
    try {
      await api("/v1/returns", {
        method: "POST",
        token: s.token,
        body: JSON.stringify({ order_id: orderId, reason }),
      });
      setMsg(`Requested return for ${orderId}`);
      setErr(null);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "request failed");
    }
  }

  async function act(id: string, path: string) {
    const s = loadSession();
    if (!s) return;
    try {
      await api(`/v1/returns/${id}/${path}`, { method: "POST", token: s.token });
      setMsg(`${path} ${id}`);
      setErr(null);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : `${path} failed`);
    }
  }

  const columns: Column<Ret>[] = [
    { key: "id", header: "Return", cell: (r) => <span className="font-mono text-xs">{r.id}</span> },
    {
      key: "ord",
      header: "Order",
      cell: (r) => <span className="font-mono text-xs">{r.order_id}</span>,
    },
    { key: "reason", header: "Reason", cell: (r) => r.reason },
    { key: "state", header: "State", cell: (r) => <Badge>{r.state}</Badge> },
    {
      key: "act",
      header: "",
      className: "text-right",
      cell: (r) => (
        <div className="flex justify-end gap-2">
          {r.state === "Requested" ? (
            <>
              <Button className="text-xs" onClick={() => void act(r.id, "approve")}>
                Approve
              </Button>
              <Button
                variant="outline"
                className="text-xs"
                onClick={() => void act(r.id, "reject")}
              >
                Reject
              </Button>
            </>
          ) : null}
          {r.state === "Approved" ? (
            <Button className="text-xs" onClick={() => void act(r.id, "receive")}>
              Receive
            </Button>
          ) : null}
          {r.state === "Received" ? (
            <Button className="text-xs" onClick={() => void act(r.id, "refund")}>
              Refund
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <AppShell
      title="Returns"
      subtitle="Full-order returns — approve → receive (restock) → refund"
    >
      <PageBody>
        {(msg || err) && (
          <p
            className={`mb-4 text-sm ${err ? "text-[var(--sf-danger)]" : "text-[var(--sf-accent-hot)]"}`}
          >
            {err ?? msg}
          </p>
        )}
        <form
          onSubmit={onCreate}
          className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5"
        >
          <label className="text-xs text-[var(--sf-muted)]">
            Order (Paid/Fulfilled)
            <select
              className="mt-1 block min-w-[200px] rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
            >
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} ({o.state})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--sf-muted)]">
            Reason
            <input
              className="mt-1 block w-56 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </label>
          <Button type="submit" disabled={!orderId}>
            Request return
          </Button>
        </form>
        <DataTable columns={columns} rows={rows} empty="No returns" />
      </PageBody>
    </AppShell>
  );
}