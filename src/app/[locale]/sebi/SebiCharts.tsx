import type { ReactNode } from "react";

/**
 * Hand-rolled SVG analytics for the SEBI CSCRF workspace (no chart library,
 * same approach as StatTrend/HeatMap). All components are server-renderable.
 */

const FN_COLORS = {
  implemented: "var(--success)",
  partial: "var(--warning)",
  open: "var(--danger)",
  na: "var(--border-strong)",
} as const;

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)] as const;
}

/** Arc path between two angles (degrees, SVG angle space). */
function arcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
) {
  const [sx, sy] = polar(cx, cy, r, startDeg);
  const [ex, ey] = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

/* ── CCI gauge: half-donut with Table-24 band thresholds ── */
export function CciGauge({
  value,
  bandLabel,
}: {
  value: number | null;
  bandLabel: string | null;
}) {
  const W = 300;
  const H = 175;
  const cx = W / 2;
  const cy = 150;
  const R = 118;
  const v = value === null ? 0 : Math.max(0, Math.min(100, value));
  // 180° sweep: 0 → -180° start (left), value angle = -180 + v*1.8
  const angle = (p: number) => -180 + p * 1.8;
  const tone =
    value === null
      ? "var(--border-strong)"
      : v >= 71
        ? "var(--success)"
        : v >= 51
          ? "var(--warning)"
          : "var(--danger)";
  // Track segments at the SEBI CCI band boundaries (51 / 71 / 91).
  const segments: Array<[number, number, string, number]> = [
    [0, 51, "var(--danger)", 0.18],
    [51, 71, "var(--warning)", 0.18],
    [71, 91, "var(--success)", 0.16],
    [91, 100, "var(--success)", 0.32],
  ];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={
        value === null ? "CCI not available" : `CCI ${v} — ${bandLabel}`
      }
    >
      {segments.map(([a, b, color, op]) => (
        <path
          key={a}
          d={arcPath(cx, cy, R, angle(a), angle(b))}
          fill="none"
          stroke={color}
          strokeOpacity={op}
          strokeWidth={17}
          strokeLinecap="butt"
        />
      ))}
      {value !== null && v > 0 && (
        <path
          d={arcPath(cx, cy, R, angle(0), angle(v))}
          fill="none"
          stroke={tone}
          strokeWidth={17}
          strokeLinecap="round"
        />
      )}
      {/* Threshold ticks + labels */}
      {[51, 71, 91].map((t) => {
        const [x1, y1] = polar(cx, cy, R - 14, angle(t));
        const [x2, y2] = polar(cx, cy, R + 14, angle(t));
        const [lx, ly] = polar(cx, cy, R + 26, angle(t));
        return (
          <g key={t}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="var(--border-strong)"
              strokeWidth={1.5}
            />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-text-tertiary text-[10px] font-semibold"
            >
              {t}
            </text>
          </g>
        );
      })}
      <text
        x={cx}
        y={cy - 34}
        textAnchor="middle"
        className="fill-foreground text-[44px] font-bold tracking-tight tabular-nums"
        style={{ fill: tone }}
      >
        {value === null ? "—" : v}
      </text>
      <text
        x={cx}
        y={cy - 8}
        textAnchor="middle"
        className="fill-muted-foreground text-[12px] font-medium"
      >
        {bandLabel ?? "Not yet scored"}
      </text>
    </svg>
  );
}

/* ── Function radar: readiness % across the 7 CSCRF functions ── */
export function FunctionRadar({
  axes,
}: {
  axes: { key: string; readiness: number; cci: number | null }[];
}) {
  const W = 320;
  const H = 250;
  const cx = W / 2;
  const cy = H / 2 + 6;
  const R = 88;
  const n = axes.length || 1;
  const angle = (i: number) => -90 + (i * 360) / n;
  const pt = (i: number, v: number) => polar(cx, cy, (R * v) / 100, angle(i));
  const ring = (v: number) =>
    axes
      .map((_, i) =>
        pt(i, v)
          .map((c) => c.toFixed(1))
          .join(","),
      )
      .join(" ");
  const series = (vals: number[]) =>
    vals
      .map((v, i) =>
        pt(i, v)
          .map((c) => c.toFixed(1))
          .join(","),
      )
      .join(" ");
  const hasCci = axes.some((a) => a.cci !== null);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={`Function readiness radar: ${axes
        .map((a) => `${a.key} ${a.readiness}%`)
        .join(", ")}`}
    >
      {[25, 50, 75, 100].map((v) => (
        <polygon
          key={v}
          points={ring(v)}
          fill="none"
          stroke="var(--border)"
          strokeWidth={1}
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 100);
        const [lx, ly] = polar(cx, cy, R + 18, angle(i));
        return (
          <g key={a.key}>
            <line
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="var(--border)"
              strokeWidth={1}
            />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-muted-foreground text-[11px] font-semibold"
            >
              {a.key}
            </text>
          </g>
        );
      })}
      {hasCci && (
        <polygon
          points={series(axes.map((a) => a.cci ?? 0))}
          fill="var(--warning)"
          fillOpacity={0.08}
          stroke="var(--warning)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      )}
      <polygon
        points={series(axes.map((a) => a.readiness))}
        fill="var(--primary)"
        fillOpacity={0.14}
        stroke="var(--primary)"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {axes.map((a, i) => {
        const [x, y] = pt(i, a.readiness);
        return <circle key={a.key} cx={x} cy={y} r={3} fill="var(--primary)" />;
      })}
    </svg>
  );
}

/* ── Status mix: per-function 100% stacked bars ── */
export function StatusMixBars({
  rows,
}: {
  rows: {
    key: string;
    label: string;
    implemented: number;
    partial: number;
    open: number;
    na: number;
  }[];
}) {
  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const total = r.implemented + r.partial + r.open + r.na || 1;
        const seg = (n: number) => `${(n / total) * 100}%`;
        return (
          <div key={r.key}>
            <div className="mb-1 flex items-baseline justify-between text-xs">
              <span className="font-semibold">{r.key}</span>
              <span className="text-muted-foreground">
                {r.implemented}/{total} implemented
              </span>
            </div>
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full"
              role="img"
              aria-label={`${r.label}: ${r.implemented} implemented, ${r.partial} partial, ${r.open} open, ${r.na} not applicable`}
              title={`${r.label} — implemented ${r.implemented} · partial ${r.partial} · open ${r.open}${r.na ? ` · N/A ${r.na}` : ""}`}
            >
              <span
                style={{
                  width: seg(r.implemented),
                  background: FN_COLORS.implemented,
                }}
              />
              <span
                style={{ width: seg(r.partial), background: FN_COLORS.partial }}
              />
              <span
                style={{ width: seg(r.open), background: FN_COLORS.open }}
              />
              <span style={{ width: seg(r.na), background: FN_COLORS.na }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ── Shared legend chip row ── */
export function ChartLegend({
  items,
}: {
  items: { color: string; label: ReactNode; dashed?: boolean }[];
}) {
  return (
    <div className="text-muted-foreground mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      {items.map((it, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={
              it.dashed
                ? { border: `1.5px dashed ${it.color}` }
                : { background: it.color }
            }
          />
          {it.label}
        </span>
      ))}
    </div>
  );
}
