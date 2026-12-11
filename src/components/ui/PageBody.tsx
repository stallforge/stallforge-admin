import { cn } from "@/lib/utils";

/** Full-width page content padding — never max-width constrained. */
export function PageBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "box-border h-full min-h-full w-full max-w-none px-6 py-6 lg:px-10 lg:py-8",
        className,
      )}
    >
      {children}
    </div>
  );
}
