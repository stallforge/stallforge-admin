"use client";

import { cn } from "@/lib/utils";

export function Button({
  children,
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "outline";
}) {
  const styles =
    variant === "primary"
      ? "bg-[var(--sf-accent)] text-[#1a1510] hover:bg-[var(--sf-accent-hot)]"
      : variant === "danger"
        ? "border border-[var(--sf-danger)]/40 text-[var(--sf-danger)] hover:bg-[var(--sf-danger)]/10"
        : variant === "outline"
          ? "border border-[var(--sf-border)] text-[var(--sf-text)] hover:border-[var(--sf-accent)]"
          : "text-[var(--sf-muted)] hover:bg-[var(--sf-panel)] hover:text-[var(--sf-text)]";
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition active:scale-[0.99] disabled:opacity-50",
        styles,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
