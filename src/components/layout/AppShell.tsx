"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  PanelLeft,
  RotateCcw,
  ScrollText,
  Search,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Warehouse,
} from "lucide-react";
import { CommandPalette } from "@/components/CommandPalette";
import {
  API_BASE,
  api,
  clearSession,
  hasAnyPerm,
  hasPerm,
  loadSession,
  sessionRefreshFailed,
  validateSession,
  type Session,
} from "@/lib/api";

type NavItem = {
  href: string;
  label: string;
  Icon: typeof LayoutDashboard;
  perm?: string;
  anyOf?: readonly string[];
};

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Workspace",
    items: [{ href: "/overview", label: "Overview", Icon: LayoutDashboard }],
  },
  {
    title: "Catalog",
    items: [
      {
        href: "/products",
        label: "Products",
        Icon: Package,
        anyOf: ["catalog:read", "catalog:write"],
      },
      {
        href: "/inventory",
        label: "Inventory",
        Icon: Warehouse,
        anyOf: ["stock:read", "stock:write"],
      },
    ],
  },
  {
    title: "Orders",
    items: [
      {
        href: "/orders",
        label: "Orders",
        Icon: ShoppingCart,
        anyOf: ["orders:read", "orders:write"],
      },
      {
        href: "/payments",
        label: "Payments",
        Icon: CreditCard,
        anyOf: ["orders:read", "orders:write", "payments:approve"],
      },
      {
        href: "/fulfillment",
        label: "Fulfillment",
        Icon: Truck,
        anyOf: ["orders:read", "orders:write", "fulfillment:approve"],
      },
      {
        href: "/returns",
        label: "Returns",
        Icon: RotateCcw,
        anyOf: ["returns:read", "returns:write"],
      },
    ],
  },
  {
    title: "Operations",
    items: [
      {
        href: "/customers",
        label: "Customers",
        Icon: Users,
        anyOf: ["customers:read", "customers:write"],
      },
      { href: "/audit", label: "Audit", Icon: ScrollText, perm: "audit:read" },
      {
        href: "/settings",
        label: "Settings",
        Icon: Settings,
        anyOf: ["settings:write", "users:admin", "roles:admin", "plugins:write"],
      },
    ],
  },
];

function navItemVisible(session: Session | null, item: NavItem): boolean {
  if (item.href === "/overview") return true;
  if (!session || !Array.isArray(session.permissions)) return false;
  if (item.anyOf) return hasAnyPerm(session, item.anyOf);
  if (item.perm) return hasPerm(session, item.perm);
  return false;
}

const ALL_DESKS = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.title })),
);

function initialsFromEmail(email: string) {
  const local = email.split("@")[0] ?? email;
  return local.slice(0, 2).toUpperCase();
}

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [health, setHealth] = useState<{ ok: boolean; version: string } | null>(null);
  const [refreshErr, setRefreshErr] = useState<string | null>(null);

  useEffect(() => {
    const s = loadSession();
    if (!s) {
      router.replace("/");
      return;
    }
    setSession(s);
    void validateSession(s).then((ok) => {
      if (!ok) {
        router.replace("/");
        return;
      }
      setSession(loadSession() ?? s);
      setRefreshErr(
        sessionRefreshFailed()
          ? "Could not refresh permissions. Showing the last saved list."
          : null,
      );
    });
  }, [router]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch(`${API_BASE}/health`)
      .then(async (response) => {
        if (!response.ok) return { ok: false, version: "" };
        const body = (await response.json()) as { status?: string; version?: string };
        return {
          ok: body.status === "ok",
          version: body.version ?? "",
        };
      })
      .then((res) => {
        if (!cancelled) setHealth(res);
      })
      .catch(() => {
        if (!cancelled) setHealth({ ok: false, version: "" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!session) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-[13px] text-[var(--admin-muted)]">
        Opening desk…
      </div>
    );
  }

  const activeDesk =
    ALL_DESKS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? { label: title, group: "Workspace" };

  function renderNavItems(onLinkClick?: () => void, isCompact = false) {
    return NAV_GROUPS.map((group) => {
      const items = group.items.filter((item) => navItemVisible(session, item));
      if (items.length === 0) return null;
      return (
        <div key={group.title} className="flex flex-col gap-0.5">
          {!isCompact ? (
            <span className="px-2.5 pb-1.5 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[var(--admin-muted)]">
              {group.title}
            </span>
          ) : null}
          {items.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={onLinkClick}
                title={isCompact ? label : undefined}
                className={`group flex min-h-[38px] items-center gap-2.5 rounded-[var(--admin-radius-control)] px-2.5 py-2 text-[13.5px] font-medium transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[var(--admin-accent)] ${
                  isCompact ? "justify-center" : ""
                } ${
                  active
                    ? "bg-[var(--admin-accent-soft)] font-semibold text-[var(--admin-accent)]"
                    : "text-[var(--admin-ink-2)] hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-ink)]"
                }`}
              >
                <Icon size={16} />
                {!isCompact ? <span className="truncate">{label}</span> : null}
              </Link>
            );
          })}
        </div>
      );
    });
  }

  async function signOut() {
    const s = loadSession();
    if (s?.token) {
      try {
        await api("/v1/auth/logout", { method: "POST", token: s.token });
      } catch {
        // Local clear still happens if the kernel logout fails.
      }
    }
    clearSession();
    router.replace("/");
  }

  return (
    <div className="flex min-h-screen w-full flex-1 bg-[var(--admin-shell)] text-[14px] leading-[1.45] text-[var(--admin-ink)]">
      <aside
        aria-label="Sidebar"
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--admin-border)] bg-[var(--admin-shell)] transition-[width] duration-200 ease-out lg:flex ${
          collapsed ? "w-[70px] px-2.5" : "w-[252px] px-3.5"
        } py-4`}
      >
        <div
          className={`mb-4 flex items-center gap-2 px-1.5 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          {collapsed ? (
            <Link
              href="/overview"
              aria-label="StallForge overview"
              className="flex h-8 w-8 items-center justify-center rounded-[var(--admin-radius-control)] bg-[var(--admin-accent)] font-mono text-[14px] font-bold text-[var(--admin-accent-ink)]"
            >
              S
            </Link>
          ) : (
            <Link href="/overview" className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[var(--admin-radius-control)] bg-[var(--admin-accent)] font-mono text-[14px] font-bold text-[var(--admin-accent-ink)]">
                S
              </span>
              <span className="truncate text-[14px] font-semibold tracking-[-0.02em]">
                StallForge
              </span>
            </Link>
          )}
        </div>
        <nav aria-label="Desks" className="flex flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
          {renderNavItems(undefined, collapsed)}
        </nav>
        <div className="mt-3 flex flex-col gap-2 border-t border-[var(--admin-border)] pt-3">
          <div className={`flex items-center gap-2 ${collapsed ? "flex-col" : "justify-between"}`}>
            <div
              className={`flex min-w-0 items-center gap-2.5 rounded-[var(--admin-radius-control)] px-2 py-1.5 ${
                collapsed ? "justify-center" : "flex-1"
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--admin-accent-soft)] font-mono text-[11px] font-bold text-[var(--admin-accent)]"
              >
                {initialsFromEmail(session.email)}
              </span>
              {!collapsed ? (
                <span className="min-w-0 whitespace-normal break-all text-[12.5px] font-medium leading-[1.25]">
                  {session.email}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={signOut}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-ink-2)] transition-colors hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-ink)] active:scale-[0.97]"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col border-r border-[var(--admin-border)] bg-[var(--admin-shell)] px-4 py-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-[14px] font-semibold">StallForge</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-card)]"
              >
                ✕
              </button>
            </div>
            <nav aria-label="Mobile desks" className="flex flex-1 flex-col gap-2 overflow-y-auto">
              {renderNavItems(() => setMobileNavOpen(false), false)}
            </nav>
            <button
              type="button"
              onClick={signOut}
              className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-[13px] font-semibold"
            >
              <LogOut size={15} />
              Sign out
            </button>
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-[58px] w-full flex-wrap items-center justify-between gap-3 border-b border-[var(--admin-border)] bg-[var(--admin-shell)]/95 px-4 py-2 backdrop-blur-sm lg:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              aria-label="Toggle sidebar"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileNavOpen((prev) => !prev);
                } else {
                  setCollapsed((prev) => !prev);
                }
              }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-card)] text-[var(--admin-ink-2)] transition-colors hover:bg-[var(--admin-surface-2)] hover:text-[var(--admin-ink)] active:scale-[0.97]"
            >
              <PanelLeft size={16} />
            </button>
            <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <span className="hidden text-[var(--admin-muted)] sm:inline">{activeDesk.group}</span>
              <span className="hidden text-[var(--admin-muted)] sm:inline">/</span>
              <span className="truncate font-semibold">{activeDesk.label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open quick jump search"
            className="flex h-9 min-w-[160px] max-w-[340px] flex-1 items-center justify-between gap-2 rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-[12.5px] text-[var(--admin-muted)] transition-colors hover:border-[var(--admin-border-strong)] hover:text-[var(--admin-ink)]"
          >
            <span className="flex items-center gap-2 truncate">
              <Search size={14} />
              <span className="truncate">Jump to desk or order id…</span>
            </span>
            <kbd className="shrink-0 rounded-[5px] bg-[var(--admin-surface-2)] px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--admin-ink-2)]">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-2.5">
            {health ? (
              <span
                className={`hidden items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11.5px] font-semibold md:inline-flex ${
                  health.ok
                    ? "bg-[var(--admin-success-bg)] text-[var(--admin-success-fg)]"
                    : "bg-[var(--admin-error-bg)] text-[var(--admin-error-fg)]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.ok ? "bg-[var(--admin-success-fg)]" : "bg-[var(--admin-error-fg)]"
                  }`}
                />
                <span>
                  {health.ok
                    ? `kernel ok${health.version ? ` · v${health.version}` : ""}`
                    : "kernel offline"}
                </span>
              </span>
            ) : null}
            {actions}
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col gap-6 px-4 pb-10 pt-6 lg:px-7">
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h1 className="text-[24px] font-bold leading-[1.15] tracking-[-0.03em] sm:text-[28px]">
                {title}
              </h1>
              {subtitle ? (
                <p className="text-[13.5px] leading-[1.45] text-[var(--admin-ink-2)]">{subtitle}</p>
              ) : null}
            </div>
          </div>
          {refreshErr ? (
            <p className="text-[14px] text-[var(--admin-error-fg)]" role="alert">
              {refreshErr}
            </p>
          ) : null}
          {children}
        </div>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        session={session}
      />
    </div>
  );
}
