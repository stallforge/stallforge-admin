import { Alert, AlertDescription } from "@/components/ui/alert";

export function Notice({
  err,
  msg,
}: {
  err?: string | null;
  msg?: string | null;
}) {
  if (!err && !msg) return null;
  return (
    <Alert variant={err ? "destructive" : "default"} className="mb-4">
      <AlertDescription>{err ?? msg}</AlertDescription>
    </Alert>
  );
}
