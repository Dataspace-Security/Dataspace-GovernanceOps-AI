/**
 * Pure helpers for the Apple-clean UI primitives (S22). No DOM — unit-tested.
 */

/** Ease-out cubic, for count-up + bar/gauge fills. Clamps t to [0,1]. */
export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - c, 3);
}

/** Interpolated count-up value at progress p (0..1) toward target. */
export function countUpValue(target: number, p: number): number {
  return Math.round(easeOutCubic(p) * target);
}

/**
 * Build an SVG polyline `points` string for a sparkline.
 * Values are normalised to the [0..1] range across min..max and mapped into
 * a `width × height` box (y inverted so higher = up). Flat series sit centred.
 */
export function sparklinePoints(
  values: number[],
  width = 100,
  height = 20,
  pad = 2,
): string {
  if (values.length === 0) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  const stepX = values.length > 1 ? innerW / (values.length - 1) : 0;
  return values
    .map((v, i) => {
      const x = pad + i * stepX;
      const norm = max === min ? 0.5 : (v - min) / span;
      const y = pad + (1 - norm) * innerH;
      return `${round(x)},${round(y)}`;
    })
    .join(" ");
}

/**
 * Build line + filled-area SVG path strings for a readiness trend chart.
 * Y-axis is fixed to [yMin, yMax] (default 0..100) so a 40% score sits mid-chart.
 */
export function areaChartPaths(
  values: number[],
  width = 320,
  height = 140,
  pad = { top: 12, right: 8, bottom: 8, left: 8 },
  yMin = 0,
  yMax = 100,
): { line: string; area: string } {
  if (values.length === 0) return { line: "", area: "" };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const span = yMax - yMin || 1;
  const stepX = values.length > 1 ? innerW / (values.length - 1) : 0;
  const pts = values.map((v, i) => {
    const x = pad.left + i * stepX;
    const clamped = Math.min(yMax, Math.max(yMin, v));
    const y = pad.top + (1 - (clamped - yMin) / span) * innerH;
    return { x: round(x), y: round(y) };
  });
  const line = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`)
    .join(" ");
  const baseY = pad.top + innerH;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const area = `${line} L${last.x} ${baseY} L${first.x} ${baseY} Z`;
  return { line, area };
}

export type DonutSegment = { value: number; color: string };

/** SVG arc paths for a donut/ring chart. Returns empty when total is 0. */
export function donutSegments(
  segments: DonutSegment[],
  cx: number,
  cy: number,
  radius: number,
  thickness: number,
): { d: string; color: string; value: number }[] {
  const total = segments.reduce((s, seg) => s + Math.max(0, seg.value), 0);
  if (total <= 0) return [];
  const rOut = radius;
  const rIn = Math.max(0, radius - thickness);
  let angle = -Math.PI / 2; // start at 12 o'clock
  const out: { d: string; color: string; value: number }[] = [];
  for (const seg of segments) {
    const v = Math.max(0, seg.value);
    if (v === 0) continue;
    const sweep = (v / total) * Math.PI * 2;
    // Full circle as a single path needs a tiny split to render in SVG.
    const end = angle + Math.min(sweep, Math.PI * 2 - 1e-6);
    const large = sweep > Math.PI ? 1 : 0;
    const x0 = cx + rOut * Math.cos(angle);
    const y0 = cy + rOut * Math.sin(angle);
    const x1 = cx + rOut * Math.cos(end);
    const y1 = cy + rOut * Math.sin(end);
    const x2 = cx + rIn * Math.cos(end);
    const y2 = cy + rIn * Math.sin(end);
    const x3 = cx + rIn * Math.cos(angle);
    const y3 = cy + rIn * Math.sin(angle);
    const d = [
      `M${round(x0)} ${round(y0)}`,
      `A${rOut} ${rOut} 0 ${large} 1 ${round(x1)} ${round(y1)}`,
      `L${round(x2)} ${round(y2)}`,
      `A${rIn} ${rIn} 0 ${large} 0 ${round(x3)} ${round(y3)}`,
      "Z",
    ].join(" ");
    out.push({ d, color: seg.color, value: v });
    angle = end;
  }
  return out;
}

/** Degrees of arc for a gauge given a 0..100 percentage (max 360). */
export function gaugeDegrees(pct: number, maxDeg = 360): number {
  const c = Math.min(100, Math.max(0, pct));
  return (c / 100) * maxDeg;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
