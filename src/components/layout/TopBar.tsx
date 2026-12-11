"use client";

import { LogOut, Menu } from "lucide-react";

export function TopBar({
  title,
  subtitle,
  actions,
  onSignOut,
  onMenu,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  onSignOut: () => void;
  onMenu: () => void;
}) {
  return (
    <header className="flex h-16 w-full shrink-0 items-center justify-between gap-4 border-b border-[var(--sf-border)] bg-[var(--sf-bg-elevated)]/90 px-4 backdrop-blur lg:px-10">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          className="inline-flex rounded-lg border border-[var(--sf-border)] p-2 text-[var(--sf-muted)] hover:border-[var(--sf-accent)] hover:text-[var(--sf-text)] lg:hidden"
          onClick={onMenu}
          aria-label="Open navigation"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
          {subtitle ? (
            <p className="truncate text-xs text-[var(--sf-muted)]">{subtitle}</p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {actions}
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--sf-border)] px-3 py-2 text-xs text-[var(--sf-muted)] transition hover:border-[var(--sf-accent)] hover:text-[var(--sf-text)]"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden />
          Sign out
        </button>
      </div>
    </header>
  );
}
