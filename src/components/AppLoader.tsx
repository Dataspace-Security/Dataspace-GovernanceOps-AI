import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type SpinnerSize = "sm" | "md" | "lg";

const spinnerSizeClass: Record<SpinnerSize, string> = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-10 w-10",
};

/**
 * Shared spinning indicator — use everywhere for a uniform look.
 * Prefer this over raw Lucide Loader2.
 */
export function Spinner({
  size = "md",
  className,
  label = "Loading",
}: {
  size?: SpinnerSize;
  className?: string;
  /** Accessible name announced to screen readers */
  label?: string;
}) {
  return (
    <Loader2
      className={cn(
        "text-primary animate-spin",
        spinnerSizeClass[size],
        className,
      )}
      aria-hidden={label ? undefined : true}
      role={label ? "status" : undefined}
      aria-label={label}
    />
  );
}

type AppLoaderVariant = "page" | "inline" | "overlay" | "panel";

/**
 * Uniform app loader for route transitions, panels, and inline busy states.
 *
 * - `page` — centered in a tall content area (route `loading.tsx`)
 * - `inline` — compact row for buttons / small slots
 * - `panel` — fills a flex/panel region
 * - `overlay` — covers the nearest positioned parent (or full viewport if fixed)
 */
export function AppLoader({
  variant = "page",
  label = "Loading…",
  className,
}: {
  variant?: AppLoaderVariant;
  label?: string;
  className?: string;
}) {
  if (variant === "inline") {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn(
          "text-muted-foreground inline-flex items-center gap-2 text-sm",
          className,
        )}
      >
        <Spinner size="sm" label={label} />
        <span>{label}</span>
      </span>
    );
  }

  const shell =
    variant === "overlay"
      ? "bg-background/60 absolute inset-0 z-50 flex items-center justify-center backdrop-blur-[1px]"
      : variant === "panel"
        ? "flex min-h-[12rem] flex-1 items-center justify-center"
        : "flex min-h-[60vh] w-full items-center justify-center";

  return (
    <div role="status" aria-live="polite" className={cn(shell, className)}>
      <div className="flex flex-col items-center gap-3">
        <Spinner size={variant === "page" ? "lg" : "md"} label={label} />
        <p className="text-muted-foreground text-sm font-medium">{label}</p>
      </div>
    </div>
  );
}
