import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  Placed: "bg-[var(--sf-info)]/15 text-[var(--sf-info)]",
  Paid: "bg-[var(--sf-accent)]/15 text-[var(--sf-accent-hot)]",
  Fulfilled: "bg-[var(--sf-success)]/15 text-[var(--sf-success)]",
  Cancelled: "bg-[var(--sf-danger)]/15 text-[var(--sf-danger)]",
  Draft: "bg-[var(--sf-muted)]/15 text-[var(--sf-muted)]",
  default: "bg-[var(--sf-panel-2)] text-[var(--sf-muted)]",
};

export function Badge({ children, tone }: { children: string; tone?: string }) {
  const key = tone ?? children;
  return (
    <span
      className={cn(
        "inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium tracking-wide",
        TONES[key] ?? TONES.default,
      )}
    >
      {children}
    </span>
  );
}
