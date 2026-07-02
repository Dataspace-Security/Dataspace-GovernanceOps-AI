// Pure ISO Certification Readiness Forecast — projects calendar days to
// Stage 1, Stage 2 and Certification from remaining work × an analyst velocity.
// Empty-state (no assessment/SoA yet) returns the 45/90/120-day defaults.

export type ForecastInput = {
  /** Annex A applicable controls not yet implemented. */
  controlGaps: number;
  /** ISMS clause requirements not yet conformant. */
  clauseGaps: number;
  /** Applicable controls still missing a SoA justification. */
  soaGaps: number;
  /** Whether any program data exists yet (assessment or SoA started). */
  hasData: boolean;
};

export type Forecast = {
  stage1Days: number;
  stage2Days: number;
  certDays: number;
  /** True when returning the empty-state defaults (no data to forecast from). */
  isDefault: boolean;
};

// Empty-state seed shown before any work has started.
export const FORECAST_DEFAULTS = { stage1: 45, stage2: 90, cert: 120 } as const;

// Heuristic effort + the certification-audit lead time after Stage 2 readiness.
const DAYS_PER_DOC_ITEM = 0.6; // clause / SoA documentation item
const DAYS_PER_CONTROL = 1.2; // implementing an Annex A control
const CERT_LEAD_DAYS = 30; // Stage 2 audit → certificate decision

export function certificationForecast(input: ForecastInput): Forecast {
  if (!input.hasData) {
    return {
      stage1Days: FORECAST_DEFAULTS.stage1,
      stage2Days: FORECAST_DEFAULTS.stage2,
      certDays: FORECAST_DEFAULTS.cert,
      isDefault: true,
    };
  }
  // Stage 1 = documentation ready (clauses + SoA), min 14 days.
  const stage1Days = Math.max(
    14,
    Math.round((input.clauseGaps + input.soaGaps) * DAYS_PER_DOC_ITEM),
  );
  // Stage 2 = Stage 1 + implementing the remaining controls.
  const stage2Days =
    stage1Days + Math.round(input.controlGaps * DAYS_PER_CONTROL);
  // Certification = Stage 2 + the audit/decision lead time.
  const certDays = stage2Days + CERT_LEAD_DAYS;
  return { stage1Days, stage2Days, certDays, isDefault: false };
}
