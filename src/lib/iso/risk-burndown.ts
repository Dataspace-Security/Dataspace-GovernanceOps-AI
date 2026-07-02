// Pure ISO risk-treatment burndown lib (no DB/auth imports). Captures the
// risk register's posture at a point in time and turns a series of those
// snapshots into a trend — the auditor-meaningful "serious risk is reducing
// over time" view (clause 6.1.3 / 8.3). Band counts cover ACTIVE risks (closed
// risks drop out — that is the burndown), reusing the same rollups as the page.
import { riskRollup, riskAcceptanceRollup } from "./risk";
import { riskHeatMap, type HeatInput } from "./risk-heatmap";

export type BurndownRiskInput = HeatInput & {
  treatment: string;
  controlCodes: string[];
  acceptedBy?: string | null;
};

export type RiskSnapshotMetrics = {
  openTotal: number;
  untreated: number;
  low: number;
  medium: number;
  high: number;
  critical: number;
  residualRecorded: number;
  residualAccepted: number;
};

/** Compute the posture metrics to persist from the current risk register. */
export function snapshotFromRisks(
  risks: BurndownRiskInput[],
): RiskSnapshotMetrics {
  // Normalise optional fields so the shared rollups (which require them) and
  // the heat map all see a consistent shape.
  const n = risks.map((r) => ({
    likelihood: r.likelihood,
    impact: r.impact,
    treatment: r.treatment,
    status: r.status ?? "open",
    controlCodes: r.controlCodes,
    residualLikelihood: r.residualLikelihood ?? null,
    residualImpact: r.residualImpact ?? null,
    acceptedBy: r.acceptedBy ?? null,
  }));
  const rollup = riskRollup(n);
  const acc = riskAcceptanceRollup(n);
  const band = riskHeatMap(n).inherent.byBand;
  return {
    openTotal: rollup.open,
    untreated: rollup.untreated,
    low: band.low,
    medium: band.medium,
    high: band.high,
    critical: band.critical,
    residualRecorded: acc.residualRecorded,
    residualAccepted: acc.accepted,
  };
}

export type StoredSnapshot = RiskSnapshotMetrics & { capturedAt: string };

export type BurndownPoint = {
  date: string;
  openTotal: number;
  /** High + critical active risks — the headline the burndown targets to zero. */
  elevated: number;
  untreated: number;
  residualAccepted: number;
};

export type BurndownDirection = "down" | "up" | "flat" | "none";

export type BurndownSeries = {
  points: BurndownPoint[];
  count: number;
  latest: BurndownPoint | null;
  first: BurndownPoint | null;
  /** latest.elevated − first.elevated (negative = improving). */
  elevatedDelta: number;
  direction: BurndownDirection;
  /** True once there are no elevated active risks. */
  atTarget: boolean;
};

const elevatedOf = (s: StoredSnapshot) => s.high + s.critical;

/** Turn stored snapshots (any order) into an ascending trend + headline delta. */
export function burndownSeries(snapshots: StoredSnapshot[]): BurndownSeries {
  const sorted = [...snapshots].sort((a, b) =>
    a.capturedAt < b.capturedAt ? -1 : a.capturedAt > b.capturedAt ? 1 : 0,
  );
  const points: BurndownPoint[] = sorted.map((s) => ({
    date: s.capturedAt.slice(0, 10),
    openTotal: s.openTotal,
    elevated: elevatedOf(s),
    untreated: s.untreated,
    residualAccepted: s.residualAccepted,
  }));
  const first = points[0] ?? null;
  const latest = points[points.length - 1] ?? null;
  const elevatedDelta = first && latest ? latest.elevated - first.elevated : 0;
  let direction: BurndownDirection = "none";
  if (points.length >= 2) {
    direction = elevatedDelta < 0 ? "down" : elevatedDelta > 0 ? "up" : "flat";
  } else if (points.length === 1) {
    direction = "flat";
  }
  return {
    points,
    count: points.length,
    latest,
    first,
    elevatedDelta,
    direction,
    atTarget: latest ? latest.elevated === 0 : false,
  };
}
