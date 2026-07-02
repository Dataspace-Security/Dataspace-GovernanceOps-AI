import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { sparklinePoints, gaugeDegrees } from "@/lib/ui/charts";

/* ── RailLayout: main content + sticky right rail (collapses on small screens) ── */
export function RailLayout({
  children,
  rail,
  className,
  stickyTop = "lg:top-[4.5rem]",
}: {
  children: ReactNode;
  rail: ReactNode;
  className?: string;
  /** Tailwind sticky-offset for the rail. Raise it on pages that sit under an
   *  extra sticky bar (e.g. the ISO hub tab bar) so the rail clears it. */
  stickyTop?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_296px]",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
      <aside className={cn("flex min-w-0 flex-col gap-4 lg:sticky", stickyTop)}>
        {rail}
      </aside>
    </div>
  );
}

/* ── GaugeRing: CSS-animated conic-gradient ring (no JS) ── */
export function GaugeRing({
  pct,
  size = 124,
  thickness = 0.11,
  track = "var(--muted)",
  arc = "var(--primary)",
  className,
  label,
  children,
}: {
  pct: number;
  size?: number;
  thickness?: number;
  track?: string;
  /** Arc colour — pass a status var (e.g. var(--success)) to tone the ring. */
  arc?: string;
  className?: string;
  /** Explicit accessible name; defaults to "{pct} percent" when omitted. */
  label?: string;
  children?: ReactNode;
}) {
  const deg = gaugeDegrees(pct);
  return (
    <div
      className={cn("ac-gauge relative shrink-0 rounded-full", className)}
      role="img"
      aria-label={label ?? `${Math.round(pct)} percent`}
      style={
        {
          width: size,
          height: size,
          "--deg-target": `${deg}deg`,
          background: `conic-gradient(${arc} var(--deg), ${track} 0deg)`,
        } as CSSProperties
      }
    >
      <div
        className="bg-card absolute rounded-full"
        style={{ inset: Math.round(size * thickness) }}
      />
      <div className="absolute inset-0 grid place-content-center text-center">
        {children}
      </div>
    </div>
  );
}

/* ── Sparkline: static normalised SVG line (uses pure helper) ── */
export function Sparkline({
  values,
  stroke = "var(--primary)",
  width = 100,
  height = 20,
  className,
}: {
  values: number[];
  stroke?: string;
  width?: number;
  height?: number;
  className?: string;
}) {
  if (values.length < 2) return null;
  return (
    <svg
      width="100%"
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden
    >
      <polyline
        points={sparklinePoints(values, width, height)}
        fill="none"
        stroke={stroke}
        strokeWidth={1.4}
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ── StatRibbon: gauge + divider-separated KPI cells ── */
export function StatRibbon({
  lead,
  cells,
  className,
}: {
  lead: ReactNode;
  cells: { label: string; value: ReactNode; delta?: ReactNode }[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-border bg-card shadow-card rounded-card flex flex-col items-stretch border md:flex-row",
        className,
      )}
    >
      <div className="flex items-center gap-4 p-5">{lead}</div>
      <div className="border-border flex flex-1 border-t md:border-t-0 md:border-l">
        {cells.map((c, i) => (
          <div
            key={c.label}
            className={cn(
              "flex flex-1 flex-col justify-center px-4 py-4",
              i < cells.length - 1 && "border-border border-r",
            )}
          >
            <p className="text-text-tertiary text-[10px] font-semibold tracking-wide uppercase">
              {c.label}
            </p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-semibold tracking-tight tabular-nums">
                {c.value}
              </span>
              {c.delta}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Timeline: connected activity dots ── */
export type TimelineItem = {
  tone?: "primary" | "success" | "warning" | "danger";
  body: ReactNode;
  time: string;
};
const dotTone: Record<NonNullable<TimelineItem["tone"]>, string> = {
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};
export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol>
      {items.map((it, i) => (
        <li key={i} className="relative flex gap-3 pb-3 last:pb-0">
          {i < items.length - 1 && (
            <span
              className="bg-border absolute top-3.5 bottom-0 left-[3.5px] w-px"
              aria-hidden
            />
          )}
          <span
            className={cn(
              "mt-1 h-2 w-2 shrink-0 rounded-full",
              dotTone[it.tone ?? "primary"],
            )}
            aria-hidden
          />
          <div className="min-w-0">
            <div className="text-[12px] leading-snug">{it.body}</div>
            <div className="text-text-tertiary mt-0.5 text-[10px]">
              {it.time}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
