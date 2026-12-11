"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";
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
  const [order, setOrder] = useState<Order | null>(null);
  const [tax, setTax] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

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
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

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

  const s = loadSession();

  return (
    <AppShell
      title={order?.id ?? "Order"}
      subtitle="Payment · tax · fulfillment · cancel"
      actions={
        <Button variant="ghost" onClick={() => router.push("/orders")}>
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back
        </Button>
      }
    >
      <PageBody>
        {(msg || err) && (
          <p
            className={`mb-4 text-sm ${err ? "text-[var(--sf-danger)]" : "text-[var(--sf-accent-hot)]"}`}
          >
            {err ?? msg}
          </p>
        )}
        {!order ? (
          <p className="text-[var(--sf-muted)]">Loading…</p>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-sm text-[var(--sf-muted)]">{order.id}</p>
                  <h2 className="mt-1 text-2xl font-semibold">{money(order.total_minor)}</h2>
                </div>
                <Badge>{order.state}</Badge>
              </div>
              <dl className="mt-6 grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-[10px] tracking-wider text-[var(--sf-muted)] uppercase">
                    Location
                  </dt>
                  <dd className="mt-1">{order.location}</dd>
                </div>
                <div>
                  <dt className="text-[10px] tracking-wider text-[var(--sf-muted)] uppercase">
                    Tax quote
                  </dt>
                  <dd className="mt-1">{tax != null ? money(tax) : "—"}</dd>
                </div>
              </dl>
              <h3 className="mt-8 text-xs tracking-wider text-[var(--sf-muted)] uppercase">
                Lines
              </h3>
              <ul className="mt-3 divide-y divide-[var(--sf-border-soft)]">
                {order.lines?.map((l) => (
                  <li
                    key={`${l.variant_id}-${l.qty}`}
                    className="flex justify-between py-3 text-sm"
                  >
                    <span className="font-mono text-xs">{l.variant_id}</span>
                    <span className="text-[var(--sf-muted)]">×{l.qty}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-6">
              <h3 className="text-sm font-medium">Actions</h3>
              <p className="mt-1 text-xs text-[var(--sf-muted)]">
                Manual payment/fulfillment require owner approve when using Manual providers.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <Button
                  onClick={() =>
                    void run("Payment captured", async () => {
                      if (!s) return;
                      const init = await api<{ session_id: string }>(
                        `/v1/orders/${id}/pay/initiate`,
                        { method: "POST", token: s.token },
                      );
                      if (s.principal === "owner") {
                        await api(`/v1/payments/${init.session_id}/approve`, {
                          method: "POST",
                          token: s.token,
                        });
                      }
                      await api(`/v1/orders/${id}/pay/capture`, {
                        method: "POST",
                        token: s.token,
                      });
                    })
                  }
                >
                  Initiate + capture payment
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    void run("Fulfilled", async () => {
                      if (!s) return;
                      if (s.principal === "owner") {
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
                <Button
                  variant="danger"
                  onClick={() =>
                    void run("Cancelled", async () => {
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
              </div>
            </section>
          </div>
        )}
      </PageBody>
    </AppShell>
  );
}
