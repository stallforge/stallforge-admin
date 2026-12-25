"use client";

import { useRef } from "react";
import { gsap, MOTION, prefersReducedMotion, useGSAP } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  className?: string;
  cell: (row: T) => React.ReactNode;
};

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  empty = "No rows",
  onRowClick,
  title,
}: {
  columns: Column<T>[];
  rows: T[];
  empty?: string;
  onRowClick?: (row: T) => void;
  title?: string;
}) {
  const tableScope = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion() || rows.length === 0) return;
      const bodyRows = tableScope.current?.querySelectorAll("tbody tr");
      if (!bodyRows || bodyRows.length === 0) return;
      gsap.fromTo(
        bodyRows,
        { y: 6, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: MOTION.rowDuration,
          stagger: Math.min(MOTION.rowStagger, 0.25 / Math.max(bodyRows.length, 1)),
          ease: MOTION.easeOut,
        },
      );
    },
    { scope: tableScope, dependencies: [rows.length] },
  );

  if (rows.length === 0) {
    return (
      <section className="admin-panel px-5 py-8 text-center">
        <p className="text-[15px] font-semibold">{empty}</p>
        <p className="mt-1 text-[13px] text-[var(--admin-muted)]">Nothing to show for this desk yet.</p>
      </section>
    );
  }

  return (
    <section ref={tableScope} className="admin-panel flex flex-col overflow-hidden">
      {title ? (
        <div className="border-b border-[var(--admin-border)] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        </div>
      ) : null}
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-2)]/55 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--admin-muted)]">
              {columns.map((c) => (
                <th key={c.key} className={cn("px-5 py-3", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  "border-b border-[var(--admin-border)] last:border-0",
                  onRowClick && "cursor-pointer hover:bg-[var(--admin-surface-2)]/60",
                )}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-5 py-3 text-[13.5px]", c.className)}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
