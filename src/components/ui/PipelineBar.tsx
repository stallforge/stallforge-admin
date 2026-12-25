export function PipelineBar({
  placed,
  paid,
  fulfilled,
}: {
  placed: number;
  paid: number;
  fulfilled: number;
}) {
  const total = placed + paid + fulfilled;
  const segs = [
    { key: "Placed", n: placed, className: "bg-[var(--admin-accent)]" },
    { key: "Paid", n: paid, className: "bg-[var(--admin-info-fg)]" },
    { key: "Fulfilled", n: fulfilled, className: "bg-[var(--admin-success)]" },
  ];

  return (
    <section aria-label="Order pipeline" className="admin-panel p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--admin-muted)]">
          Stall pipeline
        </h2>
        <p className="font-mono text-xs text-[var(--admin-muted)] tabular-nums">{total} tickets</p>
      </div>
      <div className="mb-3 flex h-1.5 overflow-hidden rounded-full bg-[var(--admin-surface-2)]">
        {total === 0 ? (
          <span className="w-full bg-[var(--admin-surface-2)]" />
        ) : (
          segs.map((s) =>
            s.n === 0 ? null : (
              <span key={s.key} className={s.className} style={{ width: `${(s.n / total) * 100}%` }} />
            ),
          )
        )}
      </div>
      <ol className="grid grid-cols-3 gap-3">
        {segs.map((s) => (
          <li key={s.key} className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--admin-muted)]">{s.key}</p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{s.n}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
