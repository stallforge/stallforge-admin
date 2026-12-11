"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Plus, ShoppingBag } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageBody } from "@/components/ui/PageBody";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { api, loadSession } from "@/lib/api";
import { money } from "@/lib/utils";

type Variant = {
  id: string;
  product_id: string;
  size: string;
  colour: string;
  price_minor: number;
};
type Product = { id: string; name: string };

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    id: "",
    name: "",
    variant_id: "",
    size: "M",
    colour: "black",
    price_minor: "2499",
    location: "store-1",
    qty: "10",
  });

  const refresh = useCallback(async () => {
    const cat = await api<{ products: Product[]; variants: Variant[] }>("/v1/catalog");
    setProducts(cat.products);
    setVariants(cat.variants);
  }, []);

  useEffect(() => {
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [refresh]);

  async function quickBuy(variantId: string) {
    const s = loadSession();
    if (!s) return;
    try {
      const o = await api<{ id: string }>("/v1/checkout", {
        method: "POST",
        token: s.token,
        body: JSON.stringify({
          location: "store-1",
          variant_id: variantId,
          qty: 1,
        }),
      });
      setMsg(`Placed ${o.id}`);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "checkout failed");
    }
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const s = loadSession();
    if (!s) return;
    try {
      await api("/v1/products", {
        method: "POST",
        token: s.token,
        body: JSON.stringify({ id: form.id, name: form.name }),
      });
      await api("/v1/variants", {
        method: "POST",
        token: s.token,
        body: JSON.stringify({
          id: form.variant_id || `${form.id}-m-black`,
          product_id: form.id,
          size: form.size,
          colour: form.colour,
          price_minor: Number(form.price_minor),
        }),
      });
      await api("/v1/stock", {
        method: "PUT",
        token: s.token,
        body: JSON.stringify({
          location: form.location,
          variant_id: form.variant_id || `${form.id}-m-black`,
          qty: Number(form.qty),
        }),
      });
      setShowAdd(false);
      setMsg("Product created");
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "create failed");
    }
  }

  const rows = variants.map((v) => ({
    ...v,
    product_name: products.find((p) => p.id === v.product_id)?.name ?? v.product_id,
  }));

  const columns: Column<(typeof rows)[0]>[] = [
    {
      key: "id",
      header: "Variant",
      cell: (r) => <span className="font-mono text-xs">{r.id}</span>,
    },
    { key: "product", header: "Product", cell: (r) => r.product_name },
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
      key: "price",
      header: "Price",
      cell: (r) => money(r.price_minor),
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      cell: (r) => (
        <Button
          variant="outline"
          className="text-xs"
          onClick={(e) => {
            e.stopPropagation();
            void quickBuy(r.id);
          }}
        >
          <ShoppingBag className="h-3.5 w-3.5" aria-hidden />
          Checkout
        </Button>
      ),
    },
  ];

  return (
    <AppShell
      title="Products"
      subtitle="Catalog variants — size × colour, pricing, quick checkout"
      actions={
        <Button onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" aria-hidden />
          Add product
        </Button>
      }
    >
      <PageBody>
        {(msg || err) && (
          <p
            className={`mb-4 text-sm ${err ? "text-[var(--sf-danger)]" : "text-[var(--sf-accent-hot)]"}`}
            role="status"
          >
            {err ?? msg}
          </p>
        )}
        {showAdd ? (
          <form
            onSubmit={onCreate}
            className="mb-6 grid gap-3 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5 md:grid-cols-3 lg:grid-cols-4"
          >
            {(
              [
                ["id", "Product id"],
                ["name", "Name"],
                ["variant_id", "Variant id"],
                ["size", "Size"],
                ["colour", "Colour"],
                ["price_minor", "Price (minor)"],
                ["location", "Location"],
                ["qty", "Initial qty"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="text-xs text-[var(--sf-muted)]">
                {label}
                <input
                  className="mt-1 w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3 py-2 text-sm text-[var(--sf-text)]"
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  required={key === "id" || key === "name"}
                />
              </label>
            ))}
            <div className="flex items-end gap-2 md:col-span-3 lg:col-span-4">
              <Button type="submit">Create</Button>
              <Button variant="ghost" type="button" onClick={() => setShowAdd(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}
        <DataTable columns={columns} rows={rows} empty="No variants in catalog" />
      </PageBody>
    </AppShell>
  );
}
