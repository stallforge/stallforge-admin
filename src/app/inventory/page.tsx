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
import { api, hasAnyPerm, hasPerm, loadSession, validateSession, type Session } from "@/lib/api";

type Variant = { id: string; product_id: string; size: string; colour: string };
type StockRow = {
  id: string;
  location: string;
  variant_id: string;
  qty: number;
};

export default function InventoryPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [location, setLocation] = useState("store-1");
  const [variantId, setVariantId] = useState("");
  const [qty, setQty] = useState("20");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const canRead = hasAnyPerm(session, ["stock:read", "stock:write"]);
  const canWrite = hasPerm(session, "stock:write");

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
    if (!ready || !canRead) return;
    void refresh().catch((e) => setErr(String(e.message ?? e)));
  }, [ready, canRead, refresh]);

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
          <span className="text-muted-foreground">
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
    ...(canWrite
      ? [
          {
            key: "act",
            header: "",
            className: "text-right",
            cell: (r: StockRow) => (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setLocation(r.location);
                  setVariantId(r.variant_id);
                  setQty(String(r.qty));
                }}
              >
                Edit
              </Button>
            ),
          } satisfies Column<StockRow>,
        ]
      : []),
  ];

  if (ready && !canRead) {
    return (
      <AppShell
        title="Inventory"
        subtitle="Per-location stock — live GET /v1/stock + set quantities"
      >
        <PageBody>
          <Notice err="Forbidden. You do not have permission to open Inventory." />
        </PageBody>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Inventory"
      subtitle="Per-location stock — live GET /v1/stock + set quantities"
    >
      <PageBody>
        <Notice err={err} msg={msg} />
        {ready && canRead ? (
          <>
            <Card className="mb-6">
              <CardContent>
                <form onSubmit={onSet}>
                  <FieldGroup className="flex flex-row flex-wrap items-end gap-3">
                    {canWrite ? (
                      <>
                        <Field className="w-40">
                          <FieldLabel htmlFor="location">Location</FieldLabel>
                          <Input
                            id="location"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                          />
                        </Field>
                        <Field className="min-w-[200px]">
                          <FieldLabel>Variant</FieldLabel>
                          <Select
                            value={variantId || undefined}
                            onValueChange={setVariantId}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select variant" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                {variants.map((v) => (
                                  <SelectItem key={v.id} value={v.id}>
                                    {v.id}
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </Field>
                        <Field className="w-28">
                          <FieldLabel htmlFor="qty">Qty</FieldLabel>
                          <Input
                            id="qty"
                            type="number"
                            min={0}
                            value={qty}
                            onChange={(e) => setQty(e.target.value)}
                          />
                        </Field>
                        <Button type="submit">Update stock</Button>
                      </>
                    ) : null}
                    <Button type="button" variant="outline" onClick={() => void refresh()}>
                      Refresh
                    </Button>
                  </FieldGroup>
                </form>
              </CardContent>
            </Card>
            <DataTable columns={columns} rows={stock} empty="No stock rows yet" />
          </>
        ) : null}
      </PageBody>
    </AppShell>
  );
}
