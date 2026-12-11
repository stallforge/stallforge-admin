"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Warehouse,
  ShoppingCart,
  CreditCard,
  Truck,
  ScrollText,
  Settings,
  Anvil,
  X,
  Users,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
  { href: "/inventory", label: "Inventory", icon: Warehouse },
  { href: "/orders", label: "Orders", icon: ShoppingCart },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/returns", label: "Returns", icon: RotateCcw },
  { href: "/payments", label: "Payments", icon: CreditCard },
  { href: "/fulfillment", label: "Fulfillment", icon: Truck },
  { href: "/audit", label: "Audit", icon: ScrollText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  email,
  principal,
  open,
  onClose,
}: {
  email: string;
  principal: string;
  open: boolean;
  onClose: () => void;
}) {
  const path = usePathname();
  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/55 transition lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-full w-[var(--sf-sidebar)] flex-col border-r border-[var(--sf-border)] bg-[var(--sf-bg-elevated)] transition-transform lg:static lg:translate-x-0 lg:shrink-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Main navigation"
      >
        <div className="flex items-center gap-3 border-b border-[var(--sf-border-soft)] px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--sf-accent)]/15 text-[var(--sf-accent)]">
            <Anvil className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold tracking-wide">StallForge</p>
            <p className="truncate text-[10px] tracking-[0.18em] text-[var(--sf-muted)] uppercase">
              Admin plugin
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-[var(--sf-muted)] hover:bg-[var(--sf-panel)] hover:text-[var(--sf-text)] lg:hidden"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="sf-scroll flex-1 px-3 py-4">
          <p className="mb-2 px-2 text-[10px] font-medium tracking-[0.16em] text-[var(--sf-muted)] uppercase">
            Commerce
          </p>
          <ul className="space-y-0.5">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = path === href || path.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onClose}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition",
                      active
                        ? "bg-[var(--sf-panel-2)] text-[var(--sf-accent-hot)]"
                        : "text-[var(--sf-muted)] hover:bg-[var(--sf-panel)] hover:text-[var(--sf-text)]",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition",
                        active
                          ? "text-[var(--sf-accent)]"
                          : "text-[var(--sf-muted)] group-hover:text-[var(--sf-text)]",
                      )}
                      aria-hidden
                    />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-[var(--sf-border-soft)] px-4 py-4">
          <p className="truncate text-xs text-[var(--sf-text)]">{email}</p>
          <p className="mt-0.5 text-[10px] tracking-wider text-[var(--sf-muted)] uppercase">
            {principal}
          </p>
        </div>
      </aside>
    </>
  );
}
