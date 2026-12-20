import { Badge } from "@/components/ui/badge";

function variantFor(state: string) {
  if (state === "Cancelled" || state === "Rejected") return "destructive" as const;
  if (state === "Paid" || state === "Fulfilled" || state === "Received") {
    return "default" as const;
  }
  if (state === "Draft" || state === "Refunded") return "outline" as const;
  return "secondary" as const;
}

export function StatusBadge({ children }: { children: string }) {
  return <Badge variant={variantFor(children)}>{children}</Badge>;
}
