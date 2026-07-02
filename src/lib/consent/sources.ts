/**
 * Consent Source Analytics (EN-8). Breaks consent capture down by collection
 * channel (POS, mobile app, website, loyalty, …) with grant rate per source —
 * the view auditors ask for ("where and how was consent obtained?"). Pure.
 */

export type SourceRow = {
  source: string;
  total: number;
  granted: number;
  rate: number; // 0..100 grant rate
};

export function sourceBreakdown(
  entries: { source: string; granted: boolean }[],
): SourceRow[] {
  const map = new Map<string, { total: number; granted: number }>();
  for (const e of entries) {
    const key = e.source || "unknown";
    const agg = map.get(key) ?? { total: 0, granted: 0 };
    agg.total += 1;
    if (e.granted) agg.granted += 1;
    map.set(key, agg);
  }
  return [...map.entries()]
    .map(([source, a]) => ({
      source,
      total: a.total,
      granted: a.granted,
      rate: a.total > 0 ? Math.round((100 * a.granted) / a.total) : 0,
    }))
    .sort((x, y) => y.total - x.total);
}
