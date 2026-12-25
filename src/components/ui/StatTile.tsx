export function StatTile({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "accent" | "success" | "danger";
  emphasis?: boolean;
}) {
  return (
    <article className="admin-panel flex min-h-[132px] flex-col justify-between p-5 text-[var(--admin-ink)]">
      <span className="max-w-full whitespace-normal break-words text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--admin-muted)]">
        {label}
      </span>
      <div className="mt-3 flex flex-col gap-1">
        <span className="max-w-full whitespace-normal break-words font-mono text-[28px] font-bold leading-[1.1] tracking-[-0.03em] tabular-nums">
          {value}
        </span>
        {hint ? (
          <span className="text-[12px] leading-[1.3] text-[var(--admin-ink-2)]">{hint}</span>
        ) : null}
      </div>
    </article>
  );
}
