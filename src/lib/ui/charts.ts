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

/** Degrees of arc for a gauge given a 0..100 percentage (max 360). */
export function gaugeDegrees(pct: number, maxDeg = 360): number {
  const c = Math.min(100, Math.max(0, pct));
  return (c / 100) * maxDeg;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
