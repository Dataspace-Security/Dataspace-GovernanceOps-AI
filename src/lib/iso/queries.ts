import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getPrimaryAssessmentId } from "@/lib/program/queries";
import { ISO_27001_CLAUSES, ISO_27001_ANNEX_A } from "@/lib/iso/catalog";
import { clauseConformance, clauseNumberFromCode } from "@/lib/iso/conformance";
import { soaSummary, evidenceCoverage, type SoaSummary } from "@/lib/iso/soa";
import { freshnessRollup } from "@/lib/iso/control-file";
import { buildEvidenceHub, type EvidenceHub } from "@/lib/iso/evidence-hub";
import {
  buildRiskControlTraceability,
  type RiskControlTraceability,
} from "@/lib/iso/traceability";
import { stage1Checklist, type Stage1Readiness } from "@/lib/iso/stage1";
import { stage2Checklist, type Stage2Readiness } from "@/lib/iso/stage2";
import {
  riskRollup,
  riskAcceptanceRollup,
  type RiskRollup,
} from "@/lib/iso/risk";
import { objectivesRollup, type ObjectivesRollup } from "@/lib/iso/objectives";
import { assetsRollup, type AssetsRollup } from "@/lib/iso/assets";
import { suppliersRollup, type SuppliersRollup } from "@/lib/iso/suppliers";
import { continuityRollup, type ContinuityRollup } from "@/lib/iso/continuity";
import { vulnRollup, type VulnRollup } from "@/lib/iso/vulnerability";
import {
  accessReviewRollup,
  type AccessReviewRollup,
} from "@/lib/iso/access-review";
import { monitoringRollup, type MonitoringRollup } from "@/lib/iso/monitoring";
import { competenceRollup, type CompetenceRollup } from "@/lib/iso/competence";
import {
  communicationRollup,
  type CommunicationRollup,
} from "@/lib/iso/communication";
import { awarenessRollup, type AwarenessRollup } from "@/lib/iso/awareness";
import { legalRollup, type LegalRollup } from "@/lib/iso/legal";
import { partiesRollup, type PartiesRollup } from "@/lib/iso/parties";
import { contextRollup, type ContextRollup } from "@/lib/iso/context";
import { rolesRollup, type RolesRollup } from "@/lib/iso/roles";
import {
  improvementRollup,
  type ImprovementRollup,
} from "@/lib/iso/improvement";
import { changeRollup, type ChangeRollup } from "@/lib/iso/changes";
import {
  documentedInfoChecklist,
  type DocumentedInfo,
} from "@/lib/iso/documented-info";
import { certificationReadiness, type Readiness } from "@/lib/iso/readiness";
import { certificationForecast, type Forecast } from "@/lib/iso/forecast";
import { isoRoadmap, nextMilestone, type Milestone } from "@/lib/iso/roadmap";

/**
 * Read-side assembly of the ISO workspace dashboard: SoA completeness, risk
 * coverage, clause conformance, Certification Readiness + Forecast and the
 * 9-milestone Roadmap — all derived through the pure libs. Org-scoped.
 */
export type IsoWorkspace = {
  scopeSet: boolean;
  soa: SoaSummary;
  risk: RiskRollup;
  clausePct: number;
  readiness: Readiness;
  forecast: Forecast;
  roadmap: Milestone[];
  nextStep: string | null;
  certStage: string;
  internalAuditDone: boolean;
  managementReviewDone: boolean;
  /** Open corrective actions across internal + external findings (clause 10). */
  openNonconformities: number;
  /** Whether a recurring ISMS obligation schedule has been set up. */
  obligationsConfigured: boolean;
  /** Evidence health over the applicable Annex A controls. */
  evidence: {
    coveragePct: number;
    withEvidence: number;
    applicable: number;
    stale: number;
    ownedControls: number;
  };
  /** Stage 1 (documentation) readiness checklist. */
  stage1: Stage1Readiness;
  /** Stage 2 (certification audit) readiness checklist. */
  stage2: Stage2Readiness;
  /** Information security objectives rollup (clause 6.2). */
  objectives: ObjectivesRollup;
  /** Asset inventory rollup (Annex A 5.9 / 5.12). */
  assets: AssetsRollup;
  /** Supplier security register rollup (Annex A 5.19–5.23). */
  suppliers: SuppliersRollup;
  /** Business continuity & ICT readiness rollup (Annex A 5.29 / 5.30). */
  continuity: ContinuityRollup;
  /** Vulnerability / patch / backup-test rollup (Annex A 8.8 / 8.13). */
  vulnerabilities: VulnRollup;
  /** Access-review campaign rollup (Annex A 5.18). */
  accessReviews: AccessReviewRollup;
  /** Monitoring & measurement rollup (clause 9.1). */
  monitoring: MonitoringRollup;
  /** Competence register rollup (clause 7.2). */
  competence: CompetenceRollup;
  /** Communication register rollup (clause 7.4). */
  communication: CommunicationRollup;
  /** Awareness programme rollup (clause 7.3). */
  awareness: AwarenessRollup;
  /** Legal & regulatory requirements rollup (Annex A 5.31). */
  legal: LegalRollup;
  /** Interested parties rollup (clause 4.2). */
  parties: PartiesRollup;
  /** Context & issues rollup (clause 4.1). */
  context: ContextRollup;
  /** Roles, responsibilities & authorities rollup (clause 5.3). */
  roles: RolesRollup;
  /** Continual improvement / OFI rollup (clause 10.1). */
  improvement: ImprovementRollup;
  /** ISMS change log rollup (clause 6.3). */
  changes: ChangeRollup;
  /** Documented-information index (clause 7.5). */
  documentedInfo: DocumentedInfo;
};

async function buildIsoWorkspace(orgId: string): Promise<IsoWorkspace> {
  const [
    profile,
    soaRows,
    risks,
    cert,
    closedAudits,
    reviews,
    assessmentId,
    openInternalNc,
    openExternalNc,
    obligationCount,
    evidenceRows,
    objectiveRows,
    measureRows,
    competenceRows,
    communicationRows,
    awarenessRows,
    assetRows,
    supplierRows,
    continuityRows,
    vulnRows,
    accessReviewRows,
    legalRows,
    partyRows,
    contextRows,
    roleRows,
    improvementRows,
    changeRows,
  ] = await Promise.all([
    prisma.isoProfile.findUnique({ where: { orgId }, select: { id: true } }),
    prisma.isoSoaEntry.findMany({
      where: { orgId },
      select: {
        controlCode: true,
        applicable: true,
        justification: true,
        status: true,
        owner: true,
      },
    }),
    prisma.isoRiskItem.findMany({
      where: { orgId },
      select: {
        likelihood: true,
        impact: true,
        treatment: true,
        controlCodes: true,
        status: true,
        residualLikelihood: true,
        residualImpact: true,
        acceptedBy: true,
      },
    }),
    prisma.isoCertification.findUnique({
      where: { orgId },
      select: { stage: true },
    }),
    prisma.isoAudit.count({ where: { orgId, status: "closed" } }),
    prisma.isoManagementReview.count({ where: { orgId } }),
    getPrimaryAssessmentId(orgId, "iso_27001"),
    prisma.isoAuditFinding.count({
      where: { audit: { orgId }, status: { notIn: ["verified", "closed"] } },
    }),
    prisma.auditFinding.count({
      where: { orgId, framework: "iso_27001", status: { not: "resolved" } },
    }),
    prisma.isoObligation.count({ where: { orgId } }),
    prisma.isoControlEvidence.findMany({
      where: { orgId },
      select: { controlCode: true, validUntil: true },
    }),
    prisma.isoObjective.findMany({
      where: { orgId },
      select: {
        status: true,
        metric: true,
        baseline: true,
        target: true,
        current: true,
        dueDate: true,
      },
    }),
    prisma.isoMeasure.findMany({
      where: { orgId },
      select: {
        status: true,
        method: true,
        lastResult: true,
        lastMeasuredAt: true,
        cadence: true,
      },
    }),
    prisma.isoCompetence.findMany({
      where: { orgId },
      select: { status: true, evidenceRef: true, nextReviewDate: true },
    }),
    prisma.isoCommunication.findMany({
      where: { orgId },
      select: {
        status: true,
        direction: true,
        cadence: true,
        lastCommunicatedAt: true,
      },
    }),
    prisma.isoAwarenessActivity.findMany({
      where: { orgId },
      select: {
        status: true,
        cadence: true,
        coversPolicy: true,
        coversContribution: true,
        coversImplications: true,
        audienceSize: true,
        completedCount: true,
        lastDeliveredAt: true,
      },
    }),
    prisma.isoAsset.findMany({
      where: { orgId },
      select: {
        assetType: true,
        classification: true,
        ownerRole: true,
        status: true,
      },
    }),
    prisma.isoSupplier.findMany({
      where: { orgId },
      select: {
        tier: true,
        dataAccess: true,
        agreementInPlace: true,
        lastReviewedAt: true,
        reviewCadence: true,
        status: true,
      },
    }),
    prisma.isoContinuityPlan.findMany({
      where: { orgId },
      select: {
        planType: true,
        criticality: true,
        rtoHours: true,
        lastTestedAt: true,
        testCadence: true,
        status: true,
      },
    }),
    prisma.isoVulnerability.findMany({
      where: { orgId },
      select: {
        category: true,
        severity: true,
        status: true,
        dueDate: true,
      },
    }),
    prisma.isoAccessReview.findMany({
      where: { orgId },
      select: {
        status: true,
        dueDate: true,
        entriesReviewed: true,
        accessRevoked: true,
      },
    }),
    prisma.isoLegalRequirement.findMany({
      where: { orgId },
      select: {
        requirementType: true,
        status: true,
        howAddressed: true,
        nextReviewDate: true,
      },
    }),
    prisma.isoInterestedParty.findMany({
      where: { orgId },
      select: {
        status: true,
        influence: true,
        howAddressed: true,
        nextReviewDate: true,
      },
    }),
    prisma.isoContextIssue.findMany({
      where: { orgId },
      select: {
        context: true,
        nature: true,
        status: true,
        implication: true,
        nextReviewDate: true,
      },
    }),
    prisma.isoRole.findMany({
      where: { orgId },
      select: {
        status: true,
        assignee: true,
        authority: true,
        ensuresConformance: true,
        reportsPerformance: true,
        nextReviewDate: true,
      },
    }),
    prisma.isoImprovement.findMany({
      where: { orgId },
      select: { status: true, priority: true, targetDate: true },
    }),
    prisma.isoChange.findMany({
      where: { orgId },
      select: { status: true, impact: true },
    }),
  ]);

  const now = new Date();
  const soa = soaSummary(soaRows);
  const risk = riskRollup(risks);
  const acceptance = riskAcceptanceRollup(risks);
  const objectives = objectivesRollup(objectiveRows);
  const assets = assetsRollup(assetRows);
  const suppliers = suppliersRollup(supplierRows, now);
  const continuity = continuityRollup(continuityRows, now);
  const vulnerabilities = vulnRollup(vulnRows, now);
  const accessReviews = accessReviewRollup(accessReviewRows, now);
  const monitoring = monitoringRollup(measureRows);
  const competence = competenceRollup(competenceRows);
  const communication = communicationRollup(communicationRows);
  const awareness = awarenessRollup(awarenessRows);
  const legal = legalRollup(legalRows, now);
  const parties = partiesRollup(partyRows, now);
  const context = contextRollup(contextRows, now);
  const roles = rolesRollup(roleRows, now);
  const improvement = improvementRollup(improvementRows, now);
  const changes = changeRollup(changeRows);

  // Evidence health over applicable Annex A controls.
  const soaByCode = new Map(soaRows.map((r) => [r.controlCode, r]));
  const applicableCodes = ISO_27001_ANNEX_A.filter(
    (c) => soaByCode.get(c.code)?.applicable ?? true,
  ).map((c) => c.code);
  const evCov = evidenceCoverage(
    applicableCodes,
    new Set(evidenceRows.map((e) => e.controlCode)),
  );
  const evidence = {
    coveragePct: evCov.pct,
    withEvidence: evCov.withEvidence,
    applicable: evCov.applicable,
    stale: freshnessRollup(evidenceRows, new Date()).stale,
    ownedControls: applicableCodes.filter((code) =>
      (soaByCode.get(code)?.owner ?? "").trim(),
    ).length,
  };

  // Clause conformance from the ISO assessment's clause items (ISO-CL.*),
  // via the shared pure rollup so the dashboard and /iso/assessment agree.
  let clausePct = 0;
  if (assessmentId) {
    const clauseItems = await prisma.assessmentItem.findMany({
      where: {
        assessmentId,
        control: { code: { startsWith: "ISO-CL." } },
      },
      select: {
        status: true,
        applicable: true,
        control: { select: { code: true } },
      },
    });
    if (clauseItems.length > 0) {
      clausePct = clauseConformance(
        clauseItems
          .map((i) => {
            const clause = clauseNumberFromCode(i.control.code);
            return clause === null
              ? null
              : { clause, status: i.status, applicable: i.applicable };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null),
      ).overallPct;
    }
  }

  const readiness = certificationReadiness({
    clausePct,
    annexPct: soa.implementedPct,
    soaPct: soa.completenessPct,
  });

  const hasData = soaRows.length > 0 || assessmentId !== null;
  const forecast = certificationForecast({
    controlGaps: soa.applicable - soa.implemented,
    clauseGaps:
      ISO_27001_CLAUSES.length -
      Math.round((clausePct / 100) * ISO_27001_CLAUSES.length),
    soaGaps: soa.applicable - soa.justified,
    hasData,
  });

  const certStage = cert?.stage ?? "preparation";
  const internalAuditDone = closedAudits > 0;
  const managementReviewDone = reviews > 0;

  const roadmap = isoRoadmap({
    scopeSet: !!profile,
    riskDone: risks.length > 0,
    soaComplete: soa.applicable > 0 && soa.completenessPct >= 100,
    controlsImplementedPct: soa.implementedPct,
    internalAuditDone,
    managementReviewDone,
    certStage,
  });

  const stage1 = stage1Checklist({
    scopeSet: !!profile,
    riskCount: risks.length,
    untreatedRisks: risk.untreated,
    soaApplicable: soa.applicable,
    soaCompletenessPct: soa.completenessPct,
    unjustifiedExclusions: soa.unjustifiedExclusions,
    clausePct,
    securityObjectivesSet: objectives.hasMeasurable,
    internalAuditDone,
    managementReviewDone,
  });

  const stage2 = stage2Checklist({
    stage1Ready: stage1.ready,
    stage1Passed: stage1.passed,
    stage1Total: stage1.total,
    implementedPct: soa.implementedPct,
    evidenceCoveragePct: evidence.coveragePct,
    staleEvidence: evidence.stale,
    ownedControls: evidence.ownedControls,
    applicableControls: evidence.applicable,
    openNonconformities: openInternalNc + openExternalNc,
    risksNeedingAcceptance: acceptance.needsAcceptance,
    monitoringPerformed: monitoring.performed,
  });

  const documentedInfo = documentedInfoChecklist({
    scopeSet: !!profile,
    riskCount: risks.length,
    soaAuthored: soaRows.length > 0,
    soaCompletenessPct: soa.completenessPct,
    objectivesSet: objectives.hasMeasurable,
    monitoringPerformed: monitoring.performed,
    internalAuditDone,
    managementReviewDone,
    evidenceWithEvidence: evidence.withEvidence,
    competenceEvidenceRetained: competence.hasEvidence,
  });

  return {
    scopeSet: !!profile,
    soa,
    risk,
    clausePct,
    readiness,
    forecast,
    roadmap,
    nextStep: nextMilestone(roadmap),
    certStage,
    internalAuditDone,
    managementReviewDone,
    openNonconformities: openInternalNc + openExternalNc,
    obligationsConfigured: obligationCount > 0,
    evidence,
    stage1,
    stage2,
    objectives,
    assets,
    suppliers,
    continuity,
    vulnerabilities,
    accessReviews,
    monitoring,
    competence,
    communication,
    awareness,
    legal,
    parties,
    context,
    roles,
    improvement,
    changes,
    documentedInfo,
  };
}

const cachedIsoWorkspace = cache(buildIsoWorkspace);

/**
 * Request-scoped read aggregator for the ISO workspace. Memoised with React
 * `cache()` so the ~15 parallel queries run ONCE per request even when several
 * callers ask within the same render/route — e.g. an audit-pack ZIP build hits
 * it via getIsoPackSummary + the Stage 1 + Stage 2 checklist CSVs (3× → 1×), and
 * the ISO report route via getIsoWorkspace + getIsoPackSummary (2× → 1×). The
 * cache is per-request and keyed by orgId, so it never leaks across requests or
 * tenants. Pure reads only — safe to memoise (no mutations within a request).
 *
 * Exposed as a plain exported function (rather than `export const = cache(...)`)
 * so Turbopack's RSC static-export analyzer reliably detects the named export;
 * every call forwards to the same cache()-wrapped instance, so the per-request,
 * orgId-keyed memoisation is fully preserved.
 */
export function getIsoWorkspace(orgId: string): Promise<IsoWorkspace> {
  return cachedIsoWorkspace(orgId);
}

/** Stage 1 (documentation) readiness checklist for the certification page. */
export async function getIsoStage1Readiness(
  orgId: string,
): Promise<Stage1Readiness> {
  return (await getIsoWorkspace(orgId)).stage1;
}

/** Stage 2 (certification audit) readiness checklist for the certification page. */
export async function getIsoStage2Readiness(
  orgId: string,
): Promise<Stage2Readiness> {
  return (await getIsoWorkspace(orgId)).stage2;
}

/**
 * Org-wide Evidence Hub: every IsoControlEvidence reference across all Annex A
 * controls, enriched (freshness, source, owner, applicability) + KPIs + facets
 * + the applicable-controls-without-evidence gap list. Org-scoped; pure
 * transform via buildEvidenceHub so the rollups match the dashboard + pack.
 */
export async function getIsoEvidenceHub(orgId: string): Promise<EvidenceHub> {
  const [evidence, soa] = await Promise.all([
    prisma.isoControlEvidence.findMany({
      where: { orgId },
      select: {
        id: true,
        controlCode: true,
        label: true,
        url: true,
        note: true,
        source: true,
        reviewedAt: true,
        validUntil: true,
      },
    }),
    prisma.isoSoaEntry.findMany({
      where: { orgId },
      select: { controlCode: true, applicable: true, owner: true },
    }),
  ]);
  return buildEvidenceHub(evidence, soa, new Date());
}

/**
 * Two-way risk ⇄ control traceability (ISO clause 6.1.3): applicable controls
 * with no mapped risk + open mitigate-risks with no control. Org-scoped; pure
 * rollup so the figures agree with the risk register + SoA.
 */
export async function getIsoTraceability(
  orgId: string,
): Promise<RiskControlTraceability> {
  const [risks, soa] = await Promise.all([
    prisma.isoRiskItem.findMany({
      where: { orgId },
      select: {
        id: true,
        title: true,
        likelihood: true,
        impact: true,
        treatment: true,
        status: true,
        controlCodes: true,
      },
    }),
    prisma.isoSoaEntry.findMany({
      where: { orgId },
      select: { controlCode: true, applicable: true },
    }),
  ]);
  return buildRiskControlTraceability(risks, soa);
}
