"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api, hasPerm, loadSession, validateSession, type Session } from "@/lib/api";
import { money } from "@/lib/utils";

type Order = {
  id: string;
  location: string;
  state: string;
  total_minor: number;
  lines: { variant_id: string; qty: number }[];
};

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [tax, setTax] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const canRead =
    hasPerm(session, "orders:read") ||
    hasPerm(session, "orders:write") ||
    hasPerm(session, "payments:approve") ||
    hasPerm(session, "fulfillment:approve");
  const canWrite = hasPerm(session, "orders:write");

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
    const o = await api<Order>(`/v1/orders/${id}`, { token: s.token });
    setOrder(o);
    try {
      const t = await api<{ tax_minor: number }>(`/v1/orders/${id}/tax`, {
        token: s.token,
      });
      setTax(t.tax_minor);
    } catch {
      setTax(null);
    }
  }, [id]);

  useEffect(() => {
    if (!ready || !canRead) return;
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [ready, canRead, refresh]);

  async function run(label: string, fn: () => Promise<void>) {
    setErr(null);
    try {
      await fn();
      setMsg(label);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "action failed");
    }
  }

  if (ready && !canRead) {
    return (
      <AppShell
        title="Order"
        subtitle="Payment · tax · fulfillment · cancel"
        actions={
          <Button type="button" variant="ghost" onClick={() => router.push("/orders")}>
            <ArrowLeft data-icon="inline-start" />
            Back
          </Button>
        }
      >
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Orders." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={order?.id ?? "Order"}
      subtitle="Payment · tax · fulfillment · cancel"
      actions={
        <Button type="button" variant="ghost" onClick={() => router.push("/orders")}>
          <ArrowLeft data-icon="inline-start" />
          Back
        </Button>
      }
    >
      <PageBody>
        <Notice err={err} msg={msg} />
        {!ready || !canRead ? null : !order ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader>
                <CardDescription className="font-mono">{order.id}</CardDescription>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle className="text-2xl">{money(order.total_minor)}</CardTitle>
                  <StatusBadge>{order.state}</StatusBadge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-6">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground uppercase">Location</dt>
                    <dd className="mt-1">{order.location}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground uppercase">Tax quote</dt>
                    <dd className="mt-1">{tax != null ? money(tax) : "—"}</dd>
                  </div>
                </dl>
                <div>
                  <h3 className="text-xs text-muted-foreground uppercase">Lines</h3>
                  <div className="mt-3 flex flex-col">
                    {order.lines?.map((l) => (
                      <div key={`${l.variant_id}-${l.qty}`}>
                        <div className="flex justify-between py-3 text-sm">
                          <span className="font-mono text-xs">{l.variant_id}</span>
                          <span className="text-muted-foreground">×{l.qty}</span>
                        </div>
                        <Separator />
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Actions</CardTitle>
                <CardDescription>
                  Manual payment/fulfillment require approve keys when using Manual providers.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {canWrite ? (
                  <Button
                    type="button"
                    onClick={() =>
                      void run("Payment captured", async () => {
                        const s = loadSession() ?? session;
                        if (!s) return;
                        const init = await api<{ session_id: string }>(
                          `/v1/orders/${id}/pay/initiate`,
                          {
                            method: "POST",
                            token: s.token,
                            headers: { "Idempotency-Key": `pay-initiate-${id}` },
                          },
                        );
                        if (hasPerm(s, "payments:approve")) {
                          await api(`/v1/payments/${init.session_id}/approve`, {
                            method: "POST",
                            token: s.token,
                          });
                        }
                        await api(`/v1/orders/${id}/pay/capture`, {
                          method: "POST",
                          token: s.token,
                          headers: { "Idempotency-Key": `pay-capture-${id}` },
                        });
                      })
                    }
                  >
                    Initiate + capture payment
                  </Button>
                ) : null}
                {canWrite ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      void run("Fulfilled", async () => {
                        const s = loadSession() ?? session;
                        if (!s) return;
                        if (hasPerm(s, "fulfillment:approve")) {
                          await api(`/v1/orders/${id}/fulfill/approve`, {
                            method: "POST",
                            token: s.token,
                          });
                        }
                        await api(`/v1/orders/${id}/fulfill`, {
                          method: "POST",
                          token: s.token,
                        });
                      })
                    }
                  >
                    Approve + fulfill
                  </Button>
                ) : null}
                {canWrite ? (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() =>
                      void run("Cancelled", async () => {
                        const s = loadSession() ?? session;
                        if (!s) return;
                        await api(`/v1/orders/${id}/cancel`, {
                          method: "POST",
                          token: s.token,
                        });
                      })
                    }
                  >
                    Cancel order
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          </div>
        )}
      </PageBody>
    </AppShell>
  );
}
