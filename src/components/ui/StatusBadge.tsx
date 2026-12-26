function toneFor(state: string) {
  if (state === "Cancelled" || state === "Rejected" || state === "Unhealthy") {
    return {
      pill: "bg-[var(--admin-error-bg)] text-[var(--admin-error-fg)]",
      dot: "bg-[var(--admin-error-fg)]",
    };
  }
  if (state === "Requested" || state === "Pending" || state === "Approved") {
    return {
      pill: "bg-[var(--admin-warning-bg)] text-[var(--admin-warning-fg)]",
      dot: "bg-[var(--admin-warning-fg)]",
    };
  }
  if (state === "Placed") {
    return {
      pill: "bg-[var(--admin-info-bg)] text-[var(--admin-info-fg)]",
      dot: "bg-[var(--admin-info-fg)]",
    };
  }
  if (
    state === "Paid" ||
    state === "Fulfilled" ||
    state === "Received" ||
    state === "Active" ||
    state === "Healthy"
  ) {
    return {
      pill: "bg-[var(--admin-success-bg)] text-[var(--admin-success-fg)]",
      dot: "bg-[var(--admin-success-fg)]",
    };
  }
  return {
    pill: "bg-[var(--admin-neutral-bg)] text-[var(--admin-neutral-fg)]",
    dot: "bg-[var(--admin-neutral-fg)]",
  };
}

export function StatusBadge({ children }: { children: string }) {
  const tone = toneFor(children);
  return (
    <span
      className={`inline-flex max-w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold leading-[1.2] ${tone.pill}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} />
      <span>{children}</span>
    </span>
  );
}
