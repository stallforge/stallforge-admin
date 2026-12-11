"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function StatTile({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "accent" | "success" | "danger";
}) {
  const toneCls =
    tone === "accent"
      ? "text-[var(--sf-accent-hot)]"
      : tone === "success"
        ? "text-[var(--sf-success)]"
        : tone === "danger"
          ? "text-[var(--sf-danger)]"
          : "text-[var(--sf-text)]";
  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
      className="rounded-xl border border-[var(--sf-border)] bg-[var(--sf-panel)] p-5"
    >
      <p className="text-[10px] font-medium tracking-[0.16em] text-[var(--sf-muted)] uppercase">
        {label}
      </p>
      <p className={cn("mt-2 text-3xl font-semibold tracking-tight", toneCls)}>
        {value}
      </p>
      {hint ? <p className="mt-2 text-xs text-[var(--sf-muted)]">{hint}</p> : null}
    </motion.div>
  );
}
