"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/StatusBadge";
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
    { key: "state", header: "State", cell: (r) => <StatusBadge>{r.state}</StatusBadge> },
    {
      key: "act",
      header: "",
      className: "text-right",
      cell: (r) => (
        <div className="flex justify-end gap-2">
          {r.state === "Requested" ? (
            <>
              <Button type="button" size="sm" onClick={() => void act(r.id, "approve")}>
                Approve
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void act(r.id, "reject")}
              >
                Reject
              </Button>
            </>
          ) : null}
          {r.state === "Approved" ? (
            <Button type="button" size="sm" onClick={() => void act(r.id, "receive")}>
              Receive
            </Button>
          ) : null}
          {r.state === "Received" ? (
            <Button type="button" size="sm" onClick={() => void act(r.id, "refund")}>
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
        <Notice err={err} msg={msg} />
        <Card className="mb-6">
          <CardContent>
            <form onSubmit={onCreate}>
              <FieldGroup className="flex flex-row flex-wrap items-end gap-3">
                <Field className="min-w-[200px]">
                  <FieldLabel>Order (Paid/Fulfilled)</FieldLabel>
                  <Select
                    value={orderId || undefined}
                    onValueChange={setOrderId}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select order" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {orders.map((o) => (
                          <SelectItem key={o.id} value={o.id}>
                            {o.id} ({o.state})
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field className="w-56">
                  <FieldLabel htmlFor="reason">Reason</FieldLabel>
                  <Input
                    id="reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                  />
                </Field>
                <Button type="submit" disabled={!orderId}>
                  Request return
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
        <DataTable columns={columns} rows={rows} empty="No returns" />
      </PageBody>
    </AppShell>
  );
}
