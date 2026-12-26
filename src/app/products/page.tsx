"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Plus, ShoppingBag } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/Notice";
import { PageBody } from "@/components/ui/PageBody";
import { api, hasPerm, loadSession, validateSession, type Session } from "@/lib/api";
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
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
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
  const checkoutKeys = useRef<Record<string, string>>({});
  const [checkingOut, setCheckingOut] = useState<string | null>(null);

  const canRead = hasPerm(session, "catalog:read") || hasPerm(session, "catalog:write");
  const canWrite = hasPerm(session, "catalog:write");
  const canCheckout = hasPerm(session, "orders:write");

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
    const cat = await api<{ products: Product[]; variants: Variant[] }>("/v1/catalog");
    setProducts(cat.products);
    setVariants(cat.variants);
  }, []);

  useEffect(() => {
    if (!ready || !canRead) return;
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [ready, canRead, refresh]);

  async function quickBuy(variantId: string) {
    const s = loadSession();
    if (!s || checkingOut) return;
    if (!checkoutKeys.current[variantId]) {
      checkoutKeys.current[variantId] = `checkout-${crypto.randomUUID()}`;
    }
    setCheckingOut(variantId);
    try {
      const o = await api<{ id: string }>("/v1/checkout", {
        method: "POST",
        token: s.token,
        headers: { "Idempotency-Key": checkoutKeys.current[variantId] },
        body: JSON.stringify({
          location: "store-1",
          variant_id: variantId,
          qty: 1,
        }),
      });
      delete checkoutKeys.current[variantId];
      setMsg(`Placed ${o.id}`);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "checkout failed");
    } finally {
      setCheckingOut(null);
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
        <span className="text-muted-foreground">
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
      cell: (r) =>
        canCheckout ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={checkingOut !== null}
            onClick={(e) => {
              e.stopPropagation();
              void quickBuy(r.id);
            }}
          >
            <ShoppingBag data-icon="inline-start" />
            {checkingOut === r.id ? "Placing…" : "Checkout"}
          </Button>
        ) : null,
    },
  ];

  if (ready && !canRead) {
    return (
      <AppShell
        title="Products"
        subtitle="Catalog variants — size × colour, pricing, quick checkout"
      >
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Products." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Products"
      subtitle="Catalog variants — size × colour, pricing, quick checkout"
      actions={
        canWrite ? (
          <Button type="button" onClick={() => setShowAdd((v) => !v)}>
            <Plus data-icon="inline-start" />
            Add product
          </Button>
        ) : undefined
      }
    >
      <PageBody>
        <Notice err={err} msg={msg} />
        {ready && canRead ? (
          <>
            {showAdd && canWrite ? (
              <Card className="mb-6">
                <CardHeader>
                  <CardTitle>New product</CardTitle>
                </CardHeader>
                <form onSubmit={onCreate}>
                  <CardContent>
                    <FieldGroup className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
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
                        <Field key={key}>
                          <FieldLabel htmlFor={key}>{label}</FieldLabel>
                          <Input
                            id={key}
                            value={form[key]}
                            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                            required={key === "id" || key === "name"}
                          />
                        </Field>
                      ))}
                    </FieldGroup>
                  </CardContent>
                  <CardFooter className="gap-2">
                    <Button type="submit">Create</Button>
                    <Button variant="ghost" type="button" onClick={() => setShowAdd(false)}>
                      Cancel
                    </Button>
                  </CardFooter>
                </form>
              </Card>
            ) : null}
            <DataTable columns={columns} rows={rows} empty="No variants in catalog" />
          </>
        ) : null}
      </PageBody>
    </AppShell>
  );
}
