import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  sparklinePoints,
  gaugeDegrees,
  areaChartPaths,
  donutSegments,
  type DonutSegment,
} from "@/lib/ui/charts";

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

/* ── AreaChart: readiness trend with soft fill (Drata-style) ── */
export function AreaChart({
  values,
  labels,
  height = 160,
  stroke = "var(--primary)",
  fill = "color-mix(in oklab, var(--primary) 18%, transparent)",
  className,
  label,
}: {
  values: number[];
  /** Optional x-axis tick labels (same length as values). */
  labels?: string[];
  height?: number;
  stroke?: string;
  fill?: string;
  className?: string;
  label?: string;
}) {
  const width = 400;
  const { line, area } = areaChartPaths(values, width, height);
  if (!line) {
    return (
      <p className="text-muted-foreground text-sm">
        Not enough trend data yet.
      </p>
    );
  }
  return (
    <div className={cn("min-w-0", className)}>
      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label ?? "Trend chart"}
      >
        {/* Guide lines at 25/50/75 */}
        {[25, 50, 75].map((pct) => {
          const y = 12 + (1 - pct / 100) * (height - 20);
          return (
            <line
              key={pct}
              x1={8}
              x2={width - 8}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeDasharray="3 4"
              strokeWidth={1}
            />
          );
        })}
        <path d={area} fill={fill} />
        <path
          d={line}
          fill="none"
          stroke={stroke}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {labels && labels.length > 0 && (
        <div className="text-text-tertiary mt-1 flex justify-between px-1 text-[10px] tabular-nums">
          <span>{labels[0]}</span>
          {labels.length > 2 && (
            <span>{labels[Math.floor(labels.length / 2)]}</span>
          )}
          <span>{labels[labels.length - 1]}</span>
        </div>
      )}
    </div>
  );
}

/* ── DonutChart: multi-segment ring with centre slot ── */
export function DonutChart({
  segments,
  size = 148,
  thickness = 18,
  className,
  label,
  children,
}: {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  className?: string;
  label?: string;
  children?: ReactNode;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 2;
  const arcs = donutSegments(segments, cx, cy, radius, thickness);
  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden
      >
        <circle
          cx={cx}
          cy={cy}
          r={radius - thickness / 2}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={thickness}
        />
        {arcs.map((a, i) => (
          <path key={i} d={a.d} fill={a.color} />
        ))}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        {children}
      </div>
    </div>
  );
}

/* ── MetricBars: labelled horizontal progress rows (trust composition) ── */
export function MetricBars({
  items,
  className,
}: {
  items: {
    label: string;
    value: number;
    tone?: "primary" | "ok" | "risk" | "bad";
  }[];
  className?: string;
}) {
  const barTone = {
    primary: "bg-primary",
    ok: "bg-success",
    risk: "bg-warning",
    bad: "bg-danger",
  } as const;
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((it) => {
        const v = Math.max(0, Math.min(100, it.value));
        const tone = it.tone ?? "primary";
        return (
          <li key={it.label}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="text-muted-foreground text-xs font-medium">
                {it.label}
              </span>
              <span className="text-sm font-semibold tabular-nums">{v}%</span>
            </div>
            <div className="bg-muted h-2 overflow-hidden rounded-full">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  barTone[tone],
                )}
                style={{ width: `${Math.max(v > 0 ? 3 : 0, v)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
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
