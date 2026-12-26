"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { gsap, MOTION, prefersReducedMotion, useGSAP } from "@/lib/motion";
import { hasAnyPerm, hasPerm, type Session } from "@/lib/api";

type JumpItem = {
  label: string;
  group: string;
  href: string;
  keywords: string;
  perm?: string;
  anyOf?: readonly string[];
};

const DESK_ITEMS: readonly JumpItem[] = [
  { label: "Overview", group: "Workspace", href: "/overview", keywords: "home dashboard health metrics" },
  { label: "Products", group: "Catalog", href: "/products", keywords: "sku catalog variants", anyOf: ["catalog:read", "catalog:write"] },
  { label: "Inventory", group: "Catalog", href: "/inventory", keywords: "stock warehouse holds", anyOf: ["stock:read", "stock:write"] },
  { label: "Orders", group: "Orders", href: "/orders", keywords: "tickets sales list", anyOf: ["orders:read", "orders:write"] },
  { label: "Payments", group: "Orders", href: "/payments", keywords: "capture pay", anyOf: ["orders:read", "orders:write", "payments:approve"] },
  { label: "Fulfillment", group: "Orders", href: "/fulfillment", keywords: "ship pack fulfill", anyOf: ["orders:read", "orders:write", "fulfillment:approve"] },
  { label: "Returns", group: "Orders", href: "/returns", keywords: "refund rma return", anyOf: ["returns:read", "returns:write"] },
  { label: "Customers", group: "Operations", href: "/customers", keywords: "shoppers", anyOf: ["customers:read", "customers:write"] },
  { label: "Audit", group: "Operations", href: "/audit", keywords: "events logs trail", perm: "audit:read" },
  {
    label: "Settings & Themes",
    group: "Operations",
    href: "/settings",
    keywords: "appearance presets light dark plugins",
    anyOf: ["settings:write", "users:admin", "roles:admin", "plugins:write"],
  },
];

function deskVisible(session: Session | null, item: JumpItem): boolean {
  if (item.href === "/overview") return true;
  if (!session || !Array.isArray(session.permissions)) return false;
  if (item.anyOf) return hasAnyPerm(session, item.anyOf);
  if (item.perm) return hasPerm(session, item.perm);
  return false;
}

const ID_RE = /^[a-zA-Z0-9_-]{6,}$/;

export function CommandPalette({
  open,
  onClose,
  session,
}: {
  open: boolean;
  onClose: () => void;
  session: Session | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setQuery("");
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useGSAP(
    () => {
      if (!open || !modalRef.current) return;
      if (prefersReducedMotion()) {
        gsap.set(modalRef.current, { opacity: 1, scale: 1, y: 0 });
        return;
      }
      gsap.fromTo(
        modalRef.current,
        { opacity: 0, scale: 0.96, y: -8 },
        { opacity: 1, scale: 1, y: 0, duration: 0.22, ease: MOTION.easeOut },
      );
    },
    { scope: rootRef, dependencies: [open], revertOnUpdate: true },
  );

  const trimmed = query.trim();
  const isId = ID_RE.test(trimmed);

  const results = useMemo<JumpItem[]>(() => {
    const desks = DESK_ITEMS.filter((item) => deskVisible(session, item));
    if (isId) {
      return [
        { label: `Open order ${trimmed}`, group: "Order", href: `/orders/${trimmed}`, keywords: "" },
        { label: `Payments for ${trimmed}`, group: "Order", href: `/payments`, keywords: "" },
        { label: `Fulfillment for ${trimmed}`, group: "Order", href: `/fulfillment`, keywords: "" },
      ];
    }
    if (!trimmed) return [...desks];
    const needle = trimmed.toLowerCase();
    return desks.filter(
      (item) =>
        item.label.toLowerCase().includes(needle) ||
        item.group.toLowerCase().includes(needle) ||
        item.keywords.includes(needle),
    );
  }, [isId, trimmed, session]);

  function closePalette() {
    setQuery("");
    onClose();
  }

  function navigateTo(href: string) {
    setQuery("");
    onClose();
    router.push(href);
  }

  if (!open) return null;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Quick jump command palette"
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
    >
      <div
        onClick={closePalette}
        aria-hidden="true"
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
      />
      <div
        ref={modalRef}
        style={{ boxShadow: "var(--admin-shadow-drawer)" }}
        className="relative z-10 w-full max-w-[540px] overflow-hidden rounded-[var(--admin-radius-card)] border border-[var(--admin-border-strong)] bg-[var(--admin-card)] text-[var(--admin-ink)]"
      >
        <div className="flex items-center gap-3 border-b border-[var(--admin-border)] px-4 py-3">
          <span className="font-mono text-[12px] font-semibold text-[var(--admin-accent)]">⌘K</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && results[0]) {
                event.preventDefault();
                navigateTo(results[0].href);
              }
            }}
            placeholder="Jump to a desk, or paste an order id…"
            aria-label="Quick jump search"
            className="w-full bg-transparent text-[14px] text-[var(--admin-ink)] outline-none placeholder:text-[var(--admin-muted)]"
          />
          <button
            type="button"
            onClick={closePalette}
            className="rounded-[6px] border border-[var(--admin-border)] px-2 py-0.5 font-mono text-[11px] text-[var(--admin-muted)] hover:text-[var(--admin-ink)]"
          >
            ESC
          </button>
        </div>
        <div className="max-h-[340px] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-[var(--admin-muted)]">
              No matching desk. Paste an order id to jump to that ticket.
            </p>
          ) : (
            results.map((item) => (
              <button
                key={`${item.group}-${item.href}-${item.label}`}
                type="button"
                onClick={() => navigateTo(item.href)}
                className="flex w-full items-center justify-between gap-3 rounded-[var(--admin-radius-control)] px-3 py-2.5 text-left text-[13.5px] font-medium text-[var(--admin-ink)] transition-colors hover:bg-[var(--admin-surface-2)] focus-visible:bg-[var(--admin-accent-soft)] focus-visible:outline-none"
              >
                <span className="truncate">{item.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-[var(--admin-muted)]">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
