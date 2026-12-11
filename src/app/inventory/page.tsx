"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";

type Variant = { id: string; product_id: string; size: string; colour: string };
type StockRow = {
  id: string;
  location: string;
  variant_id: string;
  qty: number;
};

export default function InventoryPage() {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [location, setLocation] = useState("store-1");
  const [variantId, setVariantId] = useState("");
  const [qty, setQty] = useState("20");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    const cat = await api<{ variants: Variant[] }>("/v1/catalog");
    setVariants(cat.variants);
    if (!variantId && cat.variants[0]) setVariantId(cat.variants[0].id);
    const res = await api<{ stock: { location: string; variant_id: string; qty: number }[] }>(
      "/v1/stock",
      { token: s.token },
    );
    setStock(
      res.stock.map((r) => ({
        ...r,
        id: `${r.location}:${r.variant_id}`,
      })),
    );
  }, [variantId]);

  useEffect(() => {
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

  async function onSet(e: FormEvent) {
    e.preventDefault();
    const s = loadSession();
    if (!s) return;
    try {
      await api("/v1/stock", {
        method: "PUT",
        token: s.token,
        body: JSON.stringify({
          location,
          variant_id: variantId,
          qty: Number(qty),
        }),
      });
      setMsg(`Set ${variantId} @ ${location} = ${qty}`);
      setErr(null);
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "stock update failed");
    }
  }

  const columns: Column<StockRow>[] = [
    { key: "loc", header: "Location", cell: (r) => r.location },
    {
      key: "vid",
      header: "Variant",
      cell: (r) => <span className="font-mono text-xs">{r.variant_id}</span>,
    },
    {
      key: "opts",
      header: "Options",
      cell: (r) => {
        const v = variants.find((x) => x.id === r.variant_id);
        return v ? (
          <span className="text-[var(--sf-muted)]">
            {v.size} / {v.colour}
          </span>
        ) : (
          "—"
        );
      },
    },
    {
      key: "qty",
      header: "Qty",
      cell: (r) => <span className="font-semibold tabular-nums">{r.qty}</span>,
    },
    {
      key: "act",
      header: "",
      className: "text-right",
      cell: (r) => (
        <Button
          variant="ghost"
          className="text-xs"
          onClick={() => {
            setLocation(r.location);
            setVariantId(r.variant_id);
            setQty(String(r.qty));
          }}
        >
          Edit
        </Button>
      ),
    },
  ];

  return (
    <AppShell
      title="Inventory"
      subtitle="Per-location stock — live GET /v1/stock + set quantities"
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
          onSubmit={onSet}
          className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5"
        >
          <label className="text-xs text-[var(--sf-muted)]">
            Location
            <input
              className="mt-1 block w-40 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </label>
          <label className="text-xs text-[var(--sf-muted)]">
            Variant
            <select
              className="mt-1 block min-w-[200px] rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
              value={variantId}
              onChange={(e) => setVariantId(e.target.value)}
            >
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--sf-muted)]">
            Qty
            <input
              type="number"
              min={0}
              className="mt-1 block w-28 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </label>
          <Button type="submit">Update stock</Button>
          <Button type="button" variant="outline" onClick={() => void refresh()}>
            Refresh
          </Button>
        </form>
        <DataTable columns={columns} rows={stock} empty="No stock rows yet" />
      </PageBody>
    </AppShell>
  );
}
