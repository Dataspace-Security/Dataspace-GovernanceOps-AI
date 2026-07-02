// Pure ISO risk heat-map lib (no DB/auth imports). Buckets risks onto the
// 5×5 likelihood × impact matrix (ISO 27005) for both inherent and residual
// positions, and measures band movement after treatment (clause 6.1.3 / 8.3).
import { riskScore, riskBand, residualScore, type RiskBand } from "./risk";

/** Both axes run 1..5. */
export const RISK_AXIS = [1, 2, 3, 4, 5] as const;

/** The shared HeatMap primitive has 3 risk tones; critical shares high/danger. */
export type HeatTone = "low" | "med" | "high";
export function bandTone(band: RiskBand): HeatTone {
  if (band === "low") return "low";
  if (band === "medium") return "med";
  return "high"; // high + critical both render danger
}

export type HeatInput = {
  likelihood: number;
  impact: number;
  residualLikelihood?: number | null;
  residualImpact?: number | null;
  status?: string; // open | treated | accepted | closed
};

export type HeatCellData = {
  likelihood: number;
  impact: number;
  score: number;
  band: RiskBand;
  count: number;
};

export type HeatGrid = {
  /** All 25 cells, ordered impact 5→1 (rows) then likelihood 1→5 (cols). */
  cells: HeatCellData[];
  /** Risks actually placed on the grid. */
  placed: number;
  /** Band distribution of placed risks. */
  byBand: Record<RiskBand, number>;
  /** Populated cell with the highest count (null when nothing is placed). */
  peak: HeatCellData | null;
};

const emptyByBand = (): Record<RiskBand, number> => ({
  low: 0,
  medium: 0,
  high: 0,
  critical: 0,
});

const clamp5 = (n: number) => Math.max(1, Math.min(5, Math.round(n)));

function buildGrid(coords: { likelihood: number; impact: number }[]): HeatGrid {
  const counts = new Map<string, number>();
  for (const c of coords) {
    const key = `${clamp5(c.likelihood)}x${clamp5(c.impact)}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const cells: HeatCellData[] = [];
  const byBand = emptyByBand();
  let peak: HeatCellData | null = null;
  // Rows top→bottom: impact 5 (worst) at the top, matching how a risk matrix reads.
  for (let ri = RISK_AXIS.length - 1; ri >= 0; ri--) {
    const impact = RISK_AXIS[ri];
    for (const likelihood of RISK_AXIS) {
      const score = riskScore(likelihood, impact);
      const band = riskBand(score);
      const count = counts.get(`${likelihood}x${impact}`) ?? 0;
      const cell: HeatCellData = { likelihood, impact, score, band, count };
      cells.push(cell);
      if (count > 0) {
        byBand[band] += count;
        if (!peak || count > peak.count) peak = cell;
      }
    }
  }
  return { cells, placed: coords.length, byBand, peak };
}

/** Heat maps show live risk only — closed risks are excluded. */
function isActive(r: HeatInput): boolean {
  return (r.status ?? "open") !== "closed";
}

const BAND_RANK: Record<RiskBand, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

export type RiskHeatMap = {
  inherent: HeatGrid;
  /** Residual grid includes only risks with both residual values recorded. */
  residual: HeatGrid;
  /** Active risks lacking a recorded residual position. */
  residualMissing: number;
  /** Band movement inherent→residual for risks with a residual recorded. */
  movement: { improved: number; unchanged: number; worsened: number };
};

export function riskHeatMap(risks: HeatInput[]): RiskHeatMap {
  const active = risks.filter(isActive);
  const inherent = buildGrid(
    active.map((r) => ({ likelihood: r.likelihood, impact: r.impact })),
  );
  const withResidual = active.filter(
    (r) => r.residualLikelihood != null && r.residualImpact != null,
  );
  const residual = buildGrid(
    withResidual.map((r) => ({
      likelihood: r.residualLikelihood as number,
      impact: r.residualImpact as number,
    })),
  );
  let improved = 0;
  let unchanged = 0;
  let worsened = 0;
  for (const r of withResidual) {
    const inB = riskBand(riskScore(r.likelihood, r.impact));
    const reScore = residualScore(r.residualLikelihood, r.residualImpact);
    if (reScore == null) continue;
    const d = BAND_RANK[riskBand(reScore)] - BAND_RANK[inB];
    if (d < 0) improved++;
    else if (d > 0) worsened++;
    else unchanged++;
  }
  return {
    inherent,
    residual,
    residualMissing: active.length - withResidual.length,
    movement: { improved, unchanged, worsened },
  };
}
