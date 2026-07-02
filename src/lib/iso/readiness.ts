// Pure ISO Certification Readiness lib — combines clause conformance, Annex A
// implementation and SoA completeness into Stage 1 / Stage 2 readiness bands.

export type ReadinessBand =
  | "not_ready"
  | "developing"
  | "nearly_ready"
  | "ready";

/** Human labels for the readiness bands (shared by the dashboard + report). */
export const BAND_LABEL: Record<ReadinessBand, string> = {
  not_ready: "Not ready",
  developing: "Developing",
  nearly_ready: "Nearly ready",
  ready: "Ready",
};

export type ReadinessInput = {
  /** % of ISMS clauses 4–10 conformant (0..100). */
  clausePct: number;
  /** % of applicable Annex A controls implemented (0..100). */
  annexPct: number;
  /** % SoA completeness — applicable controls with a justification (0..100). */
  soaPct: number;
};

export type Readiness = {
  /** Weighted overall readiness (0..100). */
  overall: number;
  /** Stage 1 = documentation/readiness review: SoA + clause docs in place. */
  stage1: { ready: boolean; pct: number };
  /** Stage 2 = certification audit: controls operating effectively. */
  stage2: { ready: boolean; pct: number };
  band: ReadinessBand;
};

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** Stage 1 readiness ≈ documentation maturity (SoA-heavy + clause docs). */
export function stage1Pct(input: ReadinessInput): number {
  return clamp(input.soaPct * 0.6 + input.clausePct * 0.4);
}

/** Stage 2 readiness ≈ controls operating + a passable Stage 1 foundation. */
export function stage2Pct(input: ReadinessInput): number {
  return clamp(input.annexPct * 0.6 + stage1Pct(input) * 0.4);
}

function band(overall: number): ReadinessBand {
  if (overall >= 85) return "ready";
  if (overall >= 65) return "nearly_ready";
  if (overall >= 40) return "developing";
  return "not_ready";
}

export function certificationReadiness(input: ReadinessInput): Readiness {
  const s1 = stage1Pct(input);
  const s2 = stage2Pct(input);
  // Overall weights the three pillars; clause + SoA gate Stage 1, Annex gates 2.
  const overall = clamp(
    input.annexPct * 0.45 + input.clausePct * 0.3 + input.soaPct * 0.25,
  );
  return {
    overall,
    stage1: { ready: s1 >= 75, pct: s1 },
    stage2: { ready: s2 >= 80 && s1 >= 75, pct: s2 },
    band: band(overall),
  };
}
