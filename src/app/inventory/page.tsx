"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";

type Variant = { id: string; product_id: string; size: string; colour: string };

/** Inventory view — stock is set via API; we show variants + editable stock form. */
export default function InventoryPage() {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [location, setLocation] = useState("store-1");
  const [variantId, setVariantId] = useState("");
  const [qty, setQty] = useState("20");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const cat = await api<{ variants: Variant[] }>("/v1/catalog");
    setVariants(cat.variants);
    if (!variantId && cat.variants[0]) setVariantId(cat.variants[0].id);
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
    } catch (e) {
      setErr(e instanceof Error ? e.message : "stock update failed");
    }
  }

  const columns: Column<Variant>[] = [
    { key: "id", header: "Variant", cell: (r) => <span className="font-mono text-xs">{r.id}</span> },
    { key: "product", header: "Product", cell: (r) => r.product_id },
    {
      key: "opts",
      header: "Options",
      cell: (r) => (
        <span className="text-[var(--sf-muted)]">
          {r.size} / {r.colour}
        </span>
      ),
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
            setVariantId(r.id);
          }}
        >
          Select
        </Button>
      ),
    },
  ];

  return (
    <AppShell
      title="Inventory"
      subtitle="Per-location stock — set quantities for warehouse / store nodes"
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
        </form>
        <DataTable columns={columns} rows={variants} empty="No variants" />
        <p className="mt-4 text-xs text-[var(--sf-muted)]">
          Note: live per-location qty listing is not yet a dedicated API — use Update stock to write
          rows. Shortcut until GET /v1/stock lands.
        </p>
      </PageBody>
    </AppShell>
  );
}
