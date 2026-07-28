import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[60vh] items-center justify-center"
    >
      <div className="flex flex-col items-center gap-4">
        <Loader2
          className="text-primary h-10 w-10 animate-spin"
          aria-hidden="true"
        />
        <p className="text-muted-foreground text-sm font-medium">
          Loading…
        </p>
      </div>
    </div>
  );
}