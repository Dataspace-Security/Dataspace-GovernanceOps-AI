import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";

/* ── Shared input styling ───────────────────────────── */
export const inputClass =
  "w-full rounded-btn border border-border bg-card px-3.5 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

/* ── Card ───────────────────────────────────────────── */
export function Card({
  className,
  hover,
  padded = true,
  id,
  children,
}: {
  className?: string;
  hover?: boolean;
  padded?: boolean;
  /** Optional DOM id — e.g. to anchor-link/scroll to a section. */
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      id={id}
      className={cn(
        "rounded-card border-border bg-card text-card-foreground shadow-card border",
        padded && "p-6",
        hover && "card-hover",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ── Button ─────────────────────────────────────────── */
type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = {
  href?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary-hover shadow-card border border-transparent",
  secondary:
    "bg-card text-primary border-[1.5px] border-primary hover:bg-accent",
  outline: "border border-border bg-transparent hover:bg-surface-muted",
  ghost: "border border-transparent hover:bg-surface-muted",
  danger: "bg-danger text-white border border-transparent hover:opacity-90",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-sm gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-12 px-7 text-base gap-2",
};

export function Button({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(
    "inline-flex items-center justify-center rounded-btn font-medium transition focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50 disabled:pointer-events-none",
    variants[variant],
    sizes[size],
    className,
  );
  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}

/* ── Badge / pill ───────────────────────────────────── */
type BadgeVariant =
  | "default"
  | "popular"
  | "neutral"
  | "success"
  | "warning"
  | "danger";

const badgeVariants: Record<BadgeVariant, string> = {
  default: "bg-accent text-accent-foreground",
  popular: "bg-badge text-badge-foreground",
  neutral: "bg-surface-muted text-muted-foreground border border-border",
  success: "bg-success/12 text-success",
  warning: "bg-warning/12 text-warning",
  danger: "bg-danger/12 text-danger",
};

export function Badge({
  variant = "default",
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold",
        badgeVariants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ── StatusChip: tint + dot + text (Apple-clean, colorblind-safe) ── */
type StatusTone = "ok" | "risk" | "bad" | "idle";
const statusChipTone: Record<StatusTone, { cls: string; dot: string }> = {
  ok: { cls: "text-success bg-success-bg", dot: "bg-success" },
  risk: { cls: "text-warning bg-warning-bg", dot: "bg-warning" },
  bad: { cls: "text-danger bg-danger-bg", dot: "bg-danger" },
  idle: { cls: "text-text-tertiary bg-neutral-bg", dot: "bg-text-tertiary" },
};
export function StatusChip({
  tone,
  className,
  children,
  icon,
}: {
  tone: StatusTone;
  className?: string;
  children: React.ReactNode;
  /** Optional leading icon — replaces the dot (Vanta-style icon-led pill). */
  icon?: React.ReactNode;
}) {
  const t = statusChipTone[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        t.cls,
        className,
      )}
    >
      {icon ? (
        <span
          className="grid place-items-center [&>svg]:h-3.5 [&>svg]:w-3.5"
          aria-hidden
        >
          {icon}
        </span>
      ) : (
        <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} aria-hidden />
      )}
      {children}
    </span>
  );
}

/* ── Eyebrow / overline ─────────────────────────────── */
export function Eyebrow({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "text-primary text-xs font-bold tracking-[0.08em] uppercase",
        className,
      )}
    >
      {children}
    </p>
  );
}

/* ── Section ────────────────────────────────────────── */
export function Section({
  className,
  muted,
  children,
}: {
  className?: string;
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn("section-pad", muted && "bg-surface-muted", className)}
    >
      <div className="layout-container">{children}</div>
    </section>
  );
}

/* ── Stat tile ──────────────────────────────────────── */
export function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{label}</p>
        {icon && <span className="text-primary">{icon}</span>}
      </div>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
    </Card>
  );
}

/* ── Progress bar ───────────────────────────────────── */
const progressTone: Record<"primary" | "ok" | "risk" | "bad", string> = {
  primary: "bg-primary",
  ok: "bg-success",
  risk: "bg-warning",
  bad: "bg-danger",
};

export function Progress({
  value,
  className,
  label,
  tone = "primary",
}: {
  value: number;
  className?: string;
  label?: string;
  tone?: "primary" | "ok" | "risk" | "bad";
}) {
  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn(
        "bg-muted h-2 w-full overflow-hidden rounded-full",
        className,
      )}
    >
      <div
        className={cn("h-full rounded-full transition-all", progressTone[tone])}
        style={{ width: `${Math.max(value > 0 ? 3 : 0, value)}%` }}
      />
    </div>
  );
}

/* ── KPI card (executive dashboard) ─────────────────── */
type KpiVariant = "default" | "primary" | "success" | "warning" | "danger";
const kpiAccent: Record<KpiVariant, string> = {
  default: "bg-accent text-primary",
  primary: "bg-primary/10 text-primary",
  success: "bg-success/12 text-success",
  warning: "bg-warning/12 text-warning",
  danger: "bg-danger/12 text-danger",
};
// Status variants tint the value + accent rail so the reading is legible at a
// glance even when no icon is supplied (a danger CCI should *look* like danger).
const kpiValueTone: Record<KpiVariant, string> = {
  default: "text-foreground",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};
const kpiRail: Record<KpiVariant, string> = {
  default: "bg-border-strong",
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

export function KPICard({
  label,
  value,
  icon,
  trend,
  hint,
  variant = "default",
}: {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: { value: number; label?: string };
  hint?: string;
  variant?: KpiVariant;
}) {
  return (
    <Card className="relative overflow-hidden pl-7" hover>
      <span
        aria-hidden
        className={cn(
          "absolute top-0 bottom-0 left-0 w-1.5 rounded-r-full",
          kpiRail[variant],
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          {label}
        </p>
        {icon && (
          <span
            className={cn(
              "grid h-9 w-9 shrink-0 place-items-center rounded-lg",
              kpiAccent[variant],
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p
        className={cn(
          "mt-2 text-[2rem] leading-none font-bold tracking-tight tabular-nums",
          kpiValueTone[variant],
        )}
      >
        {value}
      </p>
      {hint && <p className="text-text-tertiary mt-2 text-xs">{hint}</p>}
      {trend && (
        <p
          className={cn(
            "mt-2 text-xs font-semibold",
            trend.value >= 0 ? "text-success" : "text-danger",
          )}
        >
          {trend.value >= 0 ? "▲" : "▼"} {Math.abs(trend.value)}%
          {trend.label ? ` ${trend.label}` : ""}
        </p>
      )}
    </Card>
  );
}

/* ── Framework progress bar (score-toned) ───────────── */
export function FrameworkProgressBar({
  framework,
  score,
  maturity,
}: {
  framework: string;
  score: number;
  maturity?: string;
}) {
  const tone =
    score >= 80 ? "bg-success" : score >= 50 ? "bg-warning" : "bg-danger";
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{framework}</span>
        <span className="text-muted-foreground font-semibold">
          {score}%{maturity ? ` · ${maturity}` : ""}
        </span>
      </div>
      <div className="bg-muted mt-1 h-2 w-full overflow-hidden rounded-full">
        <div
          className={cn("h-full rounded-full transition-all", tone)}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

/* ── StatTrend: hand-rolled SVG line+area chart (no library) ── */
export function StatTrend({
  data,
  unit = "%",
  emptyHint,
}: {
  data: { date: string; value: number }[];
  unit?: string;
  emptyHint?: string;
}) {
  const pts = data.slice(-6);
  if (pts.length < 2) {
    return (
      <div className="text-muted-foreground grid h-24 place-items-center text-sm">
        {emptyHint ?? "Not enough data yet."}
      </div>
    );
  }
  const W = 320;
  const H = 96;
  const pad = 8;
  const x = (i: number) => pad + (i * (W - 2 * pad)) / (pts.length - 1);
  const y = (v: number) => pad + (1 - v / 100) * (H - 2 * pad);
  const line = pts
    .map(
      (p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`,
    )
    .join(" ");
  const area = `${line} L${x(pts.length - 1).toFixed(1)},${H - pad} L${x(0).toFixed(1)},${H - pad} Z`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="text-primary h-24 w-full"
      role="img"
      aria-label={`Trend: ${pts.map((p) => `${p.value}${unit}`).join(", ")}`}
    >
      {[25, 50, 75].map((g) => (
        <line
          key={g}
          x1={pad}
          x2={W - pad}
          y1={y(g)}
          y2={y(g)}
          stroke="currentColor"
          className="text-border"
          strokeWidth={1}
        />
      ))}
      <path d={area} fill="currentColor" fillOpacity={0.1} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {pts.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.value)} r={2.5} fill="currentColor" />
      ))}
    </svg>
  );
}

/* ── JourneyStepper: horizontal done/current/todo ───── */
export type JourneyStep = { label: string; state: "done" | "current" | "todo" };
export function JourneyStepper({ steps }: { steps: JourneyStep[] }) {
  const stateLabel = {
    done: "completed",
    current: "current step",
    todo: "not started",
  };
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-3">
      {steps.map((s, i) => (
        <li
          key={s.label}
          className="flex items-center gap-2"
          aria-current={s.state === "current" ? "step" : undefined}
        >
          <span
            className={cn(
              "grid h-7 w-7 place-items-center rounded-full border text-xs font-bold",
              s.state === "done"
                ? "border-success bg-success/15 text-success"
                : s.state === "current"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-muted text-muted-foreground",
            )}
          >
            <span aria-hidden="true">{s.state === "done" ? "✓" : i + 1}</span>
          </span>
          <span
            className={cn(
              "text-sm",
              s.state === "todo" ? "text-muted-foreground" : "font-medium",
            )}
          >
            {s.label}
            <span className="sr-only"> — {stateLabel[s.state]}</span>
          </span>
          {i < steps.length - 1 && (
            <span className="bg-border h-px w-5" aria-hidden="true" />
          )}
        </li>
      ))}
    </ol>
  );
}

/* ── HeatMap: rows × cols risk matrix (tooltip via title) ── */
export type HeatCell = {
  tone: "none" | "low" | "med" | "high";
  count: number;
  title?: string;
};
const heatTone: Record<HeatCell["tone"], string> = {
  none: "bg-muted text-muted-foreground",
  low: "bg-success/20 text-success",
  med: "bg-warning/25 text-warning",
  high: "bg-danger/25 text-danger",
};
export function HeatMap({
  rows,
  cols,
  getCell,
}: {
  rows: string[];
  cols: string[];
  getCell: (row: string, col: string) => HeatCell;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-1 text-center text-xs">
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th className="text-muted-foreground pr-2 text-right font-medium whitespace-nowrap">
                {r}
              </th>
              {cols.map((c) => {
                const cell = getCell(r, c);
                return (
                  <td key={c}>
                    <div
                      title={cell.title ?? `${r} · ${c}: ${cell.count}`}
                      role="img"
                      aria-label={cell.title ?? `${r} · ${c}: ${cell.count}`}
                      tabIndex={0}
                      className={cn(
                        "focus-visible:outline-ring grid h-10 w-12 place-items-center rounded-md font-bold focus-visible:outline-2 focus-visible:outline-offset-2",
                        heatTone[cell.tone],
                      )}
                    >
                      {cell.count || ""}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <td />
            {cols.map((c) => (
              <th
                key={c}
                className="text-muted-foreground pt-1 font-medium whitespace-nowrap"
              >
                {c}
              </th>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/* ── PageHeader: consistent title block for every workspace page ── */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  icon,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  /** Small icon shown before the eyebrow. */
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-primary mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
            {icon}
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && (
          <p className="text-muted-foreground mt-1 max-w-3xl text-sm">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

/* ── TableCard: edge-to-edge surface wrapper for a DataTable ── */
export function TableCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-card border-border bg-card shadow-card overflow-hidden border",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ── DataTable: premium, consistent table (header + divided hover rows) ── */
export type Column<T> = {
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  align?: "left" | "right" | "center";
  /** Extra classes for the <td>. */
  className?: string;
  /** Extra classes for the <th> (e.g. a fixed width). */
  headClassName?: string;
};

const alignClass = (a?: "left" | "right" | "center") =>
  a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left";

export function DataTable<T>({
  columns,
  rows,
  getKey,
  onRowClick,
  empty,
  className,
}: {
  columns: Column<T>[];
  rows: T[];
  getKey: (row: T, i: number) => string;
  onRowClick?: (row: T) => void;
  empty?: React.ReactNode;
  className?: string;
}) {
  if (rows.length === 0 && empty) {
    return (
      <div className="text-muted-foreground px-4 py-12 text-center text-sm">
        {empty}
      </div>
    );
  }
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-border bg-surface-muted/60 border-b">
            {columns.map((c, i) => (
              <th
                key={i}
                className={cn(
                  "text-text-tertiary px-3 py-2.5 text-[11px] font-semibold tracking-wide uppercase",
                  alignClass(c.align),
                  c.headClassName,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-border divide-y">
          {rows.map((row, ri) => (
            <tr
              key={getKey(row, ri)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                "transition",
                onRowClick && "hover:bg-surface-muted cursor-pointer",
              )}
            >
              {columns.map((c, ci) => (
                <td
                  key={ci}
                  className={cn(
                    "px-3 py-3 align-middle",
                    alignClass(c.align),
                    c.className,
                  )}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── FilterBar + FilterChip: Vanta-style filter row above tables ── */
export function FilterBar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-center gap-2", className)}>
      {children}
    </div>
  );
}

export function FilterChip({
  children,
  active,
  className,
  ...props
}: {
  children: React.ReactNode;
  active?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "rounded-btn inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-medium transition",
        active
          ? "border-primary bg-accent text-accent-foreground"
          : "border-border text-muted-foreground hover:bg-surface-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}
