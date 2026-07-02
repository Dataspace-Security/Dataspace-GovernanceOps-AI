/**
 * Pure ISO/IEC 27001 clause 9.1 monitoring, measurement, analysis & evaluation
 * logic — the programme of measures an org tracks to evaluate information
 * security performance and ISMS effectiveness. Each measure has a cadence (how
 * often it is measured); a result recorded later than one cadence ago is
 * overdue. The rollup feeds the dashboard, the Stage 2 gate and the audit pack.
 * No prisma/next imports → unit-testable.
 */

import type { CalendarItem, IsoObligationStatus } from "@/lib/iso/obligations";

export const ISO_MEASURE_CADENCES = [
  "continuous",
  "weekly",
  "monthly",
  "quarterly",
  "annual",
] as const;
export type IsoMeasureCadence = (typeof ISO_MEASURE_CADENCES)[number];

export const ISO_MEASURE_STATUSES = ["active", "retired"] as const;
export type IsoMeasureStatus = (typeof ISO_MEASURE_STATUSES)[number];

const isActiveMeasure = (status: string) => status === "active";

/**
 * Days in one measurement cadence. "continuous" has no discrete due date
 * (it is measured on an ongoing basis) → null.
 */
export function cadenceDays(cadence: string): number | null {
  switch (cadence) {
    case "weekly":
      return 7;
    case "monthly":
      return 30;
    case "quarterly":
      return 91;
    case "annual":
      return 365;
    case "continuous":
    default:
      return null;
  }
}

export type MeasurementFreshness = "current" | "overdue" | "never";

/**
 * Whether the latest result is still within its cadence. "never" when no result
 * has been recorded; a continuous measure with a result is always current; a
 * periodic measure is overdue once `cadenceDays` has elapsed since the last
 * measurement.
 */
export function measurementFreshness(
  lastMeasuredAt: Date | null,
  cadence: string,
  now: Date,
): MeasurementFreshness {
  if (!lastMeasuredAt) return "never";
  const days = cadenceDays(cadence);
  if (days == null) return "current";
  const nextDue = lastMeasuredAt.getTime() + days * 24 * 60 * 60 * 1000;
  return now.getTime() > nextDue ? "overdue" : "current";
}

export type MeasureLite = {
  status: string;
  method: string | null;
  lastResult: string | null;
  lastMeasuredAt: Date | null;
  cadence: string;
};

export type MonitoringRollup = {
  total: number;
  /** Active measures (the programme currently in operation). */
  active: number;
  /** Active measures with a measurement method documented (9.1 b). */
  withMethod: number;
  /** Active measures that have at least one recorded result. */
  withResult: number;
  /** Active measures whose latest result is older than one cadence. */
  overdue: number;
  /** Active measures never measured yet. */
  never: number;
  /** % of active measures with a current (in-cadence) result. */
  currentPct: number;
  /** At least one active measure has a recorded result (Stage 2 gate). */
  performed: boolean;
};

export function monitoringRollup(
  measures: MeasureLite[],
  now: Date = new Date(),
): MonitoringRollup {
  let active = 0;
  let withMethod = 0;
  let withResult = 0;
  let overdue = 0;
  let never = 0;
  let current = 0;
  for (const m of measures) {
    if (!isActiveMeasure(m.status)) continue;
    active++;
    if ((m.method ?? "").trim()) withMethod++;
    const hasResult = !!(m.lastResult ?? "").trim();
    if (hasResult) withResult++;
    const f = measurementFreshness(m.lastMeasuredAt, m.cadence, now);
    if (f === "never") never++;
    else if (f === "overdue") overdue++;
    else current++;
  }
  return {
    total: measures.length,
    active,
    withMethod,
    withResult,
    overdue,
    never,
    currentPct: active === 0 ? 0 : Math.round((current / active) * 100),
    performed: withResult > 0,
  };
}

/**
 * Parse the leading numeric value out of a free-text result so a series of
 * recorded results can be charted. Tolerates units, %, currency and thousands
 * separators ("1.8%", "$1,200", ">= 99.9") → 1.8 / 1200 / 99.9. Returns null
 * when no number can be found (e.g. "pass").
 */
export function parseMeasureValue(value: string | null): number | null {
  if (!value) return null;
  const m = /-?\d[\d,]*\.?\d*/.exec(value);
  if (!m) return null;
  const n = Number(m[0].replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

export type MeasurementTrend = {
  /** Numeric series in chronological order (oldest → newest). */
  values: number[];
  /** Total readings recorded (including non-numeric ones). */
  count: number;
  /** newest − oldest of the numeric series, or null when < 2 numeric points. */
  delta: number | null;
  /** Direction of the numeric series. */
  direction: "up" | "down" | "flat" | "none";
};

/**
 * Build an effectiveness trend from a measure's reading history. Readings are
 * given oldest → newest; only the numeric ones feed the sparkline series, but
 * `count` reflects every recorded reading. Pure — no charting, just the data.
 */
export function measurementTrend(
  readings: { value: string | null }[],
): MeasurementTrend {
  const values: number[] = [];
  for (const r of readings) {
    const n = parseMeasureValue(r.value);
    if (n !== null) values.push(n);
  }
  let delta: number | null = null;
  let direction: MeasurementTrend["direction"] = "none";
  if (values.length >= 2) {
    delta = values[values.length - 1] - values[0];
    direction = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  }
  return { values, count: readings.length, delta, direction };
}

/**
 * Forward-looking ISMS-calendar entries: for each active periodic measure that
 * has been measured at least once, the next measurement date (last + cadence).
 * Overdue when past, due within `soonWindowDays`, otherwise upcoming. Continuous
 * measures and never-measured ones have no scheduled date and are skipped.
 */
export function measureReviewItems(
  measures: {
    id: string;
    name: string;
    monitorRole: string | null;
    status: string;
    cadence: string;
    lastMeasuredAt: Date | null;
  }[],
  now: Date,
  soonWindowDays = 14,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  const soonMs = soonWindowDays * 24 * 60 * 60 * 1000;
  for (const m of measures) {
    if (!isActiveMeasure(m.status) || !m.lastMeasuredAt) continue;
    const days = cadenceDays(m.cadence);
    if (days == null) continue; // continuous → nothing to schedule
    const nextDue = new Date(
      m.lastMeasuredAt.getTime() + days * 24 * 60 * 60 * 1000,
    );
    const delta = nextDue.getTime() - now.getTime();
    const status: IsoObligationStatus =
      delta < 0 ? "overdue" : delta <= soonMs ? "due" : "upcoming";
    items.push({
      id: `mea-${m.id}`,
      type: "measurement_due",
      title: `Measurement due: ${m.name}`,
      ownerRole: m.monitorRole,
      dueDate: nextDue,
      status,
    });
  }
  return items;
}
