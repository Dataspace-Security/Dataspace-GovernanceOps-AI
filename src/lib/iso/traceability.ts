import { ISO_27001_ANNEX_A, ISO_THEME, type IsoTheme } from "@/lib/iso/catalog";
import { riskScore, riskBand, type RiskBand } from "@/lib/iso/risk";

/**
 * Pure two-way risk ⇄ Annex A control traceability (ISO clause 6.1.3): the SoA's
 * included controls should be justified by risk, and every risk being treated by
 * modification needs at least one control. Surfaces both gaps:
 *  - applicable controls with NO mapped risk (inclusion not risk-justified)
 *  - open mitigate-risks with NO control mapped (treatment gap)
 * The risk-side numbers mirror riskRollup so the figures agree across screens.
 * No prisma/next imports → unit-testable + client-importable.
 */

export type RawTraceRisk = {
  id: string;
  title: string;
  likelihood: number;
  impact: number;
  treatment: string;
  status: string;
  controlCodes: string[];
};

export type RawTraceSoa = { controlCode: string; applicable: boolean };

export type TraceControl = {
  code: string;
  title: string;
  theme: IsoTheme;
  themeLabel: string;
  /** Distinct risks in the register that map to this control. */
  riskCount: number;
};

export type TraceUntreatedRisk = {
  id: string;
  title: string;
  score: number;
  band: RiskBand;
  treatment: string;
  status: string;
};

export type RiskControlTraceability = {
  kpis: {
    applicableControls: number;
    /** Applicable controls with ≥1 mapped risk. */
    controlsWithRisk: number;
    /** controlsWithRisk / applicableControls (0..100). */
    controlRiskCoveragePct: number;
    /** Open (open|treated) risks whose treatment is "mitigate". */
    openMitigateRisks: number;
    mitigateRisksWithControls: number;
    /** Open mitigate-risks with no control mapped (== riskRollup.untreated). */
    untreatedRisks: number;
    /** % of open mitigate-risks that have controls (== riskRollup.coveragePct). */
    riskTreatmentCoveragePct: number;
  };
  /** Applicable controls with no mapped risk, sorted by code. */
  controlsWithoutRisk: TraceControl[];
  /** Open mitigate-risks with no control mapped, worst score first. */
  untreatedRisks: TraceUntreatedRisk[];
};

const isOpenStatus = (status: string) =>
  status === "open" || status === "treated";

export function buildRiskControlTraceability(
  risks: RawTraceRisk[],
  soa: RawTraceSoa[],
): RiskControlTraceability {
  const soaByCode = new Map(soa.map((s) => [s.controlCode, s]));
  const applicableOf = (code: string) =>
    soaByCode.get(code)?.applicable ?? true;

  // Count distinct risks mapping to each control code.
  const riskCountByCode = new Map<string, number>();
  for (const r of risks) {
    for (const code of new Set(r.controlCodes)) {
      riskCountByCode.set(code, (riskCountByCode.get(code) ?? 0) + 1);
    }
  }

  const applicable = ISO_27001_ANNEX_A.filter((c) => applicableOf(c.code));
  const applicableControls = applicable.length;

  const controlsWithoutRisk: TraceControl[] = applicable
    .filter((c) => (riskCountByCode.get(c.code) ?? 0) === 0)
    .map((c) => ({
      code: c.code,
      title: c.title,
      theme: c.theme,
      themeLabel: ISO_THEME[c.theme].label,
      riskCount: 0,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const controlsWithRisk = applicableControls - controlsWithoutRisk.length;
  const controlRiskCoveragePct =
    applicableControls === 0
      ? 0
      : Math.round((controlsWithRisk / applicableControls) * 100);

  // Risk side — mirror riskRollup's definitions exactly.
  let openMitigateRisks = 0;
  let mitigateRisksWithControls = 0;
  const untreated: TraceUntreatedRisk[] = [];
  for (const r of risks) {
    if (!(isOpenStatus(r.status) && r.treatment === "mitigate")) continue;
    openMitigateRisks++;
    if (r.controlCodes.length > 0) {
      mitigateRisksWithControls++;
    } else {
      const score = riskScore(r.likelihood, r.impact);
      untreated.push({
        id: r.id,
        title: r.title,
        score,
        band: riskBand(score),
        treatment: r.treatment,
        status: r.status,
      });
    }
  }
  untreated.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

  const riskTreatmentCoveragePct =
    openMitigateRisks === 0
      ? 100
      : Math.round((mitigateRisksWithControls / openMitigateRisks) * 100);

  return {
    kpis: {
      applicableControls,
      controlsWithRisk,
      controlRiskCoveragePct,
      openMitigateRisks,
      mitigateRisksWithControls,
      untreatedRisks: untreated.length,
      riskTreatmentCoveragePct,
    },
    controlsWithoutRisk,
    untreatedRisks: untreated,
  };
}
